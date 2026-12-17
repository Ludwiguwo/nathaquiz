import { useEffect, useState } from 'react'
import { Bot, Check, Diamond, Ticket, TicketX, Timer, UserRound, MicVocal, Plus } from 'lucide-react'
import type { Player, Snapshot } from '../shared/types'
import { Camera } from './Media'
import { Logo } from './common'
import './board.css'

const host: Player = { id: 'host', name: 'Host', level: -1, spent: false }
type Seat = Player | undefined
function seats(s: Snapshot): Seat[] {
  const [a, b, c, d] = s.players
  return s.phase === 'lobby' || s.players.length === 4
    ? [a, b, host, c, d]
    : c
      ? [a, b, host, c]
      : [a, host, b]
}
export function Lineup({
  s,
  hidden,
  active,
  kick,
}: {
  s: Snapshot
  hidden?: string
  active?: string
  kick?: (id: string) => void
}) {
  return (
    <section className="lineup" aria-label="Kameras">
      {seats(s).map((player, i) => {
        if (!player)
          return (
            <div className="seat vacant" key={i}>
              <Plus />
              Freier Platz
            </div>
          )
        const { id, name, spent } = player
        const isHost = id === 'host'
        const online = s.online.includes(id)
        const TicketIcon = spent ? TicketX : Ticket
        return (
          <div
            key={id}
            className={
              'seat' +
              (isHost ? ' moderator' : '') +
              (id === active ? ' active' : '') +
              (id === hidden ? ' cutout' : '')
            }
          >
            <div className="portrait">
              {player.bot ? (
                <div className="standin">
                  <Bot aria-label="Bot" />
                </div>
              ) : (
                hidden !== id && (
                  <Camera
                    id={id}
                    fallback={<div className="standin">{isHost ? <MicVocal /> : <UserRound />}</div>}
                  />
                )
              )}
            </div>
            {!online && <small>Offline</small>}
            <div className="strap">
              <b>{name}</b>
              {!isHost && (
                <TicketIcon
                  className={spent ? 'used' : ''}
                  aria-label={spent ? 'Joker eingesetzt' : 'Joker verfügbar'}
                />
              )}
            </div>
            {kick && !isHost && (
              <button
                className="remove"
                aria-label={name + ' entfernen'}
                title="Platz freigeben"
                onClick={() => kick(id)}
              >
                <Plus />
              </button>
            )}
          </div>
        )
      })}
    </section>
  )
}

function TimerDisplay({ s }: { s: Snapshot }) {
  const [now, setNow] = useState(s.now)
  useEffect(() => {
    const delta = Date.now() - s.now
    setNow(s.now)
    if (!s.deadline || s.pausedAt) return
    const handle = setInterval(() => setNow(Date.now() - delta), 150)
    return () => clearInterval(handle)
  }, [s.now, s.deadline, s.pausedAt])
  if (!s.deadline) return null
  const seconds = Math.max(0, Math.ceil((s.deadline - (s.pausedAt ?? now)) / 1000))
  return (
    <span className={'time' + (seconds <= 5 ? ' low' : '')}>
      <Timer />
      {seconds}
    </span>
  )
}
const resultText = {
  right: 'Richtig!',
  wrong: 'Leider falsch',
  skipped: 'Übersprungen',
  stealRight: 'Frage geklaut!',
  stealWrong: 'Joker verspielt',
}

export function Board({ s, hidden }: { s: Snapshot; hidden?: string }) {
  const current = s.players[s.turn]
  const actor = s.players.find((p) => p.id === s.thief) ?? current
  const cue = {
    lobby: 'Gleich geht’s los',
    answer: actor?.name + ' ist dran',
    grade: 'Antwort abgegeben',
    claim: 'Wer klaut die Frage?',
    steal: actor?.name + ' klaut',
    gradeSteal: 'Antwort abgegeben',
    reveal: resultText[s.result ?? 'skipped'],
    won: 'Gewonnen!',
    empty: 'Kurze Fragenpause',
  }[s.phase]
  const title = s.pausedAt
    ? 'Pause'
    : s.phase === 'won'
      ? actor.name + ' gewinnt!'
      : s.phase === 'reveal'
        ? (s.solution ?? 'Nächste Frage')
        : s.phase === 'lobby'
          ? 'Willkommen zur Show'
          : (s.prompt ?? s.categories[s.category])
  const active = s.phase === 'lobby' ? undefined : actor?.id
  return (
    <div className={'board ' + s.phase + (s.pausedAt ? ' paused' : '')}>
      <header className="questionHead">
        <Logo />
        <div className="question" aria-live="polite">
          <div className="cue">
            {s.pausedAt ? 'Gleich geht’s weiter' : cue} <TimerDisplay s={s} />
          </div>
          <h2
            key={s.phase + s.round + s.turn}
            className={
              title.length > 110 ? 'long' : title.length > 68 ? 'medium' : title.length > 36 ? 'short' : ''
            }
          >
            {title}
          </h2>
          {s.phase === 'won' && <div className="lastSolution">{s.solution}</div>}
        </div>
        <div className="round">
          Runde<strong>{String(s.round).padStart(2, '0')}</strong>
        </div>
      </header>
      <div className="scores">
        {seats(s).map((p, i) =>
          p === host ? (
            <div className="categories" key="labels">
              {s.categories.map((cat, n) => (
                <span
                  key={n}
                  className={
                    (n === s.category && s.phase !== 'lobby' ? 'chosen ' : '') +
                    (cat.length > 13 ? 'small' : '')
                  }
                >
                  {cat}
                </span>
              ))}
            </div>
          ) : (
            <div className="column" key={p?.id ?? i} aria-label={p && p.name + ' · ' + s.categories[p.level]}>
              {s.categories.map((_, n) => {
                const done = p && (p.level > n || s.winner === p.id)
                const mark = p && p.level === n && s.phase !== 'lobby'
                return (
                  <div
                    key={n}
                    className={'rung ' + (done ? 'done' : mark ? (p?.id === active ? 'focus' : 'here') : '')}
                  >
                    {done ? <Check strokeWidth={4} /> : mark ? <Diamond fill="currentColor" /> : null}
                  </div>
                )
              })}
            </div>
          ),
        )}
      </div>
      <Lineup s={s} hidden={hidden} active={active} />
      {s.phase === 'won' && (
        <div className="celebration" aria-hidden>
          {Array.from({ length: 44 }, (_, i) => (
            <i key={i} style={{ left: ((i * 37) % 100) + '%', animationDelay: ((i * 7) % 21) / 9 + 's' }} />
          ))}
        </div>
      )}
    </div>
  )
}
