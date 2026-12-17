import { useCallback, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ArrowRight, Bot, CircleHelp, Hash, MicVocal, UserRound } from 'lucide-react'
import '@fontsource-variable/figtree/index.css'
import '@fontsource-variable/outfit/index.css'
import { Logo, Modal, Rules } from './common'
import { initialEntry, invite, obs } from './session'
import { Room } from './Room'
import './style.css'

function App() {
  const [entry, enter] = useState(initialEntry)
  const [code, setCode] = useState(invite ?? '')
  const [name, setName] = useState('')
  const [rules, setRules] = useState(false)
  const [error, setError] = useState('')
  const exit = useCallback((message = '') => {
    enter(null)
    setError(message)
  }, [])
  if (entry) return <Room entry={entry} exit={exit} />
  if (obs)
    return (
      <main className="connecting">
        <Logo />
        <p>{error || 'Die Show ist beendet.'}</p>
      </main>
    )
  return (
    <main className="home">
      <button className="help" onClick={() => setRules(true)}>
        <CircleHelp size={19} /> Spielregeln
      </button>
      <section className="homeInner">
        <h1>
          <Logo />
        </h1>
        <form
          className="join"
          onSubmit={(e) => {
            e.preventDefault()
            enter({ kind: 'join', code, name })
          }}
        >
          <label>
            <Hash />
            <input
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-label="Raumcode"
              autoComplete="off"
              placeholder="Raumcode"
              required
              pattern="[0-9]{6}"
              title="Sechsstelliger Raumcode"
              inputMode="numeric"
            />
          </label>
          <label>
            <UserRound />
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="Dein Name"
              placeholder="Dein Name"
              autoComplete="nickname"
              required
              maxLength={18}
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="btn primary" type="submit">
            Mitspielen <ArrowRight />
          </button>
        </form>
        <div className="or">oder</div>
        <button className="hostButton" onClick={() => enter({ kind: 'create' })}>
          <MicVocal size={21} /> Eigene Show hosten
        </button>
        <button className="hostButton practice" onClick={() => enter({ kind: 'create', practice: true })}>
          <Bot size={20} /> Testrunde mit Bots
        </button>
      </section>
      {rules && (
        <Modal title="Spielregeln" close={() => setRules(false)}>
          <Rules />
        </Modal>
      )}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
