import { describe, expect, it } from 'vitest'
import type { Movement } from '../movements/movement.ts'
import {
  accountOf,
  adjustClosings,
  type Balances,
  balanceOf,
  type Closing,
  cashNotedIn,
  closeMonth,
  currentMonth,
  differenceOf,
  openDay,
  openingOf,
  type SavedClosing,
  startingPoint,
  usualDebtDay,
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

it('el efectivo anotado incluye lo que pagué por otros y los pagos en mano', () => {
  const inCash = { ...movement, method: 'cash' as const }
  const debt = { personId: 'ana', date: '2027-01-05', note: '' }
  const movements = [
    { ...inCash, id: 'cena', cents: 1_000 },
    { ...inCash, id: 'venta', cents: 400, kind: 'income' as const },
    { ...inCash, id: 'futuro', cents: 9_000, status: 'pending' as const },
    { ...movement, id: 'super', cents: 7_000 },
  ]
  const debts = [
    { ...debt, cents: 2_000, movementId: 'cena' },
    { ...debt, cents: 5_000, movementId: 'super' },
    { ...debt, cents: -300, method: 'cash' as const },
    { ...debt, cents: -800, method: 'bank' as const },
    { ...debt, cents: -50 },
  ]
  // Salieron 3.000 por la cena y entraron 400 de la venta y 300 que me devolvieron.
  expect(cashNotedIn(movements, debts)).toBe(-2_300)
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

it('lo nuevo va al primer día abierto si el mes ya se cerró', () => {
  expect(openDay('2026-12-31', [])).toBe('2026-12-31')
  expect(openDay('2026-12-31', [closing('2026-11')])).toBe('2026-12-31')
  expect(openDay('2026-12-31', [closing('2026-12')])).toBe('2027-01-01')
})

describe('una deuda olvidada en un mes cerrado', () => {
  const closings = [
    closing('2026-10', { imported: true }),
    closing('2026-11', { opening: 100_000 }),
    closing('2026-12', { opening: 100_000 }),
  ]
  const debt = { cents: 20_000, date: '2026-11-15' }

  it('se suma a ese cierre y a los siguientes, sin cambiar las diferencias posteriores', () => {
    const [november, december, ...rest] = adjustClosings(closings, [debt])
    expect(rest).toEqual([])
    expect(november).toMatchObject({ id: '2026-11', opening: 100_000, people: 20_000 })
    expect(december).toMatchObject({ id: '2026-12', opening: 120_000, people: 20_000 })
    // El gasto olvidado era de 30.000, y 10.000 eran míos.
    const before = closing('2026-11', { opening: 100_000, bank: 50_000 })
    expect(differenceOf(before, 0)).toBe(-30_000)
    expect(differenceOf({ ...before, people: 20_000 }, -10_000)).toBe(0)
    expect(differenceOf(december as Closing, 0)).toBe(0)
  })

  it('quitarla deja todo como estaba', () => {
    const adjusted = [closings[0] as SavedClosing, ...adjustClosings(closings, [debt])]
    expect(adjustClosings(adjusted, [{ ...debt, cents: -20_000 }])).toEqual(closings.slice(1))
  })

  it('en uno de la planilla ya estaba contada, salvo que salga de un gasto dividido', () => {
    const old = { ...debt, date: '2026-10-03' }
    expect(adjustClosings(closings, [old]).map(({ id }) => id)).toEqual(['2026-11', '2026-12'])
    expect(adjustClosings(closings, [old])[0]).toMatchObject({ opening: 100_000, people: 20_000 })
    const [october] = adjustClosings(closings, [{ ...old, movementId: 'pizza' }])
    expect(october).toMatchObject({ id: '2026-10', people: 20_000, imported: false })
  })

  it('en un mes abierto no cambia ningún cierre', () => {
    expect(adjustClosings(closings, [{ ...debt, date: '2027-01-02' }])).toEqual([])
  })
})

describe('la cuenta del mes abierto', () => {
  const movements = [movement, { ...movement, cents: 40_000, date: '2027-02-01' }]

  it('compara lo que hay con lo que debería haber, sin lo del mes siguiente', () => {
    const balances = { ...start, bank: 30_000, people: 5_000 }
    const account = accountOf('2027-01', [closing('2026-12')], movements, balances)
    // Empezó con 100.000 y gastó 100. Hay 55.000, y otros 40.000 ya se fueron en febrero.
    expect(account).toMatchObject({ expected: 99_900, real: 95_000, difference: -4_900 })
    expect(account.closing).toMatchObject({ opening: 100_000, ahead: -40_000, people: 5_000 })
  })

  it('la primera vez toma lo que hay como punto de partida', () => {
    const { closing: first, difference } = accountOf('2027-01', [], movements, start)
    expect(difference).toBe(0)
    expect(balanceOf(first)).toBe(140_000)
    expect(first.opening).toBe(140_100)
  })
})

it('el mes abierto es el que sigue al último cierre, o el primero con movimientos', () => {
  expect(currentMonth([closing('2026-11')], [], '2027-01-03')).toBe('2026-12')
  expect(currentMonth([], [{ ...movement, date: '2026-12-30' }], '2027-01-03')).toBe('2026-12')
  expect(currentMonth([], [], '2027-01-03')).toBe('2027-01')
})

describe('lo que ya se debía al empezar a usar Mango', () => {
  const start = { ...startingPoint(100, 900), id: '2027-02' }
  const debt = { cents: -250, date: '2027-02-28' }
  const next = { ...closing('2027-03', { opening: 1_000 }), cash: 100, bank: 900 }

  it('es parte del punto de partida, así que no aparece como diferencia', () => {
    expect(differenceOf(start, 0)).toBe(0)
    const [changed] = adjustClosings([start], [debt])
    expect(balanceOf(changed as SavedClosing)).toBe(750)
    expect(differenceOf(changed as SavedClosing, 0)).toBe(0)
  })

  it('tampoco si ya se cerró otro mes, y quitarlo deja todo como estaba', () => {
    const adjusted = adjustClosings([start, next], [debt, { ...debt, date: '2026-05-01' }])
    expect(adjusted.map(({ opening, people }) => [opening, people])).toEqual([
      [500, -500],
      [500, -500],
    ])
    const back = [250, 250].map((cents) => ({ ...debt, cents }))
    expect(adjustClosings(adjusted, back)).toEqual([start, next])
  })

  it('un gasto dividido de ese mes no cambia con cuánto se empezó', () => {
    const [changed] = adjustClosings([start], [{ ...debt, movementId: 'pizza' }])
    expect(changed).toMatchObject({ opening: 1_000, people: -250 })
  })

  it('una anotada cuando todavía no se tomaba así se quita igual que como se anotó', () => {
    const old = { ...start, people: -250 }
    expect(adjustClosings([old], [{ ...debt, cents: 250 }])).toEqual([start])
  })

  it('propone el último día de ese mes, o hoy si ya hay otros cierres', () => {
    const now = '2027-03-14'
    expect(usualDebtDay(now, [start])).toBe('2027-02-28')
    expect(usualDebtDay(now, [start, { ...start, id: '2027-01' }])).toBe(now)
    expect(usualDebtDay(now, [{ ...start, imported: true }])).toBe(now)
  })
})
