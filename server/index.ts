import { createServer } from 'node:http'
import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import express from 'express'
import { Server } from 'socket.io'
import { registerRooms } from './rooms'

const app = express()
app.disable('x-powered-by')
const server = createServer(app)
const io = new Server(server, {
  // The UI and game socket always share an origin.
  allowRequest(req, done) {
    const origin = req.headers.origin
    let allowed = !origin
    if (origin)
      try {
        allowed = new URL(origin).host === req.headers.host
      } catch {
        allowed = false
      }
    done(null, allowed)
  },
})
const file = resolve(process.env.DATABASE_PATH || 'data/rooms.sqlite')
mkdirSync(dirname(file), { recursive: true })
const dispose = registerRooms(io, file)
app.get('/health', (_req, res) => {
  res.json({ ok: true })
})
if (process.argv.includes('--dev')) {
  const { createServer: createVite } = await import('vite')
  const vite = await createVite({ server: { middlewareMode: true, ws: { server } }, appType: 'spa' })
  app.use(vite.middlewares)
} else {
  app.use(express.static('dist'))
}
const port = Number(process.env.PORT || 3000)
server.listen(port, process.env.HOST || '127.0.0.1', () => console.log('NathaQuiz listening on port ' + port))
function shutdown() {
  io.close(() => {
    dispose()
    process.exit(0)
  })
}
process.once('SIGINT', shutdown)
process.once('SIGTERM', shutdown)
