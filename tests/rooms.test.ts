import { createServer } from 'node:http'
import { Server } from 'socket.io'
import { io as connect, type Socket } from 'socket.io-client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { registerRooms } from '../server/rooms'
import type { Action, Entry, Session, Snapshot } from '../shared/types'

type Peer = { socket: Socket; session: Session; state: Snapshot }
let io: Server
let url: string
let dispose: () => void
const sockets: Socket[] = []

beforeEach(async () => {
  const http = createServer()
  io = new Server(http)
  dispose = registerRooms(io, ':memory:')
  await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))
  const address = http.address()
  if (!address || typeof address === 'string') throw new Error('Missing test port')
  url = `http://127.0.0.1:${address.port}`
})

afterEach(async () => {
  vi.useRealTimers()
  for (const socket of sockets.splice(0)) socket.disconnect()
  await io.close()
  dispose()
})

function enter(auth: Entry): Promise<Peer> {
  return new Promise((resolve, reject) => {
    const socket = connect(url, { auth, transports: ['websocket'], forceNew: true, reconnection: false })
    sockets.push(socket)
    let session: Session
    let state: Snapshot
    socket.once('connect_error', reject)
    socket.once('denied', (message: string) => reject(new Error(`Denied: ${message}`)))
    socket.once('session', (value) => {
      session = value
    })
    socket.on('state', (value) => {
      state = value
      if (!session) reject(new Error('Missing session before first snapshot'))
      resolve({
        socket,
        session,
        get state() {
          return state
        },
      })
    })
  })
}

function act(peer: Peer, action: Action, version = peer.state.version): Promise<string | null> {
  return peer.socket.timeout(1500).emitWithAck('act', { version, action })
}

// Other sockets can receive their broadcasts a little after the sender's ack.
async function sync(peer: Peer, ...others: Peer[]) {
  await vi.waitFor(
    () => {
      for (const other of others) expect(other.state.version).toBe(peer.state.version)
    },
    { interval: 5 },
  )
}

async function table() {
  const host = await enter({ kind: 'create' })
  const { code } = host.session
  const anna = await enter({ kind: 'join', code, name: 'Anna' })
  const ben = await enter({ kind: 'join', code, name: 'Ben' })
  await sync(ben, host, anna)
  return { host, code, anna, ben }
}

it('keeps the answer key and private guesses off other players and broadcast sockets', async () => {
  const { host, code, anna, ben } = await table()
  const viewer = await enter({ kind: 'show', code, token: host.session.broadcast! })
  const pack = Array.from({ length: 6 }, (_, index) => ({
    name: `Thema ${index}`,
    questions: [{ text: `Frage ${index}`, answer: `Lösung ${index}` }],
  }))
  expect(await act(host, { type: 'pack', pack })).toBeNull()
  await sync(host, viewer, anna, ben)
  for (const peer of [viewer, anna, ben]) {
    expect(peer.state.pack).toBeUndefined()
    expect(JSON.stringify(peer.state)).not.toContain('Lösung')
    expect(JSON.stringify(peer.state)).not.toContain(host.session.token!)
  }
  expect(await act(viewer, { type: 'start' })).toBeTypeOf('string')
  expect(await act(anna, { type: 'start' })).toBeTypeOf('string')
  expect(await act(host, { type: 'start' })).toBeNull()
  await sync(host, viewer, anna, ben)
  const [active, waiting] =
    host.state.players[host.state.turn].id === anna.session.id ? [anna, ben] : [ben, anna]
  expect(await act(waiting, { type: 'submit', text: 'Not my turn' })).toBeTypeOf('string')
  const version = active.state.version
  expect(await act(active, { type: 'submit', text: 'Private guess' })).toBeNull()
  expect(await act(active, { type: 'submit', text: 'Replacement' }, version)).toBeTypeOf('string')
  await sync(active, host, waiting, viewer)
  expect(host.state).toMatchObject({ phase: 'grade', solution: 'Lösung 0', submission: 'Private guess' })
  for (const peer of [waiting, viewer]) {
    expect(peer.state.prompt).toBe('Frage 0')
    expect(JSON.stringify(peer.state)).not.toMatch(/Private guess|Lösung/)
  }
  const gradeVersion = host.state.version
  expect(await act(host, { type: 'grade', right: false })).toBeNull()
  expect(await act(host, { type: 'next' }, gradeVersion)).toBeTypeOf('string')
  await sync(host, viewer, anna, ben)
  for (const peer of [viewer, anna, ben]) {
    expect(peer.state).toMatchObject({ phase: 'reveal', solution: 'Lösung 0' })
    expect(JSON.stringify(peer.state)).not.toContain('Lösung 1')
  }
})

it('isolates rooms, rejects wrong credentials, and revokes a kicked seat', async () => {
  const { host, code, anna, ben } = await table()
  const other = await enter({ kind: 'create' })
  expect(other.session.code).not.toBe(code)
  await expect(enter({ kind: 'resume', code, token: other.session.token! })).rejects.toThrow(/^Denied/)
  await expect(enter({ kind: 'resume', code, token: host.session.broadcast! })).rejects.toThrow(/^Denied/)
  await expect(enter({ kind: 'show', code, token: anna.session.token! })).rejects.toThrow(/^Denied/)
  await expect(enter({ kind: 'join', code, name: '  ' })).rejects.toThrow(/^Denied/)
  await expect(enter({ kind: 'join', code, name: '  aNNa ' })).rejects.toThrow(/^Denied/)
  expect(await act(ben, { type: 'kick', id: anna.session.id })).toBeTypeOf('string')
  expect(await act(host, { type: 'kick', id: anna.session.id })).toBeNull()
  await expect(enter({ kind: 'resume', code, token: anna.session.token! })).rejects.toThrow(/^Denied/)
  expect(host.state.players.map((p) => p.id)).toEqual([ben.session.id])
  expect(other.state.players).toEqual([])
})

it('restores a player to their seat and freezes the active question if the host goes offline', async () => {
  const { host, code, anna, ben } = await table()
  expect(await act(host, { type: 'start' })).toBeNull()
  await sync(host, anna, ben)
  const prompt = host.state.prompt
  anna.socket.disconnect()
  await vi.waitFor(() => expect(host.state.online).not.toContain(anna.session.id), { interval: 5 })
  const back = await enter({ kind: 'resume', code, token: anna.session.token! })
  expect(back.session.id).toBe(anna.session.id)
  expect(back.state.players).toHaveLength(2)
  expect(back.state.prompt).toBe(prompt)
  await expect(enter({ kind: 'join', code, name: 'Carla' })).rejects.toThrow(/^Denied/)
  host.socket.disconnect()
  await vi.waitFor(() => expect(ben.state.pausedAt).toBeTypeOf('number'), { interval: 5 })
  const returned = await enter({ kind: 'resume', code, token: host.session.token! })
  expect(returned.state).toMatchObject({ prompt, phase: 'answer', pausedAt: ben.state.pausedAt })
  expect(await act(returned, { type: 'resume' })).toBeNull()
  await sync(returned, back, ben)
  expect(back.state.pausedAt).toBeNull()
  expect(back.state.prompt).toBe(prompt)
})

it('restores a pending grade from SQLite after every connection closes', async () => {
  const { host, code, anna, ben } = await table()
  expect(await act(host, { type: 'settings', seconds: 0, quiet: false })).toBeNull()
  expect(await act(host, { type: 'start' })).toBeNull()
  await sync(host, anna, ben)
  expect(await act(anna, { type: 'submit', text: 'Wien' })).toBeNull()
  await sync(anna, host, ben)
  const { prompt, solution } = host.state
  for (const peer of [host, anna, ben]) peer.socket.disconnect()
  await vi.waitFor(() => expect(io.sockets.sockets.size).toBe(0), { interval: 5 })

  const waiting = await enter({ kind: 'resume', code, token: ben.session.token! })
  expect(waiting.state).toMatchObject({ phase: 'grade', prompt, solution: null })
  expect(waiting.state.submission).toBeUndefined()
  const restored = await enter({ kind: 'resume', code, token: host.session.token! })
  expect(restored.state).toMatchObject({ prompt, solution, seconds: 0, quiet: false, submission: 'Wien' })
  expect(restored.state.pausedAt).toBeTypeOf('number')
  expect(await act(restored, { type: 'resume' })).toBeNull()
  expect(await act(restored, { type: 'grade', right: true })).toBeNull()
  await sync(restored, waiting)
  expect(waiting.state).toMatchObject({ phase: 'reveal', solution })
})

it('accepts concurrent claims at the same version, keeping the solution hidden until the steal resolves', async () => {
  const { host, code, anna, ben } = await table()
  const carla = await enter({ kind: 'join', code, name: 'Carla' })
  await sync(carla, host, anna, ben)
  expect(await act(host, { type: 'start' })).toBeNull()
  for (let turn = 0; turn < 3; turn++) {
    expect(await act(host, { type: 'skip' })).toBeNull()
    expect(await act(host, { type: 'next' })).toBeNull()
  }
  await sync(host, anna)
  expect(await act(anna, { type: 'submit', text: 'First guess' })).toBeNull()
  await sync(anna, host)
  expect(await act(host, { type: 'grade', right: false })).toBeNull()
  await sync(host, anna, ben, carla)
  const { version, deadline } = host.state
  expect(host.state.phase).toBe('claim')
  const results = await Promise.all([
    act(carla, { type: 'claim' }, version),
    act(ben, { type: 'claim' }, version),
  ])
  expect(results).toEqual([null, null])
  expect(carla.state.claimed).toBe(true)
  expect(ben.state.claimed).toBe(true)
  expect(host.state.claimed).toBe(false)
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(deadline!)
  await vi.waitFor(() => expect(host.state.phase).toBe('steal'))
  await sync(host, ben, carla)
  expect(carla.state).toMatchObject({ thief: ben.session.id, solution: null })
  expect(carla.state.submission).toBeUndefined()
  expect(ben.state.players.filter((p) => p.spent).map((p) => p.id)).toEqual([ben.session.id])
  expect(await act(ben, { type: 'submit', text: 'Second guess' })).toBeNull()
  await sync(ben, host, carla)
  expect(host.state.submission).toBe('Second guess')
  expect(carla.state.solution).toBeNull()
  expect(await act(host, { type: 'grade', right: true })).toBeNull()
  await sync(host, carla)
  expect(carla.state).toMatchObject({ phase: 'reveal', result: 'stealRight', solution: host.state.solution })
})

it('runs a private bot rehearsal through pause, grading, a steal and a rematch', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  const host = await enter({ kind: 'create', practice: true })
  const { code, broadcast } = host.session
  const viewer = await enter({ kind: 'show', code, token: broadcast! })
  const bots = host.state.players
  expect(bots).toHaveLength(4)
  expect(bots.every((p) => p.bot && host.state.online.includes(p.id))).toBe(true)
  expect(await act(host, { type: 'settings', seconds: 0, quiet: true })).toBeNull()
  expect(await act(host, { type: 'start' })).toBeNull()
  expect(await act(host, { type: 'pause' })).toBeNull()
  vi.setSystemTime(Date.now() + 10000)
  expect(await act(host, { type: 'resume' })).toBeNull()
  expect(host.state.phase).toBe('answer')
  for (let turn = 0; turn < 5; turn++) {
    vi.setSystemTime(Date.now() + 2000)
    await vi.waitFor(() => expect(host.state.phase).toBe('grade'))
    await sync(host, viewer)
    expect(viewer.state.solution).toBeNull()
    expect(viewer.state.submission).toBeUndefined()
    const right = host.state.submission === host.state.solution
    expect(right).toBe(![1, 4].includes(turn))
    expect(await act(host, { type: 'grade', right })).toBeNull()
    if (turn < 4) expect(await act(host, { type: 'next' })).toBeNull()
  }
  expect(host.state).toMatchObject({ round: 2, phase: 'claim' })
  const deadline = host.state.deadline!
  vi.setSystemTime(deadline - 500)
  // Process the bot claim before the window closes, without advancing the turn.
  expect(await act(host, { type: 'pause' })).toBeNull()
  expect(await act(host, { type: 'resume' })).toBeNull()
  vi.setSystemTime(deadline)
  await vi.waitFor(() => expect(host.state.phase).toBe('steal'))
  expect(host.state.players.filter((p) => p.spent).map((p) => p.id)).toEqual([host.state.thief])
  vi.setSystemTime(Date.now() + 2000)
  await vi.waitFor(() => expect(host.state.phase).toBe('gradeSteal'))
  expect(host.state.submission).toBe(host.state.solution)
  expect(await act(host, { type: 'grade', right: true })).toBeNull()
  expect(host.state.result).toBe('stealRight')
  expect(await act(host, { type: 'pause' })).toBeNull()
  expect(await act(host, { type: 'rematch' })).toBeNull()
  expect(host.state.players).toEqual(bots)
})

it('revokes the broadcast link and all seats when the host explicitly closes the lobby', async () => {
  const { host, code, anna } = await table()
  const access = { kind: 'show', code, token: anna.session.broadcast! } as const
  const viewer = await enter(access)
  host.socket.emit('leave')
  await vi.waitFor(() => {
    expect(viewer.socket.connected).toBe(false)
    expect(anna.socket.connected).toBe(false)
  })
  await expect(enter(access)).rejects.toThrow('Kein Raum')
  await expect(enter({ kind: 'resume', code, token: host.session.token! })).rejects.toThrow('Kein Raum')
})
