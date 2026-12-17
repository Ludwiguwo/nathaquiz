import { DurableObject } from 'cloudflare:workers'
import { EventEmitter } from 'node:events'
import { Server as Engine } from 'engine.io'
import { Server } from 'socket.io'
import { registerRooms } from '../server/rooms'

type Env = { GAMES: DurableObjectNamespace<Games> }
const maxBytes = 1_000_000

// Cloudflare completes the HTTP upgrade. Adapt the accepted socket to the
// WebSocket transport so Engine.IO still handles framing, pings and timeouts.
class WorkerEngine extends Engine {
  protected override init() {
    // No Node HTTP listener in a Durable Object.
  }
  protected override cleanup() {
    // Cloudflare owns the listener.
  }
  async upgrade(request: Request) {
    const { 0: client, 1: server } = new WebSocketPair()
    server.accept()
    const websocket = Object.assign(new EventEmitter(), {
      send(data: string, done: (error?: Error) => void) {
        try {
          server.send(data)
        } catch {
          return done(new Error('WebSocket closed'))
        }
        queueMicrotask(done)
      },
      close: () => server.close(),
    })
    server.addEventListener('close', () => websocket.emit('close'))
    server.addEventListener('error', () => websocket.emit('error', new Error('WebSocket error')))
    server.addEventListener('message', ({ data }) => {
      if (
        typeof data !== 'string' ||
        data.length > maxBytes ||
        new TextEncoder().encode(data).length > maxBytes
      ) {
        server.close(1009, 'Invalid packet')
        return
      }
      websocket.emit('message', data, false)
    })
    const url = new URL(request.url)
    const req = {
      websocket,
      _query: { transport: 'websocket', EIO: '4' },
      url: url.pathname,
      headers: { origin: request.headers.get('Origin') },
      connection: { encrypted: url.protocol === 'https:' },
    }
    await this.handshake('websocket', req as unknown as Parameters<typeof this.handshake>[1], () =>
      server.close(1011),
    )
    return new Response(null, { status: 101, webSocket: client })
  }
}

// A single coordinator serializes six-digit room allocation and gameplay.
// SQLite persists the game, while connected sockets and media stay in memory.
export class Games extends DurableObject<Env> {
  private engine = new WorkerEngine({ transports: ['websocket'], maxHttpBufferSize: maxBytes })
  private rooms = registerRooms(new Server({ serveClient: false }).bind(this.engine), (sql, ...args) =>
    this.ctx.storage.sql.exec(sql, ...args),
  )

  async fetch(request: Request) {
    if ((await this.ctx.storage.getAlarm()) === null) await this.ctx.storage.setAlarm(Date.now() + 3600000)
    return this.engine.upgrade(request)
  }

  async alarm() {
    this.rooms.cleanup()
    if (this.ctx.storage.sql.exec('SELECT 1 FROM rooms LIMIT 1').toArray().length)
      await this.ctx.storage.setAlarm(Date.now() + 3600000)
  }
}

export default {
  fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/health') return Response.json({ ok: true })
    if (url.pathname !== '/socket.io/') return new Response('Not found', { status: 404 })
    if (request.headers.get('Origin') !== url.origin) return new Response('Forbidden', { status: 403 })
    if (
      request.method !== 'GET' ||
      request.headers.get('Upgrade')?.toLowerCase() !== 'websocket' ||
      url.searchParams.get('transport') !== 'websocket' ||
      url.searchParams.get('EIO') !== '4'
    )
      return new Response('WebSocket required', { status: 426 })
    return env.GAMES.getByName('rooms').fetch(request)
  },
} satisfies ExportedHandler<Env>
