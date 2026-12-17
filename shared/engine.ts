import type { Game, GameAction, Pack, Player, Question } from './types'
import { questionKey, questionLimits } from './validatePack'

const FINAL = 5
const CLAIM_MS = 5000

export function newGame(pack: Pack): Game {
  return {
    players: [],
    pack,
    used: [],
    phase: 'lobby',
    turn: 0,
    round: 0,
    seconds: 30,
    question: null,
    category: 0,
    submission: null,
    claims: [],
    thief: null,
    result: null,
    winner: null,
    deadline: null,
    pausedAt: null,
  }
}

function check(condition: boolean, message = 'Das ist gerade nicht möglich.'): asserts condition {
  if (!condition) throw new Error(message)
}

function clean(value: string, limit: number): string {
  const text = typeof value === 'string' ? value.trim() : ''
  check(text.length > 0, 'Bitte gib einen Text ein.')
  check(text.length <= limit, `Bitte verwende höchstens ${limit} Zeichen.`)
  return text
}

function answerDeadline(game: Game, now: number): number | null {
  return game.seconds === 0 ? null : now + game.seconds * 1000
}

function ask(game: Game, now: number): Game {
  const category = game.players[game.turn].level
  const used = new Set(game.used.map(questionKey))
  const remaining = game.pack[category].questions.filter((q) => !used.has(questionKey(q.text)))
  const question = remaining[Math.floor(Math.random() * remaining.length)] ?? null
  return {
    ...game,
    category,
    question,
    submission: null,
    result: null,
    claims: [],
    thief: null,
    phase: question ? 'answer' : 'empty',
    used: question ? [...game.used, question.text] : game.used,
    deadline: question ? answerDeadline(game, now) : null,
  }
}

function refill(game: Game, input: Question, now: number): Game {
  check(game.phase === 'empty')
  const question = {
    text: clean(input?.text, questionLimits.text),
    answer: clean(input?.answer, questionLimits.answer),
  }
  const text = questionKey(question.text)
  check(
    !game.used.some((q) => questionKey(q) === text) &&
      !game.pack.some((c) => c.questions.some((q) => questionKey(q.text) === text)),
    'Diese Frage gibt es schon.',
  )
  const pack = game.pack.map((c, i) =>
    i === game.category ? { ...c, questions: [...c.questions, question] } : c,
  )
  const updated = ask({ ...game, pack }, now)
  // Keep full categories editable on a rematch. Overflow questions are for this game only.
  return pack[game.category].questions.length > questionLimits.count
    ? { ...updated, pack: game.pack }
    : updated
}

export function eligible(game: Game, player: Player): boolean {
  return game.round >= 2 && player !== game.players[game.turn] && !player.spent && player.level < FINAL
}

function reveal(game: Game, result: Game['result']): Game {
  return { ...game, phase: 'reveal', result, deadline: null }
}

// Host grades and timeouts must obey the same movement and steal rules.
function grade(game: Game, right: boolean, now: number): Game {
  if (game.thief !== null) {
    const players = game.players.map((p) =>
      p.id === game.thief ? { ...p, level: Math.max(0, p.level + (right ? 1 : -1)) } : p,
    )
    return reveal({ ...game, players }, right ? 'stealRight' : 'stealWrong')
  }
  if (!right) {
    if (game.players.some((p) => eligible(game, p))) {
      return { ...game, phase: 'claim', submission: null, deadline: now + CLAIM_MS }
    }
    return reveal(game, 'wrong')
  }
  const active = game.players[game.turn]
  if (active.level === FINAL) {
    return { ...game, phase: 'won', winner: active.id, result: 'right', deadline: null }
  }
  const players = game.players.map((p) => (p === active ? { ...p, level: p.level + 1 } : p))
  return reveal({ ...game, players }, 'right')
}

function resolveClaims(game: Game, now: number): Game {
  // Start after the active seat and wrap around. Network speed must not decide ties.
  const order = [...game.players.slice(game.turn + 1), ...game.players.slice(0, game.turn)]
  const thief = order.find((p) => game.claims.includes(p.id))
  if (!thief) return reveal(game, 'wrong')
  return {
    ...game,
    phase: 'steal',
    thief: thief.id,
    deadline: answerDeadline(game, now),
    players: game.players.map((p) => (p === thief ? { ...p, spent: true } : p)),
  }
}

export function tick(game: Game, now: number): Game {
  if (game.pausedAt !== null || game.deadline === null || now < game.deadline) return game
  if (game.phase === 'claim') return resolveClaims(game, now)
  if (game.phase === 'answer' || game.phase === 'steal') return grade(game, false, now)
  return game
}

export function transition(game: Game, actor: string, action: GameAction, now: number): Game {
  if (action.type !== 'claim' && action.type !== 'submit') {
    check(actor === 'host', 'Das darf nur die Spielleitung.')
  }
  if (action.type === 'resume') {
    check(game.pausedAt !== null)
    const deadline = game.deadline === null ? null : game.deadline + (now - game.pausedAt)
    return { ...game, pausedAt: null, deadline }
  }
  if (action.type === 'rematch') {
    check(game.phase === 'won' || game.pausedAt !== null)
    return {
      ...newGame(game.pack),
      seconds: game.seconds,
      players: game.players.map((p) => ({ ...p, level: 0, spent: false })),
    }
  }
  check(game.pausedAt === null, 'Das Spiel ist pausiert.')
  check(game.deadline === null || now < game.deadline, 'Die Zeit ist abgelaufen.')

  switch (action.type) {
    case 'start':
      check(game.phase === 'lobby')
      check(game.players.length >= 2 && game.players.length <= 4, 'Es braucht zwei bis vier Spieler.')
      check(game.pack.length === FINAL + 1, 'Es braucht sechs Kategorien.')
      return ask({ ...game, round: 1 }, now)
    case 'submit': {
      const regular = game.phase === 'answer' && game.players[game.turn].id === actor
      const steal = game.phase === 'steal' && game.thief === actor
      check(regular || steal, 'Du bist gerade nicht dran.')
      return {
        ...game,
        phase: regular ? 'grade' : 'gradeSteal',
        submission: clean(action.text, 300),
        deadline: null,
      }
    }
    case 'grade':
      check(game.phase === 'grade' || game.phase === 'gradeSteal')
      check(typeof action.right === 'boolean')
      return grade(game, action.right, now)
    case 'claim':
      check(
        game.phase === 'claim' && game.players.some((p) => p.id === actor && eligible(game, p)),
        'Du kannst diese Frage nicht stehlen.',
      )
      check(!game.claims.includes(actor), 'Du hast dich schon gemeldet.')
      return { ...game, claims: [...game.claims, actor] }
    case 'next': {
      check(game.phase === 'reveal')
      const turn = (game.turn + 1) % game.players.length
      return ask({ ...game, turn, round: game.round + (turn === 0 ? 1 : 0) }, now)
    }
    case 'skip':
      check(['answer', 'grade', 'claim', 'steal', 'gradeSteal', 'empty'].includes(game.phase))
      return reveal(game, 'skipped')
    case 'refill':
      return refill(game, action.question, now)
    case 'pause':
      check(game.phase !== 'lobby' && game.phase !== 'won')
      return { ...game, pausedAt: now }
    default:
      throw new Error('Unbekannte Aktion.')
  }
}
