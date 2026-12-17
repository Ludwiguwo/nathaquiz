import { eligible } from '../shared/engine'
import type { Game, Player } from '../shared/types'

export type BotMove = {
  id: string
  action: { type: 'claim' } | { type: 'submit'; text: string }
  due: number
}

export function practicePlayers(): Player[] {
  return ['Lisa', 'Max', 'Anna', 'Tom'].map((name, i) => ({
    id: 'bot-' + i,
    bot: true,
    name,
    level: 0,
    spent: false,
  }))
}

export function botMove(game: Game, now: number): BotMove | undefined {
  const { phase, players, round, turn, question } = game
  if (game.pausedAt !== null || !question) return
  const due = game.deadline === null ? now + 1200 : Math.min(now + 1200, (now + game.deadline) / 2)
  if (phase === 'claim' && game.claims.length === 0) {
    const bot = players.find((p) => p.bot && eligible(game, p))
    if (bot) return { id: bot.id, action: { type: 'claim' }, due }
  }
  if (phase !== 'answer' && phase !== 'steal') return
  const actor = phase === 'steal' ? players.find((p) => p.id === game.thief) : players[turn]
  if (!actor?.bot) return

  // Give the host a predictable mix of grades and a steal early in round two.
  const miss = phase === 'steal' ? round % 2 === 1 : (round + turn) % 4 === 2
  return { id: actor.id, action: { type: 'submit', text: miss ? 'Weiß ich nicht.' : question.answer }, due }
}
