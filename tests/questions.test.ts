import { describe, expect, it } from 'vitest'
import { builtinPack, validatePack } from '../server/questions'
import { PackError } from '../shared/validatePack'

function miniPack() {
  return builtinPack.map(({ name, questions }) => ({ name, questions: [{ ...questions[0] }] }))
}

describe('Quiz packs', () => {
  it('lets hosts export and reimport the complete default set without losing a question', () => {
    const imported = validatePack(JSON.parse(JSON.stringify(builtinPack)))
    expect(imported).toEqual(builtinPack)
    expect(imported.every((c) => c.questions.length >= 25)).toBe(true)
  })

  it('trims fields and only keeps the quiz data when importing a small custom set', () => {
    const pack = miniPack()
    const input = {
      name: '  Familie ',
      extra: 'ignore',
      questions: [{ text: '  Wer schnarcht? ', answer: '  Der Hund.  ', extra: 1 }],
    }
    const result = validatePack([input, ...pack.slice(1)])
    expect(result[0]).toEqual({
      name: 'Familie',
      questions: [{ text: 'Wer schnarcht?', answer: 'Der Hund.' }],
    })
    expect(input.questions[0].answer).toBe('  Der Hund.  ')
  })

  it('rejects repeats even across categories with differences in case, spaces or Unicode composition', () => {
    const pack = miniPack()
    pack[0].questions[0].text = 'Wer ist müde?'
    pack[4].questions.push({ text: 'WER    IST MÜDE?'.normalize('NFD'), answer: 'Alle' })
    expect(() => validatePack(pack)).toThrow('Kategorie 5, Frage 2: Diese Frage gibt es schon.')
  })

  it('accepts a full category at the exact editor limits', () => {
    const pack = miniPack()
    pack[2] = {
      name: 'F'.repeat(20),
      questions: Array.from({ length: 100 }, (_, i) => ({
        text: String(i).padStart(180, 'x'),
        answer: 'a'.repeat(150),
      })),
    }
    expect(validatePack(pack)).toEqual(pack)
  })

  it.each([null, {}, [], miniPack().slice(1), [...miniPack(), miniPack()[0]]].map((input) => ({ input })))(
    'rejects malformed or partial packs (case %#)',
    ({ input }) => {
      expect(() => validatePack(input)).toThrow(/sechs Kategorien/)
    },
  )

  it.each([
    null,
    { name: ' ', questions: [{ text: 'Hi', answer: 'Hallo' }] },
    { name: 'x'.repeat(21), questions: [{ text: 'Hi', answer: 'Hallo' }] },
    { name: 'Essen', questions: [] },
    { name: 'Essen', questions: Array.from({ length: 101 }, (_, i) => ({ text: String(i), answer: 'X' })) },
    { name: 'Essen', questions: [null] },
    { name: 'Essen', questions: [{ text: 42, answer: 'Ja' }] },
    { name: 'Essen', questions: [{ text: '\u200B', answer: 'Ja' }] },
    { name: 'Essen', questions: [{ text: 'Hallo?', answer: 'Ja\u0000' }] },
    { name: 'Essen', questions: [{ text: 'Hallo?', answer: '  ' }] },
    { name: 'Essen', questions: [{ text: 'x'.repeat(181), answer: 'Ja' }] },
    { name: 'Essen', questions: [{ text: 'Hi', answer: 'x'.repeat(151) }] },
  ])('reports bad categories or questions to the editor (case %#)', (category) => {
    const pack = [...miniPack().slice(0, 5), category]
    expect(() => validatePack(pack)).toThrow(PackError)
    expect(() => validatePack(pack)).toThrow(/Kategorie 6/)
  })
})
