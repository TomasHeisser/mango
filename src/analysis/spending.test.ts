import { expect, it } from 'vitest'
import type { Market } from '../market/market.ts'
import type { Movement } from '../movements/movement.ts'
import { compareMonth, dayToCompare, spendingOf, totalOf } from './spending.ts'
import { converter, explain } from './units.ts'

const expense = (date: string, cents: number, changes: Partial<Movement> = {}): Movement => ({
  kind: 'expense',
  status: 'confirmed',
  cents,
  date,
  categoryId: 'super',
  note: '',
  method: 'bank',
  ...changes,
})
const market: Market = {
  savedAt: 0,
  rates: [
    { day: '2026-10-01', sell: 100_000, buy: 99_000 },
    { day: '2026-11-01', sell: 200_000, buy: 199_000 },
  ],
  inflation: [
    ['2026-10', 5],
    ['2026-11', 10],
  ],
}
const asIs = converter('pesos', undefined)

it('compara cada categoría con el mes anterior y con el promedio', () => {
  const spending = spendingOf(
    [
      expense('2026-10-05', 100_000),
      expense('2026-11-05', 300_000),
      expense('2026-11-06', 50_000, { categoryId: 'ropa' }),
      expense('2026-12-05', 400_000),
      expense('2026-12-06', 900_000, { status: 'pending' }),
      expense('2026-12-07', 900_000, { kind: 'income' }),
    ],
    'paid',
    asIs,
  )
  expect(compareMonth(spending, '2026-12')).toEqual({
    cents: 400_000,
    compared: 400_000,
    previous: 350_000,
    average: 225_000,
    averaged: 2,
    categories: [
      { categoryId: 'super', cents: 400_000, previous: 300_000, average: 200_000 },
      { categoryId: 'ropa', cents: 0, previous: 50_000, average: 25_000 },
    ],
  })
  expect(compareMonth(spending, '2026-10')).toMatchObject({ previous: undefined, averaged: 0 })
})

it('un mes sin terminar se compara hasta el mismo día, y los fijos enteros', () => {
  const rent = { categoryId: 'alquiler' }
  const movements = [
    expense('2026-11-05', 100_000),
    expense('2026-11-28', 700_000),
    expense('2026-11-12', 5_000_000, rent),
    expense('2026-12-03', 150_000),
    expense('2026-12-04', 6_000_000, rent),
  ]
  const soFar = {
    spending: spendingOf(movements, 'paid', asIs, 10),
    fixed: new Set(['alquiler']),
  }
  expect(compareMonth(spendingOf(movements, 'paid', asIs), '2026-12', soFar)).toEqual({
    // El total es el del mes, con los fijos.
    cents: 6_150_000,
    compared: 150_000,
    previous: 100_000,
    average: 100_000,
    averaged: 1,
    categories: [
      { categoryId: 'alquiler', cents: 6_000_000, previous: 5_000_000, average: 5_000_000 },
      { categoryId: 'super', cents: 150_000, previous: 100_000, average: 100_000 },
    ],
  })
})

it('solo el mes en curso se compara por día, y su último día ya cuenta entero', () => {
  expect(dayToCompare('2026-12', '2026-12-10')).toBe(10)
  expect(dayToCompare('2026-11', '2026-12-10')).toBeUndefined()
  expect(dayToCompare('2027-02', '2027-02-28')).toBeUndefined()
})

it('por mes de compra cuenta todas las cuotas el día en que se compró', () => {
  const credit = { method: 'credit', purchasedOn: '2026-11-20' } as const
  const movements = [
    expense('2026-12-01', 100_000, credit),
    expense('2027-01-01', 100_000, { ...credit, status: 'pending' }),
  ]
  const [paid, bought] = [
    spendingOf(movements, 'paid', asIs),
    spendingOf(movements, 'bought', asIs),
  ]
  expect([totalOf(paid, '2026-11'), totalOf(paid, '2026-12')]).toEqual([0, 100_000])
  expect([totalOf(bought, '2026-11'), totalOf(bought, '2026-12')]).toEqual([200_000, 0])
})

it('convierte cada monto con los datos de su fecha', () => {
  expect(converter('real', market)(100_000, '2026-10-20')).toBe(110_000)
  expect(converter('real', market)(100_000, '2026-12-20')).toBe(100_000)
  expect(converter('dollars', market)(1_000_000, '2026-10-20')).toBe(1_000)
  expect(converter('dollars', market)(1_000_000, '2026-11-20')).toBe(500)
  expect(converter('dollars', market)(1_000_000, '2026-09-20')).toBeUndefined()
  expect(converter('dollars', undefined)(1_000_000, '2026-11-20')).toBeUndefined()
})

it('dice hasta cuándo llegan los datos', () => {
  expect(explain('pesos', undefined)).toBeUndefined()
  expect(explain('real', market)).toContain('noviembre de 2026')
  expect(explain('dollars', market)).toContain('1 nov 2026')
  expect(explain('dollars', undefined)).toContain('Conectate')
})
