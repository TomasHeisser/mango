import { expect, it } from 'vitest'
import type { Movement } from '../movements/movement.ts'
import { summarize } from './summary.ts'

const movement = (change: Partial<Movement>): Movement => ({
  kind: 'expense',
  status: 'confirmed',
  cents: 100,
  date: '2026-12-24',
  categoryId: 'super',
  note: '',
  method: 'bank',
  ...change,
})

it('suma ingresos, gastos y neto, y ordena las categorías de mayor a menor', () => {
  const summary = summarize([
    movement({ cents: 1_000 }),
    movement({ cents: 5_050, categoryId: 'casa' }),
    movement({ cents: 2_000, method: 'cash' }),
    movement({ cents: 10_000, kind: 'income', categoryId: 'sueldo' }),
  ])
  expect(summary).toEqual({
    income: 10_000,
    expenses: 8_050,
    net: 1_950,
    byCategory: [
      { categoryId: 'casa', cents: 5_050 },
      { categoryId: 'super', cents: 3_000 },
    ],
  })
})

it.each(['pending', 'skipped'] as const)('no cuenta los que están en "%s"', (status) => {
  expect(summarize([movement({ status }), movement({ status, kind: 'income' })])).toEqual({
    income: 0,
    expenses: 0,
    net: 0,
    byCategory: [],
  })
})

it('el neto es negativo si se gastó más de lo que entró', () => {
  expect(summarize([movement({ cents: 700 })]).net).toBe(-700)
})
