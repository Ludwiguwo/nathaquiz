import { describe, expect, it } from 'vitest'
import { newGame, tick, transition } from './engine'
import type { Game, GameAction } from './types'

function lobby(count = 4, size = 8): Game {
  const game = newGame(
    Array.from({ length: 6 }, (_, index) => ({
      name: `Kategorie ${index}`,
      questions: Array.from({ length: size }, (_, i) => ({ text: `Frage ${index}.${i}`, answer: 'Wien' })),
    })),
  )
  game.players = Array.from({ length: count }, (_, i) => ({
    name: `Spieler ${i}`,
    id: String(i),
    level: 0,
    spent: false,
  }))
  return game
}

function host(game: Game, action: GameAction, now = 0) {
  return transition(game, 'host', action, now)
}

function judge(game: Game, right: boolean, now = 0) {
  const actor = game.thief ?? game.players[game.turn].id
  const submitted = transition(game, actor, { type: 'submit', text: ' Wien ' }, now)
  return host(submitted, { type: 'grade', right }, now)
}

function roundTwo(levels = [0, 0, 0, 0]): Game {
  const game = lobby(levels.length)
  levels.forEach((level, i) => {
    game.players[i].level = level
  })
  return { ...host(game, { type: 'start' }), round: 2 }
}

describe('regular turns', () => {
  it('only lets the host start a table of 2 to 4 players', () => {
    expect(() => transition(lobby(), '0', { type: 'start' }, 0)).toThrow()
    for (const count of [0, 1, 5]) expect(() => host(lobby(count), { type: 'start' })).toThrow()
    expect(() => host({ ...lobby(), pack: [] }, { type: 'start' })).toThrow()
  })

  it('advances once per person and retries a missed category with a fresh question', () => {
    let game = host(lobby(), { type: 'start' })
    for (let turn = 0; turn < 4; turn++) {
      expect(game).toMatchObject({ turn, round: 1, category: 0, phase: 'answer' })
      const reveal = judge(game, turn !== 0)
      expect(reveal.phase).toBe('reveal')
      expect(game.players[turn].level).toBe(0)
      game = host(reveal, { type: 'next' })
    }
    expect(game).toMatchObject({ turn: 0, round: 2, category: 0 })
    expect(game.players.map((p) => p.level)).toEqual([0, 1, 1, 1])
    expect(new Set(game.used).size).toBe(5)
    expect(host(judge(game, true), { type: 'next' })).toMatchObject({ turn: 1, round: 2, category: 1 })
  })

  it('locks the first valid answer until host grading', () => {
    const game = host(lobby(), { type: 'start' })
    const answer = { type: 'submit', text: ' Wien ' } as const
    for (const actor of ['host', '1', 'unknown']) expect(() => transition(game, actor, answer, 0)).toThrow()
    for (const text of [' ', 'x'.repeat(301)])
      expect(() => transition(game, '0', { type: 'submit', text }, 0)).toThrow()
    expect(() => host(game, { type: 'grade', right: true })).toThrow()
    const submitted = transition(game, '0', answer, 0)
    expect(submitted).toMatchObject({ phase: 'grade', submission: 'Wien', deadline: null })
    expect(() => transition(submitted, '0', answer, 1)).toThrow()
    expect(() => transition(submitted, '1', { type: 'grade', right: true }, 1)).toThrow()
    expect(() => host(submitted, { type: 'next' })).toThrow()
    expect(tick(submitted, 90_000)).toBe(submitted)
  })

  it('lets the host skip a disconnected seat and refill a depleted category in place', () => {
    const game = host(lobby(2, 1), { type: 'start' })
    const skipped = host(game, { type: 'skip' })
    expect(skipped).toMatchObject({ phase: 'reveal', result: 'skipped', deadline: null })
    const empty = host(skipped, { type: 'next' })
    expect(empty).toMatchObject({ phase: 'empty', turn: 1, question: null, deadline: null })
    for (const text of [' ', ' FRAGE  0.0 ', 'x'.repeat(181)]) {
      expect(() => host(empty, { type: 'refill', question: { text, answer: 'Wien' } })).toThrow()
    }
    expect(() =>
      host(empty, { type: 'refill', question: { text: 'Neue Frage?', answer: 'a'.repeat(151) } }),
    ).toThrow()
    const question = { text: 'Hauptstadt?', answer: 'Wien' }
    const refilled = host(empty, { type: 'refill', question }, 100)
    expect(refilled).toMatchObject({ phase: 'answer', turn: 1, question, deadline: 30_100 })
    expect(empty.pack[0].questions).toHaveLength(1)
    expect(refilled.pack[0].questions).toHaveLength(2)
  })
})

describe('joker', () => {
  it('keeps the original question, resolves ties by seat across the wrap, and spends only the winning joker', () => {
    const game = host(judge(roundTwo([1, 2, 5, 0]), true), { type: 'next' })
    const claim = judge(game, false)
    expect(claim).toMatchObject({ phase: 'claim', deadline: 5000, submission: null, question: game.question })
    for (const actor of ['host', '1', '2', 'unknown']) {
      expect(() => transition(claim, actor, { type: 'claim' }, 0)).toThrow()
    }
    const first = transition(claim, '0', { type: 'claim' }, 100)
    expect(() => transition(first, '0', { type: 'claim' }, 200)).toThrow()
    const both = transition(first, '3', { type: 'claim' }, 4999)
    expect(tick(both, 4999)).toBe(both)
    expect(() => transition(first, '3', { type: 'claim' }, 5000)).toThrow()
    const steal = tick(both, 5000)
    expect(steal).toMatchObject({ phase: 'steal', thief: '3', deadline: 35_000, question: game.question })
    expect(steal.players.map((p) => p.spent)).toEqual([false, false, false, true])
    expect(() => transition(steal, '0', { type: 'submit', text: 'Wien' }, 5001)).toThrow()
    const result = judge(steal, true, 6000)
    expect(result.players.map((p) => p.level)).toEqual([2, 2, 5, 1])
    const next = host(result, { type: 'next' }, 6000)
    expect(next).toMatchObject({ turn: 2, thief: null, claims: [], submission: null, result: null })
    expect(() => transition(judge(next, false, 6000), '3', { type: 'claim' }, 6000)).toThrow()
  })

  it.each([0, 3])('penalizes a failed steal at level %i without a second claim window', (level) => {
    const claim = judge(roundTwo([1, level, 1]), false)
    const steal = tick(transition(claim, '1', { type: 'claim' }, 0), 5000)
    const result = judge(steal, false, 5000)
    expect(result).toMatchObject({ phase: 'reveal', result: 'stealWrong' })
    expect(result.players[1]).toMatchObject({ level: Math.max(0, level - 1), spent: true })
    expect(result.players[0].level).toBe(1)
  })

  it('requires a personal final answer even after stealing onto the last step, then resets the match', () => {
    const claim = judge(roundTwo([5, 4]), false)
    const steal = tick(transition(claim, '1', { type: 'claim' }, 0), 5000)
    const reveal = judge(steal, true, 5000)
    expect(reveal).toMatchObject({ phase: 'reveal', result: 'stealRight', winner: null })
    const final = host(reveal, { type: 'next' }, 5000)
    expect(final).toMatchObject({ turn: 1, category: 5, round: 2 })
    expect(judge(final, false, 5000).phase).toBe('reveal')
    const won = judge(final, true, 5000)
    expect(won).toMatchObject({ phase: 'won', winner: '1', deadline: null })
    expect(() => host(won, { type: 'next' })).toThrow()
    expect(host(won, { type: 'rematch' })).toEqual(lobby(2))
  })
})

describe('clock', () => {
  it('lets only the host end an unfinished match from pause and keeps the table settings', () => {
    const game = { ...roundTwo([1, 4]), seconds: 45 }
    expect(() => host(game, { type: 'rematch' })).toThrow()
    const paused = host(game, { type: 'pause' })
    expect(() => transition(paused, '1', { type: 'rematch' }, 1000)).toThrow()
    expect(host(paused, { type: 'rematch' })).toEqual({ ...lobby(2), seconds: 45 })
  })

  it('freezes the remaining time on pause and handles both answering deadlines', () => {
    const game = roundTwo([0, 2])
    const paused = host(game, { type: 'pause' }, 20_000)
    expect(tick(paused, 100_000)).toBe(paused)
    expect(() => judge(paused, true, 21_000)).toThrow()
    const resumed = host(paused, { type: 'resume' }, 100_000)
    expect(resumed.deadline).toBe(110_000)
    expect(() => judge(resumed, true, 110_000)).toThrow()
    const claim = tick(resumed, 110_000)
    expect(claim).toMatchObject({ phase: 'claim', deadline: 115_000 })
    const steal = tick(transition(claim, '1', { type: 'claim' }, 111_000), 115_000)
    const result = tick(steal, 145_000)
    expect(result).toMatchObject({ phase: 'reveal', result: 'stealWrong', deadline: null })
    expect(result.players[1]).toMatchObject({ level: 1, spent: true })
  })

  it('still closes unclaimed windows when answers are untimed', () => {
    const game = host({ ...lobby(2), seconds: 0 }, { type: 'start' })
    expect(tick(game, 90_000)).toBe(game)
    const claim = judge({ ...game, round: 2 }, false, 90_000)
    expect(tick(claim, 95_000)).toMatchObject({ phase: 'reveal', result: 'wrong', deadline: null })
  })
})
