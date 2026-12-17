import { DatabaseSync } from 'node:sqlite'
import type { Server } from 'socket.io'
import { registerRooms } from './rooms'

export function openRooms(io: Server, file: string) {
  const db = new DatabaseSync(file)
  db.exec('PRAGMA journal_mode=WAL')
  const rooms = registerRooms(io, (sql, ...args) => db.prepare(sql).all(...args))
  rooms.cleanup()
  const expiry = setInterval(rooms.cleanup, 3600000)
  return () => {
    clearInterval(expiry)
    rooms.dispose()
    db.close()
  }
}
