import { useState, useEffect, type ReactNode } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import {
  Radio,
  Play,
  Settings2,
  CircleHelp,
  LogOut,
  BookOpen,
  AudioLines,
  MonitorUp,
  Music2,
} from 'lucide-react'
import type { Entry, Pack, Session, Snapshot } from '../shared/types'
import { validatePack } from '../shared/validatePack'
import { MediaProvider, MediaControls, MediaSettings } from './Media'
import { Board, Lineup } from './Board'
import { Controls } from './Controls'
import { QuestionEditor } from './QuestionEditor'
import { Logo, Modal, Rules, CopyButton } from './common'
import { broadcastSound, hideCam, obs, useRoom, type Send } from './session'
import { toggleEffects, useCues } from './sounds'

type Panel = 'rules' | 'devices' | 'stream' | 'pack' | 'leave' | 'settings' | 'kick'
const titles = {
  rules: 'Spielregeln',
  devices: 'Kamera & Mikrofon',
  stream: 'OBS & Showansicht',
  pack: 'Fragen bearbeiten',
  leave: 'Raum verlassen?',
  settings: 'Spieleinstellungen',
  kick: 'Platz freigeben?',
}
const packKey = 'natha-questions'

function BroadcastOptions({ session }: { session: Session }) {
  const [hide, setHide] = useState(false)
  const [audio, setAudio] = useState(false)
  const url =
    location.origin +
    '/?show=' +
    session.code +
    (hide ? '&hide=1' : '') +
    (audio ? '&sound=1' : '') +
    '#' +
    session.broadcast
  return (
    <div className="options">
      <p>
        Füge diesen Link in OBS als Browserquelle mit 1920 × 1080 ein. Die Show zeigt keine Eingaben,
        Raumcodes oder privaten Lösungen.
      </p>
      <label>
        <input type="checkbox" checked={hide} onChange={(e) => setHide(e.target.checked)} /> Mein Kamerafeld
        transparent lassen
      </label>
      <label>
        <input type="checkbox" checked={audio} onChange={(e) => setAudio(e.target.checked)} /> Stimmen der
        anderen in der Quelle abspielen
      </label>
      <small>Nur einschalten, wenn OBS den Spielton nicht schon über den Desktop aufnimmt.</small>
      <div className="row">
        <CopyButton text={url} label="OBS-Link kopieren" />
        <a className="btn" href={url} target="_blank" rel="noopener noreferrer">
          Show öffnen <MonitorUp />
        </a>
      </div>
      <p>Halte den Link privat. Er gibt Zugriff auf die Show mit Ton und Bild.</p>
      <h3>Webcam schon in OBS?</h3>
      <p>
        Wähle für die virtuelle Kamera in OBS als Ausgabe „Quelle“ und nur deine Webcam. Starte die virtuelle
        Kamera. Wähle im Spiel unter Kamera „Nur OBS Virtual Camera“. So sendest du dein Gesicht und nicht den
        gesamten Stream.
      </p>
    </div>
  )
}

function PackPanel({ s, send, close }: { s: Snapshot; send: Send; close: () => void }) {
  const [saved] = useState<Pack | undefined>(() => {
    try {
      return validatePack(JSON.parse(localStorage.getItem(packKey) || 'null'))
    } catch {
      return undefined
    }
  })
  const [pack, setPack] = useState(s.pack!)
  function save(pack: Pack) {
    send({ type: 'pack', pack }, () => {
      try {
        localStorage.setItem(packKey, JSON.stringify(pack))
      } catch {
        /* The room already holds this pack. */
      }
      close()
    })
  }
  return (
    <>
      <div className="packTools">
        {saved && (
          <button className="btn" disabled={pack === saved} onClick={() => setPack(saved)}>
            Zuletzt gespeichert
          </button>
        )}
        <button className="btn" onClick={() => send({ type: 'pack', pack: null }, close)}>
          Standardset verwenden
        </button>
      </div>
      <QuestionEditor key={pack === saved ? 'saved' : 'current'} pack={pack} onSave={save} />
    </>
  )
}

function RoomContent({
  s,
  session,
  send,
  leave,
  error,
}: {
  s: Snapshot
  session: Session
  send: Send
  leave: () => void
  error: string
}) {
  const [panel, setPanel] = useState<Panel>()
  const [remove, setRemove] = useState('')
  const [effects, setEffects] = useState(false)
  const close = () => setPanel(undefined)
  const { code, id } = session
  const host = id === 'host'
  const lobby = s.phase === 'lobby'
  const practice = s.players.length === 4 && s.players.every((player) => player.bot)
  const invite = location.origin + '/?join=' + code
  const media = () => setPanel('devices')
  const ready = s.players.length >= 2 && s.players.every((p) => s.online.includes(p.id))
  useCues(s, effects)
  useEffect(() => {
    if (!lobby) setPanel((v) => (v === 'settings' || v === 'pack' || v === 'kick' ? undefined : v))
  }, [lobby])
  let contents: ReactNode
  switch (panel) {
    case 'rules':
      contents = <Rules />
      break
    case 'devices':
      contents = <MediaSettings />
      break
    case 'stream':
      contents = <BroadcastOptions session={session} />
      break
    case 'settings':
      contents = (
        <div className="options">
          <label>
            Antwortzeit
            <select
              value={s.seconds}
              onChange={(e) => send({ type: 'settings', quiet: s.quiet, seconds: Number(e.target.value) })}
            >
              {[0, 15, 30, 45, 60, 90, 120].map((sec) => (
                <option key={sec} value={sec}>
                  {sec ? sec + ' Sekunden' : 'Ohne Zeitlimit'}
                </option>
              ))}
            </select>
          </label>
          <small>Nach Ablauf gilt die Antwort als falsch. Für den Joker bleiben immer fünf Sekunden.</small>
          <label>
            <input
              type="checkbox"
              checked={s.quiet}
              onChange={(e) => send({ type: 'settings', seconds: s.seconds, quiet: e.target.checked })}
            />{' '}
            Spieler beim Antworten stummschalten
          </label>
          <p>
            Du bleibst als Host zu hören. Die Spielmikrofone kehren bei der Auflösung zu ihrem vorherigen
            Zustand zurück.
          </p>
        </div>
      )
      break
    case 'pack':
      if (s.pack) contents = <PackPanel s={s} send={send} close={close} />
      break
    case 'kick':
      contents = (
        <div className="options">
          <p>{s.players.find((p) => p.id === remove)?.name} aus dem Raum entfernen?</p>
          <button className="btn" onClick={() => send({ type: 'kick', id: remove }, close)}>
            Platz freigeben
          </button>
        </div>
      )
      break
    case 'leave':
      contents = (
        <div className="options">
          <p>
            {host
              ? 'Damit schließt du den Raum für alle. Auch die OBS-Links werden ungültig.'
              : 'Dein Platz wird wieder frei.'}
          </p>
          <button className="btn primary" onClick={leave}>
            {host ? 'Raum schließen' : 'Raum verlassen'}
          </button>
        </div>
      )
      break
  }

  return (
    <main className={lobby ? 'room lobby' : 'room match'}>
      <nav>
        <div className="row">
          <MediaControls onSettings={media} />
          <button className="tool" aria-label="Kamera & Mikrofon" title="Kamera & Mikrofon" onClick={media}>
            <Settings2 />
            <span>Geräte</span>
          </button>
          <button
            className="icon"
            aria-label="Spielsounds"
            title="Spielsounds"
            aria-pressed={effects}
            onClick={() => {
              toggleEffects(!effects)
              setEffects(!effects)
            }}
          >
            <Music2 />
          </button>
        </div>
        <div className="row">
          <button className="tool obs" onClick={() => setPanel('stream')}>
            <Radio /> OBS
          </button>
          <button
            className="icon"
            title="Spielregeln"
            aria-label="Spielregeln"
            onClick={() => setPanel('rules')}
          >
            <CircleHelp />
          </button>
          {lobby && (
            <button
              className="icon"
              title="Raum verlassen"
              aria-label="Raum verlassen"
              onClick={() => setPanel('leave')}
            >
              <LogOut />
            </button>
          )}
        </div>
      </nav>
      {lobby ? (
        <section className="waiting">
          {practice ? (
            <div className="rehearsal">
              <Logo />
              <div>
                <h1>Testrunde</h1>
                <p>Du bewertest die Antworten der vier Bots. Ab Runde zwei können sie Fragen klauen.</p>
              </div>
            </div>
          ) : (
            <div className="invitation">
              <Logo />
              <div className="roomNumber">
                <span>Raumcode</span>
                <strong>{code}</strong>
                <CopyButton text={invite} label="Einladung kopieren" />
                {host && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) && (
                  <small className="localHint">Link und QR-Code gelten nur auf diesem Gerät.</small>
                )}
              </div>
              <div className="qr">
                <QRCodeSVG value={invite} size={132} fgColor="#260c20" />
              </div>
            </div>
          )}
          <div className="lobbyInfo">
            <h2>{s.players.length} von 4 dabei</h2>
            <button className="tool" onClick={media}>
              Kamera & Mikrofon einrichten
            </button>
          </div>
          <Lineup
            s={s}
            kick={
              host
                ? (id) => {
                    setRemove(id)
                    setPanel('kick')
                  }
                : undefined
            }
          />
          <div className="lobbyActions">
            {host ? (
              <>
                <button className="btn" onClick={() => setPanel('pack')}>
                  <BookOpen /> Fragen
                </button>
                <button className="btn" onClick={() => setPanel('settings')}>
                  <AudioLines /> {s.seconds ? s.seconds + ' Sek.' : 'Ohne Timer'}
                </button>
                <button className="btn primary" disabled={!ready} onClick={() => send({ type: 'start' })}>
                  <Play /> Show starten
                </button>
              </>
            ) : (
              <h3>Du bist dabei, {s.players.find((p) => p.id === id)?.name}!</h3>
            )}
          </div>
          <p className="hint">
            {host
              ? ready
                ? practice
                  ? 'Mit × machst du Platz für einen Gast.'
                  : 'Die Reihenfolge der Spieler entspricht der Sitzordnung.'
                : s.players.length < 2
                  ? 'Zum Starten braucht ihr mindestens zwei Spieler.'
                  : 'Alle Spieler müssen verbunden sein.'
              : 'Sobald der Host die Show startet, geht es hier weiter.'}
          </p>
        </section>
      ) : (
        <>
          <div className="stage">
            <Board s={s} />
          </div>
          <div className="actions">
            <Controls
              key={[s.round, s.turn, s.phase, host && Boolean(s.pausedAt)].join('-')}
              s={s}
              session={session}
              send={send}
            />
          </div>
        </>
      )}
      {contents && panel && (
        <Modal wide={panel === 'pack'} title={titles[panel]} close={close}>
          {error && <p role="alert">{error}</p>}
          {contents}
        </Modal>
      )}
      {error && !panel && (
        <div className="notice" role="alert">
          {error}
        </div>
      )}
    </main>
  )
}

export function Room({ entry, exit }: { entry: Entry; exit: (error?: string) => void }) {
  const { session, view, socket, error, send, leave, connected } = useRoom(entry, exit)
  if (!session || !view || !socket)
    return obs ? null : (
      <div className="connecting">
        <Logo />
        {error || 'Verbinde ...'}
        <button className="btn" onClick={leave}>
          Zurück
        </button>
      </div>
    )
  const quiet =
    session.id !== 'host' &&
    view.quiet &&
    !view.pausedAt &&
    ['answer', 'grade', 'steal', 'claim', 'gradeSteal'].includes(view.phase)
  return (
    <MediaProvider
      self={session.id}
      socket={socket}
      viewer={obs}
      quiet={quiet}
      audio={!obs || broadcastSound}
      excludeAudio={obs ? session.seat : undefined}
    >
      {obs ? (
        <main className="broadcast">
          <div className="stage">
            <Board s={view} hidden={hideCam ? session.seat : undefined} />
          </div>
        </main>
      ) : (
        <RoomContent s={view} session={session} send={send} leave={leave} error={error} />
      )}
      {!connected && <div className="notice">Verbindung unterbrochen. Neuer Versuch ...</div>}
    </MediaProvider>
  )
}
