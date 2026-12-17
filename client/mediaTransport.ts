import type { Socket } from 'socket.io-client'

export type Tracks = { video?: MediaStreamTrack; audio?: MediaStreamTrack }
type Remote = Record<string, Tracks>
type Transport = { publish: (tracks: Tracks) => void; close: () => void }
type Member = { id: string; key: string; viewer: boolean; video: boolean; audio: boolean }
type Peer = { member: Member; pc: RTCPeerConnection; received: Tracks }
type Sink = { update: (remote: Remote) => void; fail: () => void }

// For localhost/LAN play without a media server. Keep transceivers stable so muting, previewing
// a different camera or going live mid-game never triggers simultaneous offers.
function mesh(socket: Socket, viewer: boolean, sink: Sink): Transport {
  const peers = new Map<string, Peer>()
  let local: Tracks = {}
  function update() {
    const remote: Remote = {}
    for (const { member, received } of peers.values()) {
      if (!member.viewer)
        remote[member.id] = {
          video: member.video ? received.video : undefined,
          audio: member.audio ? received.audio : undefined,
        }
    }
    sink.update(remote)
  }
  function send(pc: RTCPeerConnection) {
    if (viewer) return
    for (const { sender, receiver } of pc.getTransceivers()) {
      const track = receiver.track.kind === 'video' ? local.video : local.audio
      if (sender.track !== (track ?? null)) void sender.replaceTrack(track ?? null).catch(sink.fail)
    }
  }
  function create(member: Member) {
    const pc = new RTCPeerConnection()
    const peer: Peer = { member, pc, received: {} }
    peers.set(member.key, peer)
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') sink.fail()
    }
    pc.ontrack = ({ track }) => {
      if (member.viewer) return
      if (track.kind === 'video') peer.received.video = track
      else peer.received.audio = track
      update()
    }
    // No STUN/TURN in LAN mode. Send the SDP with all local candidates in one message.
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate && pc.localDescription && pc.signalingState !== 'closed') {
        const { type, sdp } = pc.localDescription
        socket.emit('media:signal', { to: member.key, type, sdp })
      }
    }
    if (!viewer && (member.viewer || socket.id! < member.key)) {
      const direction = member.viewer ? 'sendonly' : 'sendrecv'
      pc.addTransceiver('video', { direction })
      pc.addTransceiver('audio', { direction })
      send(pc)
      void pc.setLocalDescription().catch(sink.fail)
    }
  }
  function roster(list: Member[]) {
    for (const [key, peer] of peers) {
      if (!list.some((member) => member.key === key)) {
        peers.delete(key)
        peer.pc.close()
      }
    }
    for (const member of list) {
      if (member.key === socket.id || (viewer && member.viewer)) continue
      const existing = peers.get(member.key)
      if (existing) existing.member = member
      else create(member)
    }
    update()
  }
  async function signal({ from, type, sdp }: RTCSessionDescriptionInit & { from: string }) {
    const pc = peers.get(from)?.pc
    if (!pc) return
    try {
      await pc.setRemoteDescription({ type, sdp })
      if (type === 'offer') {
        for (const slot of pc.getTransceivers()) slot.direction = viewer ? 'recvonly' : 'sendrecv'
        send(pc)
        await pc.setLocalDescription()
      }
    } catch {
      if (pc.signalingState !== 'closed') sink.fail()
    }
  }
  socket.on('media:roster', roster).on('media:signal', signal)
  return {
    publish(tracks) {
      if (viewer) return
      local = tracks
      for (const { pc } of peers.values()) send(pc)
      socket.emit('media:tracks', { audio: !!local.audio, video: !!local.video })
    },
    close() {
      socket.off('media:roster', roster).off('media:signal', signal)
      for (const { pc } of peers.values()) pc.close()
      peers.clear()
    },
  }
}

async function liveKit(url: string, token: string, sink: Sink): Promise<Transport> {
  const { Room, RoomEvent, Track } = await import('livekit-client')
  const room = new Room()
  let closed = false
  function update() {
    const remote: Remote = {}
    for (const peer of room.remoteParticipants.values()) {
      const tracks: Tracks = {}
      for (const pub of peer.trackPublications.values()) {
        if (pub.isMuted || !pub.track) continue
        if (pub.source === Track.Source.Camera) tracks.video = pub.track.mediaStreamTrack
        if (pub.source === Track.Source.Microphone) tracks.audio = pub.track.mediaStreamTrack
      }
      remote[peer.identity.split(':')[0]] = tracks
    }
    sink.update(remote)
  }
  room
    .on(RoomEvent.TrackSubscribed, update)
    // LiveKit fires TrackUnsubscribed before clearing publication.track.
    .on(RoomEvent.TrackUnsubscribed, () => queueMicrotask(update))
    .on(RoomEvent.TrackMuted, update)
    .on(RoomEvent.TrackUnmuted, update)
    .on(RoomEvent.ParticipantDisconnected, update)
    .on(RoomEvent.Reconnected, update)
    .on(RoomEvent.Disconnected, () => {
      if (!closed) {
        sink.update({})
        sink.fail()
      }
    })
  const published: Tracks = {}
  let wanted: Tracks = {}
  let queue = room
    .connect(url, token)
    .then(update)
    .catch(() => {
      if (!closed) sink.fail()
      closed = true
    })
  // Serialize publication changes so a slow previous request cannot undo a mute or a camera switch.
  return {
    publish(tracks) {
      wanted = tracks
      queue = queue
        .then(async () => {
          for (const kind of ['audio', 'video'] as const) {
            const old = published[kind]
            if (closed || old === wanted[kind]) continue
            if (old) await room.localParticipant.unpublishTrack(old, false)
            delete published[kind]
            const next = wanted[kind]
            if (closed || !next || next.readyState === 'ended') continue
            const source = kind === 'video' ? Track.Source.Camera : Track.Source.Microphone
            await room.localParticipant.publishTrack(next, { source })
            published[kind] = next
          }
        })
        .catch(() => {
          if (!closed) sink.fail()
        })
    },
    close() {
      closed = true
      void room.disconnect(false)
    },
  }
}

// Rejoining the game socket refreshes the media grant and peer IDs without recapturing devices.
export function connectMedia(socket: Socket, viewer: boolean, sink: Sink): Transport {
  let active: Transport | undefined
  let tracks: Tracks = {}
  let generation = 0
  function stop() {
    generation++
    active?.close()
    active = undefined
    sink.update({})
  }
  function ready({ url, token }: { url?: string; token?: string }) {
    stop()
    const current = generation
    const target: Sink = {
      update: (remote) => {
        if (current === generation) sink.update(remote)
      },
      fail: () => {
        if (current === generation) sink.fail()
      },
    }
    function start(transport: Transport) {
      if (current !== generation) return transport.close()
      active = transport
      active.publish(tracks)
    }
    if (url && token) void liveKit(url, token, target).then(start).catch(target.fail)
    else if (typeof RTCPeerConnection === 'function') start(mesh(socket, viewer, target))
    else target.fail()
  }
  function join() {
    socket.emit('media:join')
  }
  socket.on('media:ready', ready).on('media:error', sink.fail).on('connect', join).on('disconnect', stop)
  if (socket.connected) join()
  return {
    publish(next) {
      tracks = next
      active?.publish(next)
    },
    close() {
      socket
        .off('media:ready', ready)
        .off('media:error', sink.fail)
        .off('connect', join)
        .off('disconnect', stop)
      stop()
      if (socket.connected) socket.emit('media:leave')
    },
  }
}
