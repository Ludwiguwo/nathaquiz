import { useRef, useState } from 'react'
import { Check, ChevronDown, Download, Plus, Trash2, Upload } from 'lucide-react'
import type { Category, Pack, Question } from '../shared/types'
import { PackError, questionLimits as limits, validatePack } from '../shared/validatePack'
import './questions.css'

type Props = { pack: Pack; onSave: (pack: Pack) => void }

function downloadPack(pack: Pack) {
  const blob = new Blob([JSON.stringify(pack, null, 2)], { type: 'application/json' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = 'nathaquiz-fragen.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}

export function QuestionEditor({ pack, onSave }: Props) {
  const [draft, setDraft] = useState(pack)
  const [category, setCategory] = useState(0)
  const [open, setOpen] = useState<number | null>(null)
  const [error, setError] = useState('')
  const file = useRef<HTMLInputElement>(null)
  const name = useRef<HTMLInputElement>(null)
  const addButton = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const current = draft[category]
  const rows = current.questions

  function select(index: number) {
    setCategory(index)
    setOpen(null)
    list.current?.scrollTo(0, 0)
  }

  function edit(changes: Partial<Category>) {
    setDraft(draft.map((item, i) => (i === category ? { ...item, ...changes } : item)))
    setError('')
  }

  function updateQuestion(index: number, patch: Partial<Question>) {
    edit({ questions: rows.map((row, i) => (i === index ? { ...row, ...patch } : row)) })
  }

  function expand(index: number) {
    setOpen(index)
    requestAnimationFrame(() => {
      const row = list.current?.querySelector('.qe-open')
      row?.scrollIntoView({ block: 'nearest' })
      const question = row?.querySelector('textarea')
      const answer = row?.querySelector('input')
      const target = question?.value.trim() && !answer?.value.trim() ? answer : question
      target?.focus({ preventScroll: true })
    })
  }

  function add(replace = false) {
    if (replace && !window.confirm(`Alle Fragen in "${current.name}" im Entwurf ersetzen?`)) return
    edit({ questions: [{ text: '', answer: '' }, ...(replace ? [] : rows)] })
    expand(0)
  }

  function apply(action: (pack: Pack) => void) {
    try {
      const clean = validatePack(draft)
      setError('')
      action(clean)
    } catch (issue) {
      if (issue instanceof PackError) {
        select(issue.category)
        if (issue.question !== undefined) expand(issue.question)
        else if (!draft[issue.category].questions.length)
          requestAnimationFrame(() => addButton.current?.focus())
        else requestAnimationFrame(() => name.current?.focus())
      }
      setError(issue instanceof Error ? issue.message : 'Bitte prüfe dein Fragenset.')
    }
  }

  async function importPack(source: File) {
    try {
      if (source.size > 2_000_000) throw new Error('Die Datei darf höchstens 2 MB groß sein.')
      const clean = validatePack(JSON.parse(await source.text()))
      if (!window.confirm('Alle sechs Kategorien im Entwurf durch die Datei ersetzen?')) return
      setDraft(clean)
      select(0)
      setError('')
    } catch (issue) {
      setError(
        issue instanceof Error && !(issue instanceof SyntaxError)
          ? issue.message
          : 'Die Datei enthält kein gültiges JSON.',
      )
    }
  }

  return (
    <section className="qe" aria-label="Fragenset bearbeiten">
      <div className="qe-categories" role="group" aria-label="Kategorien">
        {draft.map((item, i) => (
          <button
            type="button"
            key={i}
            title={item.name}
            aria-pressed={i === category}
            onClick={() => select(i)}
          >
            <span>{i + 1}</span>
            <b>{item.name || 'Ohne Titel'}</b>
          </button>
        ))}
      </div>

      <div className="qe-head">
        <label>
          Name der Kategorie
          <input
            ref={name}
            value={current.name}
            maxLength={limits.name}
            onChange={(event) => edit({ name: event.target.value })}
          />
        </label>
        <button
          type="button"
          className="btn"
          ref={addButton}
          disabled={rows.length >= limits.count}
          onClick={() => add()}
        >
          <Plus size={18} /> Neue Frage
        </button>
      </div>
      {category === 5 && current.name === 'Insider' && (
        <p className="qe-hint">
          Mach das Finale persönlich! Tausche die Fragen zu Serien und Internet gegen eure Insider aus.
        </p>
      )}
      <div className="qe-count">
        <span>
          {rows.length} {rows.length === 1 ? 'Frage' : 'Fragen'}
        </span>
        {rows.length > 0 && (
          <button type="button" onClick={() => add(true)}>
            Alle ersetzen
          </button>
        )}
      </div>

      <div className="qe-list" ref={list}>
        {!rows.length && <p>Füge mindestens eine Frage hinzu.</p>}
        {rows.map((row, i) => (
          <div key={i} className={open === i ? 'qe-open' : ''}>
            <button
              type="button"
              className="qe-row"
              aria-expanded={open === i}
              onClick={() => (open === i ? setOpen(null) : expand(i))}
            >
              <span>{String(i + 1).padStart(2, '0')}</span>
              <b>{row.text || 'Neue Frage'}</b>
              <ChevronDown size={18} />
            </button>
            {open === i && (
              <div className="qe-fields">
                <label>
                  Frage
                  <textarea
                    rows={2}
                    value={row.text}
                    maxLength={limits.text}
                    onChange={(event) => updateQuestion(i, { text: event.target.value })}
                  />
                </label>
                <label>
                  Lösung
                  <input
                    value={row.answer}
                    maxLength={limits.answer}
                    onChange={(event) => updateQuestion(i, { answer: event.target.value })}
                  />
                </label>
                <button
                  type="button"
                  className="icon"
                  aria-label="Frage löschen"
                  title="Frage löschen"
                  onClick={() => {
                    edit({ questions: rows.filter((_, n) => n !== i) })
                    setOpen(null)
                  }}
                >
                  <Trash2 size={18} />
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      {error && (
        <p className="qe-error" role="alert">
          {error}
        </p>
      )}
      <div className="qe-footer">
        <input
          ref={file}
          hidden
          type="file"
          accept=".json,application/json"
          onChange={(event) => {
            const source = event.target.files?.[0]
            if (source) void importPack(source)
            event.target.value = ''
          }}
        />
        <button type="button" onClick={() => file.current?.click()} title="JSON importieren">
          <Upload size={16} /> Import
        </button>
        <button type="button" onClick={() => apply(downloadPack)} title="JSON mit Lösungen exportieren">
          <Download size={16} /> Export
        </button>
        <button type="button" className="btn primary" onClick={() => apply(onSave)}>
          <Check size={18} /> Übernehmen
        </button>
      </div>
    </section>
  )
}
