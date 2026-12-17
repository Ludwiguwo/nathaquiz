import { createServer } from 'node:http'
import { RoomServiceClient, TokenVerifier } from 'livekit-server-sdk'
import { Server } from 'socket.io'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { registerMedia } from '../server/media'

let io: Server
let url: string
const clients: Socket[] = []
beforeEach(async () => {
  for (const key of ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET']) vi.stubEnv(key, '')
  const http = createServer()
  io = new Server(http)
  io.on('connection', (socket) => {
    const { room, id, viewer } = socket.handshake.auth
    registerMedia(io, socket, room, id, viewer)
  })
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))
  const address = http.address()
  if (!address || typeof address === 'string') throw new Error('Missing test port')
  url = 'http://127.0.0.1:' + address.port
})
afterEach(async () => {
  for (const client of clients.splice(0)) client.disconnect()
  await io.close()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

function join(room: string, id: string, viewer = false) {
  const socket = connect(url, { auth: { room, id, viewer }, transports: ['websocket'], forceNew: true })
  clients.push(socket)
  const ready = new Promise<{ url?: string; token?: string }>((resolve, reject) => {
    socket.once('media:ready', resolve)
    socket.once('media:error', () => reject(new Error('Media unavailable')))
    socket.emit('media:join')
  })
  return { socket, ready }
}

it('limits signaling to the same room and prevents OBS clients from offering or publishing', async () => {
  const host = join('a', 'host')
  const obs = join('a', 'obs', true)
  const stranger = join('b', 'host')
  const signals = vi.fn()
  const roster = vi.fn()
  host.socket.on('media:roster', roster).on('media:signal', signals)
  obs.socket.on('media:signal', signals)
  await Promise.all([host.ready, obs.ready, stranger.ready])
  stranger.socket.emit('media:signal', { type: 'offer', to: obs.socket.id, sdp: 'wrong room' })
  obs.socket.emit('media:tracks', { audio: true, video: true })
  obs.socket.emit('media:signal', { type: 'offer', to: host.socket.id, sdp: 'wrong role' })
  host.socket.emit('media:tracks', { video: true })
  host.socket.emit('media:signal', { type: 'offer', to: obs.socket.id, sdp: 'host' })
  obs.socket.emit('media:signal', { type: 'answer', to: host.socket.id, sdp: 'viewer' })
  await vi.waitFor(() => {
    expect(signals).toHaveBeenCalledTimes(2)
    expect(signals).toHaveBeenCalledWith({ from: host.socket.id, type: 'offer', sdp: 'host' })
    expect(signals).toHaveBeenCalledWith({ from: obs.socket.id, type: 'answer', sdp: 'viewer' })
    const last = roster.mock.lastCall?.[0]
    expect(last).toHaveLength(2)
    expect(last).toContainEqual({ key: obs.socket.id, id: 'obs', viewer: true, audio: false, video: false })
    expect(last).toContainEqual({ key: host.socket.id, id: 'host', viewer: false, audio: false, video: true })
  })
  obs.socket.disconnect()
  await vi.waitFor(() => expect(roster.mock.lastCall?.[0]).toHaveLength(1))
})

it('grants LiveKit subscription only to viewers and scopes removal to the old connection', async () => {
  const remove = vi.spyOn(RoomServiceClient.prototype, 'removeParticipant').mockResolvedValue()
  const key = 'fixture'
  const secret = 'fixture'.repeat(6)
  vi.stubEnv('LIVEKIT_URL', 'wss://media.invalid')
  vi.stubEnv('LIVEKIT_API_KEY', key)
  vi.stubEnv('LIVEKIT_API_SECRET', secret)
  const verify = new TokenVerifier(key, secret)
  const old = join('room1', 'host')
  const next = join('room1', 'host')
  const viewer = join('room1', 'obs', true)
  const hostClaims = await verify.verify((await old.ready).token!)
  const nextClaims = await verify.verify((await next.ready).token!)
  const obsClaims = await verify.verify((await viewer.ready).token!)
  expect(hostClaims.video).toMatchObject({
    room: 'av:room1',
    roomJoin: true,
    canPublish: true,
    canPublishData: false,
    canPublishSources: ['camera', 'microphone'],
  })
  expect(obsClaims.video).toMatchObject({
    room: 'av:room1',
    roomJoin: true,
    canSubscribe: true,
    canPublish: false,
    canPublishData: false,
  })
  expect(obsClaims.video?.canPublishSources).toBeUndefined()
  expect(nextClaims.sub).not.toBe(hostClaims.sub)
  old.socket.disconnect()
  await vi.waitFor(() => expect(remove).toHaveBeenCalledWith('av:room1', hostClaims.sub, expect.anything()))
})

it('fails closed on a partially configured media service instead of connecting peers directly', async () => {
  vi.stubEnv('LIVEKIT_URL', 'wss://media.invalid')
  await expect(join('a', 'host').ready).rejects.toThrow('Media unavailable')
})
