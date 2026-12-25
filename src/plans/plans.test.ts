import { expect, it } from 'vitest'
import type { Movement } from '../movements/movement.ts'
import { type DollarEntry, paidOf, type SavedPlan, savedDollars } from './plans.ts'

const movement: Movement = {
  kind: 'expense',
  status: 'confirmed',
  cents: 15_000_000,
  date: '2026-12-10',
  categoryId: 'deudas',
  note: '',
  method: 'bank',
}
const bike: SavedPlan = {
  id: 'bici',
  name: 'Devolución bicicleta',
  total: 50_000,
  currency: 'USD',
  categoryId: 'deudas',
}
const entry: DollarEntry = { date: '2026-12-01', usd: 30_000, note: 'Los que ya tenía' }

it('suma los pagos de un plan en su moneda', () => {
  const payments = [
    { ...movement, planId: 'bici', usd: 10_000 },
    { ...movement, planId: 'otro', usd: 7_000 },
    { ...movement, planId: 'bici', usd: 5_000, status: 'pending' as const },
    movement,
  ]
  expect(paidOf(bike, payments, [])).toBe(10_000)
  expect(paidOf({ ...bike, currency: 'ARS' }, payments, [])).toBe(15_000_000)
})

it('pagar con dólares ahorrados baja el plan y el ahorro', () => {
  const entries = [entry, { ...entry, usd: -20_000, planId: 'bici' }]
  expect(paidOf(bike, [], entries)).toBe(20_000)
  expect(savedDollars([], entries)).toBe(10_000)
})

it('los dólares comprados se suman al ahorro y los vendidos se restan', () => {
  const movements = [
    { ...movement, usd: 10_000 },
    { ...movement, kind: 'income' as const, usd: 4_000 },
    // Se entregaron en el momento.
    { ...movement, usd: 9_000, planId: 'bici' },
    // Una compra vieja, sin la cantidad.
    movement,
  ]
  expect(savedDollars(movements, [entry])).toBe(36_000)
})
