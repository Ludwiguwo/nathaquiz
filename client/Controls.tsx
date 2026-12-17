import { useState } from 'react'
import {
  ArrowRight,
  Check,
  X,
  SkipForward,
  Ticket,
  SendHorizontal,
  Play,
  RotateCcw,
  Pause,
} from 'lucide-react'
import type { Session, Snapshot } from '../shared/types'
import { questionLimits } from '../shared/validatePack'
import type { Send } from './session'

export function Controls({ s, session, send }: { s: Snapshot; session: Session; send: Send }) {
  const [answer, setAnswer] = useState('')
  const [question, setQuestion] = useState('')
  const [confirm, setConfirm] = useState<'skip' | 'rematch'>()
  const { id } = session
  const host = id === 'host'
  const { phase, players, turn } = s
  const actor = players.find((p) => p.id === s.thief) ?? players[turn]
  const self = players.find((p) => p.id === id)
  const isAnswer = phase === 'answer' || phase === 'steal'
  const grading = phase === 'grade' || phase === 'gradeSteal'
  const canClaim = phase === 'claim' && self && !self.spent && self.level < 5 && players[turn].id !== id
  const name = actor.name
  const next = players[(turn + 1) % players.length]
  if (confirm && host)
    return (
      <div className="controlRow">
        <strong>{confirm === 'skip' ? 'Frage wirklich überspringen?' : 'Spielstand verwerfen?'}</strong>
        <button className="btn" onClick={() => setConfirm(undefined)}>
          Abbrechen
        </button>
        <button className="btn primary" onClick={() => send({ type: confirm })}>
          {confirm === 'skip' ? 'Überspringen' : 'Zur Lobby'}
        </button>
      </div>
    )
  if (s.pausedAt)
    return (
      <div className="controlRow">
        {host ? (
          <>
            <button className="btn primary" onClick={() => send({ type: 'resume' })}>
              <Play /> Weiterspielen
            </button>
            <button className="btn" onClick={() => setConfirm('rematch')}>
              Zur Lobby
            </button>
          </>
        ) : (
          <strong>Die Spielleitung setzt gleich fort.</strong>
        )}
      </div>
    )
  if (phase === 'won')
    return (
      <div className="controlRow">
        {host ? (
          <button className="btn primary" onClick={() => send({ type: 'rematch' })}>
            <RotateCcw /> Revanche vorbereiten
          </button>
        ) : (
          <strong>Applaus für {name}!</strong>
        )}
      </div>
    )
  if (!host) {
    if (isAnswer && actor.id === id)
      return (
        <form
          className="controlRow answerForm"
          onSubmit={(e) => {
            e.preventDefault()
            send({ type: 'submit', text: answer })
          }}
        >
          <input
            placeholder="Deine Antwort"
            autoFocus
            autoComplete="off"
            maxLength={300}
            aria-label="Deine Antwort"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
          <button className="btn primary" disabled={!answer.trim()}>
            <SendHorizontal /> Abschicken
          </button>
          <small>Nur die Spielleitung sieht deine Antwort.</small>
        </form>
      )
    if (canClaim)
      return (
        <div className="controlRow">
          <button className="btn primary" onClick={() => send({ type: 'claim' })} disabled={s.claimed}>
            <Ticket />
            {s.claimed ? 'Gemeldet' : 'Frage klauen'}
          </button>
          <span>Richtig eine Stufe hoch, falsch eine runter.</span>
        </div>
      )
    const message =
      phase === 'reveal'
        ? next.name + ' ist als Nächstes dran.'
        : phase === 'claim'
          ? 'Der Joker ist im Spiel.'
          : grading
            ? 'Die Spielleitung prüft die Antwort.'
            : phase === 'empty'
              ? 'Die Spielleitung ergänzt die Fragen.'
              : name + ' antwortet gerade.'
    return (
      <div className="controlRow">
        <strong>{message}</strong>
      </div>
    )
  }
  return (
    <div className="controlRow hostActions">
      {phase === 'empty' ? (
        <form
          className="controlRow refill"
          onSubmit={(e) => {
            e.preventDefault()
            send({ type: 'refill', question: { text: question, answer } })
          }}
        >
          <strong>Alle Fragen gespielt</strong>
          <input
            required
            placeholder="Neue Frage"
            maxLength={questionLimits.text}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
          <input
            required
            placeholder="Lösung"
            maxLength={questionLimits.answer}
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
          />
          <button className="btn primary">Frage stellen</button>
        </form>
      ) : phase === 'reveal' ? (
        <button className="btn primary" onClick={() => send({ type: 'next' })}>
          Weiter mit {next.name} <ArrowRight />
        </button>
      ) : (
        <>
          <div className="private">
            <small>
              Lösung · Nur für dich {(s.remaining ?? 4) < 3 ? ' · Noch ' + s.remaining + ' Fragen' : ''}
            </small>
            <strong>{s.solution}</strong>
          </div>
          {grading ? (
            <>
              <div className="private">
                <small>Antwort von {name}</small>
                <strong>{s.submission}</strong>
              </div>
              <div className="gradeActions">
                <button className="btn correct" onClick={() => send({ type: 'grade', right: true })}>
                  <Check /> Richtig
                </button>
                <button className="btn" onClick={() => send({ type: 'grade', right: false })}>
                  <X /> Falsch
                </button>
              </div>
            </>
          ) : (
            <span>
              {phase === 'claim'
                ? 'Joker offen. Noch nicht auflösen!'
                : name + (s.online.includes(actor.id) ? ' antwortet ...' : ' ist offline.')}
            </span>
          )}
        </>
      )}
      {phase !== 'reveal' && (
        <button
          className="icon"
          title="Überspringen"
          aria-label="Überspringen"
          onClick={() => setConfirm('skip')}
        >
          <SkipForward />
        </button>
      )}
      <button
        className="icon"
        title="Pausieren"
        aria-label="Pausieren"
        onClick={() => send({ type: 'pause' })}
      >
        <Pause />
      </button>
    </div>
  )
}
