import { expect, it } from 'vitest'
import type { Movement } from '../movements/movement.ts'
import { converter } from './units.ts'
import { flowsOf, summarize } from './year.ts'

const movement = (date: string, cents: number, changes: Partial<Movement> = {}): Movement => ({
  kind: 'expense',
  status: 'confirmed',
  cents,
  date,
  categoryId: 'super',
  note: '',
  method: 'bank',
  ...changes,
})
const income = { kind: 'income', categoryId: 'sueldo' } as const
const summaryOf = (year: string, movements: Movement[], now: string) => {
  const flows = flowsOf(movements, converter('pesos', undefined), now)
  return flows && summarize(year, flows, now)
}

const all = [
  movement('2025-11-05', 1_000, income),
  movement('2025-11-06', 400),
  movement('2025-12-05', 300, { categoryId: 'ropa' }),
  movement('2026-01-05', 5_000, income),
  movement('2026-10-05', 700),
  movement('2026-11-05', 900),
  movement('2026-12-05', 100, { categoryId: 'ropa' }),
  movement('2026-12-20', 9_999, { status: 'pending' }),
  movement('2027-01-05', 9_999),
]

it('suma el año y dice con qué meses terminó mejor y peor, sin el que está en curso', () => {
  expect(summaryOf('2026', all, '2026-12')).toMatchObject({
    income: 5_000,
    expenses: 1_700,
    net: 3_300,
    best: '2026-01',
    worst: '2026-11',
    categories: [
      { categoryId: 'super', cents: 1_600 },
      { categoryId: 'ropa', cents: 100 },
    ],
  })
  expect(summaryOf('2026', all, '2026-12')?.months).toHaveLength(12)
})

it('compara solo los meses que están en los dos años', () => {
  const { comparison } = summaryOf('2026', all, '2026-12') ?? {}
  expect(comparison).toEqual({
    months: ['2026-11', '2026-12'],
    current: { income: 0, expenses: 1_000, net: -1_000 },
    previous: { income: 1_000, expenses: 700, net: 300 },
    changes: [
      { categoryId: 'super', cents: 900, previous: 400 },
      { categoryId: 'ropa', cents: 100, previous: 300 },
    ],
  })
  // El primer año no tiene con qué compararse, y empieza cuando empiezan los datos.
  const first = summaryOf('2025', all, '2026-12')
  expect(first?.months).toEqual(['2025-11', '2025-12'])
  expect(first?.comparison).toBeUndefined()
})

it('lo que venía de un mes anterior no cuenta como ingreso, y se informa aparte', () => {
  const carried = { ...income, origin: 'FEB26, fila 2 · categoría Ahorro' }
  expect(
    summaryOf('2026', [...all, movement('2026-02-01', 800, carried)], '2026-12'),
  ).toMatchObject({ income: 5_000, carried: 800 })
})

it('sin nada confirmado no hay resumen', () => {
  expect(summaryOf('2026', [movement('2026-12-20', 1, { status: 'pending' })], '2026-12')).toBe(
    undefined,
  )
})
