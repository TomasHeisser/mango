import { describe, expect, it } from 'vitest'
import type { SavedMovement } from '../movements/store.ts'
import { accountOf, cashNotedIn, type SavedClosing } from './closing.ts'
import {
  extrasFor,
  findTransfer,
  habitsFor,
  pendingFor,
  peopleFor,
  unexplainedIn,
} from './clues.ts'

const november: SavedClosing = {
  id: '2026-11',
  opening: 0,
  cash: 6_000_000,
  bank: 40_000_000,
  people: 0,
  card: 0,
  ahead: 0,
  imported: false,
}
const movement: SavedMovement = {
  id: 'a',
  kind: 'expense',
  status: 'confirmed',
  cents: 1_800_000,
  date: '2026-12-10',
  categoryId: 'super',
  note: '',
  method: 'bank',
  createdAt: 0,
  unsynced: false,
}
let nextId = 0
const some = (change: Partial<SavedMovement>) => ({ ...movement, id: `m${nextId++}`, ...change })

describe('de dónde salió la diferencia', () => {
  // Coincidía con 60.000 en efectivo y 400.000 en el banco, y después se anotaron 18.000 del banco.
  const matched = { at: 1, cash: 6_000_000, bank: 40_000_000, cashNoted: 0, since: '2026-11' }
  const control = {
    closings: [november],
    debts: [],
    movements: [movement],
    month: '2026-12',
    check: null,
    matched,
  }
  const having = (cash: number, bank: number, change = {}) => {
    const now = { ...control, ...change }
    const balances = { cash: cash * 100, bank: bank * 100, people: 0, card: 0 }
    const account = accountOf('2026-12', now.closings, now.movements, balances)
    const found = unexplainedIn(now, account)
    if (found) expect(found.cash + found.bank).toBe(account.difference)
    return found
  }
  const pesos = (found: { cash: number; bank: number } | undefined) =>
    found && [found.cash / 100, found.bank / 100]

  it.each<[string, number, number, number | undefined, [number, number]]>([
    ['una salida por banco y un pádel en efectivo', 52_000, 365_000, undefined, [-8_000, -17_000]],
    ['saco 150.000 del banco', 210_000, 232_000, 150_000, [0, 0]],
    ['pago dos pádel en efectivo y me transfieren uno', 44_000, 390_000, -8_000, [-8_000, 0]],
    ['saco 150.000 y gasto 17.000 en efectivo', 193_000, 232_000, 150_000, [-17_000, 0]],
    ['deposito 20.000 y me olvido 3.500 del banco', 40_000, 398_500, -20_000, [0, -3_500]],
  ])('%s', (_, cash, bank, toCash, rest) => {
    const found = having(cash, bank)
    const transfer = found && findTransfer(found)
    expect(transfer && transfer.toCash / 100).toBe(toCash)
    expect(pesos(transfer?.rest ?? found)).toEqual(rest)
  })

  it('lo anotado en efectivo después de coincidir ya está explicado', () => {
    const coffee = some({ method: 'cash', cents: 300_000 })
    expect(pesos(having(57_000, 382_000, { movements: [movement, coffee] }))).toEqual([0, 0])
    const both = [movement, coffee]
    expect(cashNotedIn(both, [])).toBe(-300_000)
  })

  it('sin una coincidencia desde el último cierre no se puede saber', () => {
    expect(having(1, 1, { matched: null })).toBeUndefined()
    expect(having(1, 1, { matched: { ...matched, since: '2026-10' } })).toBeUndefined()
  })
})

describe('lo que se suele anotar', () => {
  const months = ['2026-09', '2026-10', '2026-11']
  const every = (categoryId: string, cents: number, change: Partial<SavedMovement> = {}) =>
    months.map((month) => some({ categoryId, cents, date: `${month}-08`, ...change }))
  const history = [
    ...every('padel', 800_000),
    ...every('salidas', 1_700_000),
    ...every('kiosco', 300_000),
    ...every('nafta', 3_000_000),
    ...every('alquiler', 2_500_000),
    ...every('ventas', 2_500_000, { kind: 'income' }),
    some({ categoryId: 'regalos', cents: 2_500_000, date: '2026-11-08' }),
  ]
  const find = (difference: number, now: SavedMovement[] = []) =>
    habitsFor(difference, history, now, '2026-12', new Set(['alquiler']))

  it('propone lo que entra en lo que falta, sin los fijos ni lo de una sola vez', () => {
    expect(find(-1_700_000)).toEqual([
      { categoryId: 'salidas', cents: 1_700_000, count: 0 },
      { categoryId: 'padel', cents: 800_000, count: 0 },
      { categoryId: 'kiosco', cents: 300_000, count: 0 },
    ])
  })

  it('lo que este mes ya está queda después', () => {
    const now = [some({ categoryId: 'padel' }), some({ categoryId: 'padel', status: 'skipped' })]
    const ids = find(-2_000_000, now).map(({ categoryId, count }) => [categoryId, count])
    expect(ids).toEqual([
      ['salidas', 0],
      ['kiosco', 0],
      ['padel', 1],
    ])
  })

  it('si sobra plata busca ingresos', () => {
    expect(find(2_500_000).map(({ categoryId }) => categoryId)).toEqual(['ventas'])
  })
})

it('los pendientes son los vencidos o los que son justo por eso', () => {
  const now = [
    some({ id: 'vencido', status: 'pending', date: '2026-12-10', cents: 100 }),
    some({ id: 'futuro', status: 'pending', date: '2026-12-30', cents: 200 }),
    some({ id: 'justo', status: 'pending', date: '2026-12-30', cents: 500 }),
    some({ id: 'grande', status: 'pending', date: '2026-12-10', cents: 900 }),
    some({ id: 'cobro', status: 'pending', kind: 'income', cents: 500 }),
  ]
  const ids = (difference: number) => pendingFor(difference, now, '2026-12-20').map(({ id }) => id)
  expect(ids(-500)).toEqual(['justo', 'vencido'])
  expect(ids(500)).toEqual(['cobro'])
})

it('si falta plata mira a quién le debo, y si sobra quién me debe', () => {
  const nets = new Map([
    ['ana', -900],
    ['beto', -300],
    ['carla', 700],
  ])
  expect(peopleFor(-500, nets)).toEqual([
    ['beto', -300],
    ['ana', -900],
  ])
  expect(peopleFor(500, nets)).toEqual([['carla', 700]])
})

it('algo anotado dos veces es justo por lo que sobra', () => {
  const now = [some({ id: 'doble', cents: 500 }), some({ cents: 500, status: 'pending' })]
  expect(extrasFor(500, now).map(({ id }) => id)).toEqual(['doble'])
  expect(extrasFor(-500, now)).toEqual([])
})
