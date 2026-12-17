import { AccessToken, RoomServiceClient, TrackSource } from 'livekit-server-sdk'
import type { Server, Socket } from 'socket.io'

type Member = { key: string; id: string; viewer: boolean; video: boolean; audio: boolean }
const members = new WeakMap<Socket, Member>()

// The game authenticates the socket first. Never accept a room, seat or role from a media request.
export function registerMedia(io: Server, socket: Socket, room: string, id: string, viewer: boolean) {
  const { LIVEKIT_URL: url, LIVEKIT_API_KEY: apiKey, LIVEKIT_API_SECRET: secret } = process.env
  const group = 'av:' + room
  if (url || apiKey || secret) {
    // Use a different identity per connection. A delayed disconnect must never evict a rejoined seat.
    const identity = id + ':' + socket.id
    let issued = false
    socket.on('media:join', async () => {
      if (!url || !apiKey || !secret) return socket.emit('media:error')
      try {
        const token = new AccessToken(apiKey, secret, { identity, ttl: '2m' })
        token.addGrant({
          room: group,
          roomJoin: true,
          canSubscribe: true,
          canPublishData: false,
          canPublish: !viewer,
          canPublishSources: viewer ? undefined : [TrackSource.CAMERA, TrackSource.MICROPHONE],
        })
        const jwt = await token.toJwt()
        if (socket.connected) {
          issued = true
          socket.emit('media:ready', { url, token: jwt })
        }
      } catch {
        socket.emit('media:error')
      }
    })
    socket.once('disconnect', () => {
      if (!issued || !url || !apiKey || !secret) return
      const service = new RoomServiceClient(url.replace(/^ws/, 'http'), apiKey, secret)
      // The participant may already have left in the browser.
      void service
        .removeParticipant(group, identity, { revokeTokenTs: BigInt(Math.ceil(Date.now() / 1000)) })
        .catch(() => {})
    })
    return
  }

  // Local network mode. Peers use fixed audio/video slots and exchange one SDP offer and answer.
  const me: Member = { key: socket.id, id, viewer, video: false, audio: false }
  function roster() {
    const list: Member[] = []
    for (const key of io.sockets.adapter.rooms.get(group) ?? []) {
      const peer = io.sockets.sockets.get(key)
      const member = peer && members.get(peer)
      if (member) list.push(member)
    }
    io.to(group).emit('media:roster', list)
  }
  socket.on('media:join', () => {
    members.set(socket, me)
    socket.join(group)
    socket.emit('media:ready', {})
    roster()
  })
  socket.on('media:tracks', (state) => {
    if (viewer || !members.has(socket)) return
    me.video = state?.video === true
    me.audio = state?.audio === true
    roster()
  })
  socket.on('media:signal', (message) => {
    if (!members.has(socket) || typeof message?.to !== 'string') return
    const target = io.sockets.sockets.get(message.to)
    if (!target || target === socket || !target.rooms.has(group)) return
    const other = members.get(target)
    if (!other || (viewer && other.viewer)) return
    // A viewer can only answer a send-only offer. The browser also enforces receive-only slots.
    const offers = !viewer && (other.viewer || me.key < other.key)
    if (message.type !== (offers ? 'offer' : 'answer')) return
    if (typeof message.sdp !== 'string' || message.sdp.length > 64000) return
    target.emit('media:signal', { from: socket.id, type: message.type, sdp: message.sdp })
  })
  function leave() {
    if (!members.delete(socket)) return
    me.video = me.audio = false
    socket.leave(group)
    roster()
  }
  socket.on('media:leave', leave)
  socket.once('disconnect', leave)
}
