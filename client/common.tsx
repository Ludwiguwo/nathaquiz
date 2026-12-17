import { useRef, useState, useEffect, type ReactNode } from 'react'
import { Check, Copy, X } from 'lucide-react'

export function Logo() {
  return (
    <div className="logo" role="img" aria-label="NathaQuiz">
      <span>natha</span>
      <strong>QUIZ</strong>
    </div>
  )
}

export function Modal({
  title,
  children,
  close,
  wide = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={wide ? 'wide' : ''}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="dialogBody">
        <header>
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Schließen">
            <X />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}

export function CopyButton({ text, label = 'Link kopieren' }: { text: string; label?: string }) {
  const [status, setStatus] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setStatus(true)
      setTimeout(() => setStatus(false), 2000)
    } catch {
      window.prompt('Bitte kopiere den Link.', text)
    }
  }
  return (
    <button className="btn" onClick={copy}>
      {status ? <Check /> : <Copy />}
      {status ? 'Kopiert' : label}
    </button>
  )
}

export function Rules() {
  return (
    <div className="rules">
      <h3>Sechs Schritte zum Sieg</h3>
      <p>
        Ihr startet alle in der ersten Kategorie. Pro Runde ist jede Person einmal dran. Tippe deine Antwort
        ein und schick sie ab. Nur die Spielleitung sieht, was du geschrieben hast.
      </p>
      <p>
        Richtig? Du steigst für deinen nächsten Zug eine Kategorie auf. Bei einer falschen Antwort probierst
        du es dort mit einer neuen Frage noch einmal. Wer die eigene Frage in der sechsten Kategorie richtig
        beantwortet, gewinnt.
      </p>
      <h3>Eine Frage klauen</h3>
      <p>
        Ab Runde zwei hast du einen Joker für das ganze Spiel. Wenn jemand falsch antwortet, kannst du dich
        fünf Sekunden lang melden. Bei mehreren Meldungen zählt die Reihenfolge nach der Person, die gerade
        dran war.
      </p>
      <p>
        Nur wer die Frage bekommt, setzt den Joker ein. Richtig geht es eine Stufe hoch, falsch eine runter,
        höchstens bis zum Start. Dein normaler Zug bleibt dir. Auf der letzten Stufe kannst du nicht mehr
        klauen.
      </p>
      <h3>Im Stream</h3>
      <p>
        Verwende den OBS-Link für die Show und halte dein Spielfenster privat. Die Spielleitung kann die
        Spielmikrofone während der Frage automatisch stummschalten. Dein Ton in OBS bleibt unverändert.
      </p>
    </div>
  )
}
