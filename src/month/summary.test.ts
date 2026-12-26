import { expect, it } from 'vitest'
import { type Category, starterCategories } from '../categories/category.ts'
import type { Movement } from '../movements/movement.ts'
import { groupSpending, summarize } from './summary.ts'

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
    toPay: 0,
    toCollect: 0,
    estimate: 1_950,
    byCategory: [
      { categoryId: 'casa', cents: 5_050 },
      { categoryId: 'super', cents: 3_000 },
    ],
  })
})

it('lo pendiente va aparte y solo cambia el estimado', () => {
  const summary = summarize([
    movement({ cents: 1_000 }),
    movement({ cents: 300, status: 'pending' }),
    movement({ cents: 200, status: 'pending', categoryId: 'casa' }),
    movement({ cents: 9_000, status: 'pending', kind: 'income' }),
  ])
  expect(summary).toEqual({
    income: 0,
    expenses: 1_000,
    net: -1_000,
    toPay: 500,
    toCollect: 9_000,
    estimate: 7_500,
    byCategory: [{ categoryId: 'super', cents: 1_000 }],
  })
})

it('lo omitido no cuenta en ningún total', () => {
  const summary = summarize([movement({ status: 'skipped' })])
  expect(summary).toEqual(summarize([]))
})

it('el neto es negativo si se gastó más de lo que entró', () => {
  expect(summarize([movement({ cents: 700 })]).net).toBe(-700)
})

it('reúne los gastos en grupos, sin perder ninguno', () => {
  const byId = new Map(starterCategories.map((one): [string, Category] => [one.id, one]))
  const { byCategory, expenses } = summarize([
    movement({ cents: 1_000 }),
    movement({ cents: 4_000, categoryId: 'kiosco' }),
    movement({ cents: 2_000, categoryId: 'nafta' }),
    // Lo de los vehículos se suma a Transporte.
    movement({ cents: 2_500, categoryId: 'moto-seguro' }),
    movement({ cents: 300, categoryId: 'borrada' }),
  ])
  const spending = groupSpending(byCategory, byId)
  expect(spending.map(({ family, cents }) => [family, cents])).toEqual([
    ['comida', 5_000],
    ['transporte', 4_500],
    ['otros', 300],
  ])
  expect(spending[0]?.categories.map(({ categoryId }) => categoryId)).toEqual(['kiosco', 'super'])
  expect(spending.reduce((sum, { cents }) => sum + cents, 0)).toBe(expenses)
})
