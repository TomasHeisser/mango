import { expect, it } from 'vitest'
import type { Market } from '../market/market.ts'
import type { Movement } from '../movements/movement.ts'
import { compareSalary, defaultSettings, salariesOf, sinceOf } from './salary.ts'

const income = (id: string, date: string, cents: number, changes: Partial<Movement> = {}) => ({
  id,
  kind: 'income' as const,
  status: 'confirmed' as const,
  cents,
  date,
  categoryId: 'sueldo',
  note: '',
  method: 'bank' as const,
  ...changes,
})
const market: Market = {
  savedAt: 0,
  rates: [],
  inflation: [
    ['2026-09', 3],
    ['2026-10', 40],
    ['2026-11', 0],
  ],
}

it('da lo mismo que el ejemplo de los casos de uso', () => {
  const points = compareSalary(
    [
      ['2026-09', 10_000_000],
      ['2026-11', 15_000_000],
      ['2026-12', 15_000_000],
    ],
    '2026-09',
    market,
  )
  expect(points.map(({ month, cents, reference }) => [month, cents, reference])).toEqual([
    ['2026-09', 10_000_000, 10_000_000],
    ['2026-10', undefined, 14_000_000],
    ['2026-11', 15_000_000, 14_000_000],
    ['2026-12', 15_000_000, 14_000_000],
  ])
  expect(points[0]?.variation).toBeCloseTo(0)
  expect(points[1]?.variation).toBeUndefined()
  expect(points[2]?.variation).toBeCloseTo(0.071, 3)
  expect(points.map(({ isProvisional }) => isProvisional)).toEqual([false, false, false, true])
})

it('suma los sueldos de cada mes, sin lo que no cuenta', () => {
  const movements = [
    income('b', '2026-12-05', 200),
    income('a', '2026-11-05', 100),
    income('c', '2026-12-20', 300),
    income('aguinaldo', '2026-12-18', 900),
    income('venta', '2026-12-18', 900, { categoryId: 'ventas' }),
    income('falta', '2026-12-30', 900, { status: 'pending' }),
  ]
  const settings = { ...defaultSettings, excluded: ['aguinaldo'] }
  expect(salariesOf(movements, settings)).toEqual([
    ['2026-11', 100],
    ['2026-12', 500],
  ])
})

it('empieza por el mes elegido, o por el de un año atrás', () => {
  const salaries: [string, number][] = [
    ['2025-06', 1],
    ['2026-01', 1],
    ['2026-12', 1],
  ]
  expect(sinceOf(salaries, { ...defaultSettings, since: '2025-06' })).toBe('2025-06')
  expect(sinceOf(salaries, { ...defaultSettings, since: '2025-07' })).toBe('2026-01')
  expect(sinceOf([], defaultSettings)).toBeUndefined()
})
