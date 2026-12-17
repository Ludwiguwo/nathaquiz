export type Question = { text: string; answer: string }
export type Category = { name: string; questions: Question[] }
export type Pack = Category[]
export type Player = { id: string; name: string; level: number; spent: boolean; bot?: boolean } // levels 0..5
export type Phase =
  'lobby' | 'answer' | 'grade' | 'claim' | 'steal' | 'gradeSteal' | 'reveal' | 'won' | 'empty'
export type Game = {
  players: Player[]
  pack: Pack
  used: string[] // question text
  phase: Phase
  turn: number // player index
  round: number
  seconds: number // 0 = unlimited
  question: Question | null
  category: number
  submission: string | null
  claims: string[]
  thief: string | null // player id
  result: 'right' | 'wrong' | 'stealRight' | 'stealWrong' | 'skipped' | null
  winner: string | null // player id
  deadline: number | null
  pausedAt: number | null
}
export type GameAction =
  | { type: 'start' | 'next' | 'rematch' | 'pause' | 'resume' | 'claim' | 'skip' }
  | { type: 'submit'; text: string }
  | { type: 'grade'; right: boolean }
  | { type: 'refill'; question: Question }
export type Action =
  | GameAction
  | { type: 'settings'; seconds: number; quiet: boolean }
  | { type: 'pack'; pack: Pack | null }
  | { type: 'kick'; id: string }

export type Entry =
  | { kind: 'create'; practice?: boolean }
  | { kind: 'join'; code: string; name: string }
  | { kind: 'resume' | 'show'; code: string; token: string }

export type Session = {
  code: string
  id: string
  token?: string // opaque rejoin secret, never included for broadcast viewers
  broadcast?: string // receive-only secret
  viewer: boolean
  seat: string
}

export type Snapshot = Pick<
  Game,
  | 'players'
  | 'phase'
  | 'turn'
  | 'round'
  | 'seconds'
  | 'category'
  | 'thief'
  | 'result'
  | 'winner'
  | 'deadline'
  | 'pausedAt'
> & {
  version: number
  now: number
  online: string[]
  categories: string[]
  prompt: string | null
  solution: string | null
  submission?: string | null
  claimed: boolean
  pack?: Pack
  remaining?: number
  quiet: boolean
}
