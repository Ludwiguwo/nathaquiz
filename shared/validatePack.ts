import type { Pack } from './types'

export const questionLimits = { name: 20, count: 100, text: 180, answer: 150 }

export function questionKey(text: string) {
  return text.normalize().trim().replace(/\s+/g, ' ').toLowerCase()
}

export class PackError extends Error {
  constructor(
    message: string,
    readonly category: number,
    readonly question?: number,
  ) {
    const where = question === undefined ? '' : `, Frage ${question + 1}`
    super(`Kategorie ${category + 1}${where}: ${message}`)
  }
}

function field(value: unknown, label: string, max: number, c: number, q?: number) {
  const clean = typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : ''
  if (!clean || clean.length > max || !/[^\p{Cf}\s]/u.test(clean)) {
    throw new PackError(`${label} muss 1 bis ${max} Zeichen lang sein.`, c, q)
  }
  if (/\p{Cc}/u.test(clean)) throw new PackError(`${label} enthält ungültige Steuerzeichen.`, c, q)
  return clean
}

export function validatePack(input: unknown): Pack {
  if (!Array.isArray(input) || input.length !== 6) {
    throw new Error('Das Fragenset muss genau sechs Kategorien enthalten.')
  }

  const seen = new Set<string>()
  return Array.from(input, (item, c) => {
    const name = field(item?.name, 'Der Name', questionLimits.name, c)
    const rows = item?.questions
    if (!Array.isArray(rows) || !rows.length || rows.length > questionLimits.count) {
      throw new PackError(`Bitte 1 bis ${questionLimits.count} Fragen eintragen.`, c)
    }
    const questions = Array.from(rows, (row, q) => {
      const text = field(row?.text, 'Die Frage', questionLimits.text, c, q)
      const answer = field(row?.answer, 'Die Antwort', questionLimits.answer, c, q)
      const key = questionKey(text)
      if (seen.has(key)) throw new PackError('Diese Frage gibt es schon.', c, q)
      seen.add(key)
      return { text, answer }
    })
    return { name, questions }
  })
}
