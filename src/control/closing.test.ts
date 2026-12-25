import { describe, expect, it } from 'vitest'
import type { Movement } from '../movements/movement.ts'
import {
  type Balances,
  balanceOf,
  type Closing,
  closeMonth,
  differenceOf,
  openingOf,
  type SavedClosing,
} from './closing.ts'

const movement: Movement = {
  kind: 'expense',
  status: 'confirmed',
  cents: 100,
  date: '2027-01-05',
  categoryId: 'super',
  note: '',
  method: 'bank',
}
const start: Balances = { cash: 20_000, bank: 80_000, people: 0, card: 0 }
const closing = (id: string, change: Partial<Closing> = {}): SavedClosing => ({
  id,
  opening: 0,
  ahead: 0,
  imported: false,
  ...start,
  ...change,
})

describe('la cuenta cierra en los casos menos obvios', () => {
  // Es la tabla de "La cuenta central" en los casos de uso.
  it.each<[string, number, Partial<Balances>, number]>([
    ['pago 30.000 y 20.000 son de otros', 10_000, { bank: -30_000, people: 20_000 }, 0],
    ['otro paga y mi parte es 10.000', 10_000, { people: -10_000 }, 0],
    ['me devuelven 20.000', 0, { cash: 20_000, people: -20_000 }, 0],
    ['quedamos a mano y me debían 500', 500, { people: -500 }, 0],
    ['divido con crédito, el día de la compra', 0, { people: 20_000, card: 20_000 }, 0],
    ['divido con crédito, al pagar', 10_000, { bank: -30_000, people: 20_000 }, 0],
    ['me prestan 50.000', 0, { bank: 50_000, people: -50_000 }, 0],
    ['paso plata de efectivo a banco', 0, { cash: -5_000, bank: 5_000 }, 0],
    ['gasto 5.000 y me olvido de anotarlo', 0, { cash: -5_000 }, -5_000],
  ])('%s', (_, expense, change, difference) => {
    const after = { ...start }
    for (const key of ['cash', 'bank', 'people', 'card'] as const) after[key] += change[key] ?? 0
    const movements = expense ? [{ ...movement, cents: expense }] : []
    const closed = closeMonth('2027-01', 100_000, after, movements)
    expect(differenceOf(closed, -expense)).toBe(difference)
  })
})

it('descuenta lo que ya se pagó del mes siguiente', () => {
  const movements = [
    { ...movement, cents: 40_000, date: '2027-02-01' },
    { ...movement, cents: 9_000, date: '2027-02-10', status: 'pending' as const },
  ]
  const closed = closeMonth('2027-01', 140_000, { ...start, cash: 0, bank: 100_000 }, movements)
  expect(balanceOf(closed)).toBe(140_000)
  expect(differenceOf(closed, 0)).toBe(0)
})

it('un gasto agregado después corrige la diferencia y no el saldo del cierre', () => {
  const closed = closeMonth('2027-01', 105_000, start, [])
  expect(differenceOf(closed, 0)).toBe(-5_000)
  expect(differenceOf(closed, -5_000)).toBe(0)
  expect(balanceOf(closed)).toBe(100_000)
})

describe('el saldo inicial', () => {
  it('es el del cierre anterior', () => {
    const closings = [closing('2027-01'), closing('2026-12', { bank: 1 })]
    expect(openingOf('2027-02', closings, [movement])).toEqual({
      cents: 100_000,
      isProvisional: false,
    })
  })

  it('es provisorio si quedaron meses abiertos en el medio', () => {
    const movements = [
      movement,
      { ...movement, kind: 'income' as const, cents: 1_000, date: '2027-02-28' },
      { ...movement, cents: 7, date: '2027-03-01' },
      { ...movement, cents: 9, date: '2026-12-31' },
    ]
    expect(openingOf('2027-03', [closing('2026-12')], movements)).toEqual({
      cents: 100_900,
      isProvisional: true,
    })
  })

  it('no se conoce antes del primer cierre', () => {
    expect(openingOf('2026-12', [closing('2026-12')], [movement])).toBeUndefined()
    expect(openingOf('2026-12', [], [movement])).toBeUndefined()
  })
})
