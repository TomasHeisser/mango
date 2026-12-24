import { expect, it } from 'vitest'
import { findRecurringProblems, isDue, type Recurring } from './recurring.ts'

const internet: Recurring = {
  name: 'Internet',
  kind: 'expense',
  categoryId: 'internet',
  cents: 100_000,
  method: 'bank',
  every: 1,
  start: '2026-11',
  end: null,
  day: 15,
  order: 0,
  paused: false,
}

const dueMonths = (change: Partial<Recurring>) =>
  ['2026-10', '2026-11', '2026-12', '2027-01', '2027-02', '2027-05', '2027-11'].filter((month) =>
    isDue({ ...internet, ...change }, month),
  )

it('corresponde según su frecuencia, contando desde el primer mes', () => {
  expect(dueMonths({})).toEqual(['2026-11', '2026-12', '2027-01', '2027-02', '2027-05', '2027-11'])
  expect(dueMonths({ every: 2 })).toEqual(['2026-11', '2027-01', '2027-05', '2027-11'])
  expect(dueMonths({ every: 3 })).toEqual(['2026-11', '2027-02', '2027-05', '2027-11'])
  expect(dueMonths({ every: 6 })).toEqual(['2026-11', '2027-05', '2027-11'])
  expect(dueMonths({ every: 12 })).toEqual(['2026-11', '2027-11'])
})

it('no corresponde en pausa ni después de terminar', () => {
  expect(dueMonths({ paused: true })).toEqual([])
  expect(dueMonths({ end: '2026-12' })).toEqual(['2026-11', '2026-12'])
})

it('acepta un fijo completo, con o sin vencimiento y fin', () => {
  expect(findRecurringProblems(internet)).toEqual({})
  expect(findRecurringProblems({ ...internet, day: null, end: '2026-11' })).toEqual({})
})

it.each([
  ['name', { name: '' }],
  ['cents', { cents: null }],
  ['cents', { cents: 0 }],
  ['cents', { cents: 10_000_000_000_001 }],
  ['categoryId', { categoryId: '' }],
  ['day', { day: 0 }],
  ['day', { day: 32 }],
  ['day', { day: Number.NaN }],
  ['start', { start: '' }],
  ['end', { end: '2026-13' }],
  ['end', { end: '2026-10' }],
] as const)('explica qué corregir en %s con %j', (field, change) => {
  expect(Object.keys(findRecurringProblems({ ...internet, ...change }))).toEqual([field])
})
