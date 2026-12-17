import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { DatabaseSync } from 'node:sqlite'
import type { Server, Socket } from 'socket.io'
import type { Action, Entry, Game, Session, Snapshot } from '../shared/types'
import { newGame, tick, transition } from '../shared/engine'
import { builtinPack, validatePack } from './questions'
import { registerMedia } from './media'
import { botMove, practicePlayers, type BotMove } from './bots'

const day = 86_400_000
const secret = () => randomBytes(32).toString('base64url')
const ticket = () => ({ token: secret(), broadcast: secret() })
type SavedRoom = {
  code: string
  uid: string
  version: number
  quiet: boolean
  seats: Record<string, ReturnType<typeof ticket>>
  game: Game
}
type Room = {
  state: SavedRoom
  connections: Map<Socket, Session>
  bot?: BotMove
}
function requireThat(condition: unknown, message = 'Ungültige Anfrage.'): asserts condition {
  if (!condition) throw new Error(message)
}
const message = (e: unknown) => (e instanceof Error ? e.message : 'Das hat nicht geklappt.')
function snapshot(room: Room, session: Session): Snapshot {
  const { game: g, version, quiet } = room.state
  const host = session.id === 'host'
  const { players, phase, turn, round, seconds, category, thief, result, winner, deadline, pausedAt } = g
  // Build an allowlist for the wire. The answer key, guesses, and session secrets must stay private.
  return {
    version,
    now: Date.now(),
    quiet,
    players,
    phase,
    turn,
    round,
    seconds,
    category,
    thief,
    result,
    winner,
    deadline,
    pausedAt,
    online: Array.from(room.connections.values())
      .filter((s) => !s.viewer)
      .map((s) => s.id)
      .concat(players.filter((p) => p.bot).map((p) => p.id)),
    categories: g.pack.map((c) => c.name),
    prompt: g.question?.text ?? null,
    solution: host || phase === 'reveal' || phase === 'won' ? (g.question?.answer ?? null) : null,
    claimed: g.claims.includes(session.id),
    ...(host
      ? {
          submission: g.submission,
          pack: phase === 'lobby' ? g.pack : undefined,
          remaining: g.pack[category].questions.filter((q) => !g.used.includes(q.text)).length,
        }
      : {}),
  }
}

export function registerRooms(io: Server, file: string) {
  const db = new DatabaseSync(file)
  db.exec(
    'PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY, updated INTEGER, state TEXT)',
  )
  const upsert = db.prepare('INSERT OR REPLACE INTO rooms VALUES(?, ?, ?)')
  const select = db.prepare('SELECT state FROM rooms WHERE code=? AND updated>?')
  const prune = db.prepare('DELETE FROM rooms WHERE updated<?')
  const end = db.prepare('DELETE FROM rooms WHERE code=?')
  const active = new Map<string, Room>()
  function save(room: Room, state: SavedRoom) {
    upsert.run(state.code, Date.now(), JSON.stringify(state))
    room.state = state
  }
  function broadcast(room: Room) {
    for (const [s, session] of room.connections) s.emit('state', snapshot(room, session))
  }
  function store(room: Room, change: Partial<SavedRoom>, bump = true) {
    save(room, { ...room.state, ...change, version: room.state.version + Number(bump) })
    // Replacing a question, pausing or ending a round cancels the previous move.
    if (change.game) room.bot = botMove(change.game, Date.now())
  }
  function advance(room: Room) {
    const g = room.state.game
    const now = Date.now()
    const game = tick(g, now)
    if (game !== g) {
      store(room, { game })
      broadcast(room)
    } else if (room.bot && now >= room.bot.due) {
      const { id, action } = room.bot
      store(room, { game: transition(g, id, action, now) }, action.type !== 'claim')
      broadcast(room)
    }
  }
  function pauseIfNeeded(room: Room) {
    const game = room.state.game
    if (game.pausedAt === null && game.phase !== 'lobby' && game.phase !== 'won')
      store(room, { game: { ...game, pausedAt: Date.now() } })
  }
  function attach(auth: Entry): [Room, Session] {
    if (auth.kind === 'create') {
      let code: string
      do {
        code = String(randomInt(100000, 1000000))
      } while (active.has(code) || select.get(code, Date.now() - day))
      const state = {
        code,
        uid: randomUUID(),
        version: 1,
        game: { ...newGame(builtinPack), players: auth.practice === true ? practicePlayers() : [] },
        quiet: true,
        seats: { host: ticket() },
      }
      const room: Room = { state, connections: new Map() }
      save(room, state)
      return [room, { code, id: 'host', seat: 'host', viewer: false, ...state.seats.host }]
    }
    const code = auth.code
    requireThat(typeof code === 'string' && /^\d{6}$/.test(code), 'Gib den sechsstelligen Raumcode ein.')
    let room = active.get(code)
    if (!room) {
      const row = select.get(code, Date.now() - day)
      requireThat(row, 'Kein Raum mit diesem Code gefunden.')
      room = { state: JSON.parse(String(row.state)), connections: new Map() }
      pauseIfNeeded(room)
    }
    const { seats, game } = room.state
    if (auth.kind === 'join') {
      requireThat(game.phase === 'lobby', 'Die Show läuft schon.')
      requireThat(game.players.length < 4, 'Alle vier Plätze sind besetzt.')
      const name = typeof auth.name === 'string' ? auth.name.trim().replace(/\s+/g, ' ') : ''
      requireThat(
        name && name.length <= 18 && !/[\p{Cc}\p{Cf}]/u.test(name),
        'Gib einen Namen mit bis zu 18 Zeichen ein.',
      )
      requireThat(
        !['host', ...game.players.map((p) => p.name.toLowerCase())].includes(name.toLowerCase()),
        'Dieser Name ist schon vergeben.',
      )
      const id = randomUUID()
      const key = ticket()
      store(room, {
        game: { ...game, players: [...game.players, { id, name, level: 0, spent: false }] },
        seats: { ...seats, [id]: key },
      })
      return [room, { code, id, seat: id, viewer: false, ...key }]
    }
    requireThat(auth.kind === 'show' || auth.kind === 'resume')
    const viewer = auth.kind === 'show'
    const seat = Object.keys(seats).find((id) => seats[id][viewer ? 'broadcast' : 'token'] === auth.token)
    requireThat(seat, 'Dieser Zugang ist abgelaufen.')
    if (viewer) {
      requireThat(
        [...room.connections.values()].filter((s) => s.viewer && s.seat === seat).length < 3,
        'Zu viele offene Übertragungen.',
      )
      return [room, { code, id: 'obs-' + randomUUID(), seat, viewer }]
    }
    return [room, { code, id: seat, seat, viewer, ...seats[seat] }]
  }
  function removeSeat(room: Room, id: string) {
    const { game, seats } = room.state
    requireThat(game.phase === 'lobby' && game.players.some((p) => p.id === id))
    const next = { ...seats }
    delete next[id]
    store(room, { seats: next, game: { ...game, players: game.players.filter((p) => p.id !== id) } })
    for (const [s, user] of room.connections)
      if (user.seat === id) {
        s.emit('denied', 'Dein Platz wurde freigegeben.')
        s.disconnect(true)
      }
  }
  function closeLobby(room: Room) {
    const { code } = room.state
    end.run(code)
    active.delete(code)
    // Disconnect callbacks must not save the closed room again.
    const sockets = Array.from(room.connections.keys())
    room.connections.clear()
    for (const socket of sockets) {
      socket.emit('denied', 'Die Spielleitung hat den Raum geschlossen.')
      socket.disconnect(true)
    }
  }
  function handle(room: Room, id: string, action: Action) {
    const game = room.state.game
    if (action.type === 'kick' || action.type === 'settings' || action.type === 'pack') {
      requireThat(id === 'host' && game.phase === 'lobby')
      if (action.type === 'kick') return removeSeat(room, action.id)
      if (action.type === 'settings') {
        const { seconds, quiet } = action
        requireThat(Number.isInteger(seconds) && seconds >= 0 && seconds <= 120 && typeof quiet === 'boolean')
        return store(room, { quiet, game: { ...game, seconds } })
      }
      return store(room, {
        game: { ...game, pack: action.pack === null ? builtinPack : validatePack(action.pack) },
      })
    }
    store(room, { game: transition(game, id, action, Date.now()) }, action.type !== 'claim')
  }

  io.on('connection', (socket) => {
    let room: Room, session: Session
    try {
      ;[room, session] = attach(socket.handshake.auth as Entry)
    } catch (e) {
      socket.emit('denied', message(e))
      socket.disconnect(true)
      return
    }
    const { code, id, viewer } = session
    active.set(code, room)
    room.connections.set(socket, session)
    for (const [s, user] of room.connections)
      if (user.id === id && s !== socket) {
        s.emit('denied', 'Dein Platz ist in einem anderen Tab geöffnet.')
        s.disconnect(true)
      }
    registerMedia(io, socket, room.state.uid, id, viewer)
    socket.emit('session', session)
    broadcast(room)
    socket.on('disconnect', () => {
      if (!room.connections.delete(socket)) return
      if (id === 'host' && ![...room.connections.values()].some((s) => s.id === 'host')) pauseIfNeeded(room)
      if (room.connections.size === 0) active.delete(code)
      else broadcast(room)
    })
    socket.on('leave', () => {
      if (viewer || room.state.game.phase !== 'lobby') socket.disconnect(true)
      else if (id === 'host') closeLobby(room)
      else removeSeat(room, id)
    })
    socket.on('act', (req, ack) => {
      if (typeof ack !== 'function') return
      try {
        requireThat(!viewer && room.connections.has(socket), 'Nur zum Zuschauen.')
        advance(room)
        requireThat(
          req?.version === room.state.version,
          'Die Runde hat sich geändert. Bitte versuche es erneut.',
        )
        requireThat(typeof req.action?.type === 'string')
        handle(room, id, req.action)
        broadcast(room)
        ack(null)
      } catch (e) {
        ack(message(e))
      }
    })
  })
  const timer = setInterval(() => {
    for (const room of active.values()) advance(room)
  }, 100)
  function cleanup() {
    for (const room of active.values()) save(room, room.state)
    prune.run(Date.now() - day)
  }
  cleanup()
  const expiry = setInterval(cleanup, 3600000)
  return () => {
    clearInterval(timer)
    clearInterval(expiry)
    db.close()
  }
}
