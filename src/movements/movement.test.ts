import { expect, it } from 'vitest'
import { findProblems, MAX_CENTS, type Movement } from './movement.ts'

const valid: Movement = {
  kind: 'expense',
  status: 'confirmed',
  cents: 1_250_000,
  date: '2026-12-24',
  categoryId: 'super',
  note: '',
  method: 'bank',
}

it('acepta un movimiento sin descripción', () => {
  expect(findProblems(valid)).toEqual({})
})

it.each([
  ['cents', { cents: null }],
  ['cents', { cents: 0 }],
  ['cents', { cents: -100 }],
  ['cents', { cents: 0.5 }],
  ['cents', { cents: MAX_CENTS + 1 }],
  ['date', { date: '' }],
  ['date', { date: '2026-02-30' }],
  ['categoryId', { categoryId: '' }],
  ['note', { note: 'a'.repeat(201) }],
])('señala el problema en %s: %j', (field, change) => {
  expect(Object.keys(findProblems({ ...valid, ...change }))).toEqual([field])
})

it('señala todos los problemas juntos', () => {
  const problems = findProblems({ ...valid, cents: null, date: '', categoryId: '' })
  expect(Object.keys(problems)).toEqual(['cents', 'date', 'categoryId'])
})

it('un fijo no puede pasar a otro mes', () => {
  expect(findProblems(valid, '2026-12')).toEqual({})
  expect(findProblems({ ...valid, date: '2027-01-02' }, '2026-12')).toEqual({
    date: 'Es un fijo: elegí un día de diciembre de 2026',
  })
})
