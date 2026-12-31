import { describe, expect, it } from 'vitest'
import { accountOf, type SavedClosing } from '../control/closing.ts'
import type { Change } from '../data/change.ts'
import { type Debt, netOf } from '../people/debts.ts'
import type { Movement } from './movement.ts'
import {
  divideAgain,
  divisionOf,
  editShared,
  type Purchase,
  paidFor,
  purchaseChanges,
  removePurchase,
  splitOf,
  unpay,
} from './purchase.ts'

const dinner: Movement = {
  kind: 'expense',
  status: 'confirmed',
  cents: 30_000,
  date: '2027-01-10',
  categoryId: 'salidas',
  note: 'Cena',
  method: 'bank',
}
const december: SavedClosing = {
  id: '2026-12',
  opening: 0,
  cash: 0,
  bank: 100_000,
  people: 0,
  card: 0,
  ahead: 0,
  imported: false,
}
const shares = {
  mine: 10_000,
  others: [
    { personId: 'ana', cents: 10_000 },
    { personId: 'beto', cents: 10_000 },
  ],
}

const dataIn = <Data>(changes: Change[], name: Change['in']) =>
  changes.filter((change) => change.in === name).map(({ data }) => data as Data)
const read = (purchase: Omit<Purchase, 'categoryName'>, closings = [december]) => {
  const changes = purchaseChanges({ ...purchase, categoryName: 'Salidas' }, closings)
  return {
    changes,
    movements: dataIn<Movement>(changes, 'movements'),
    debts: dataIn<Debt>(changes, 'debts'),
    closings: dataIn<SavedClosing>(changes, 'closings'),
  }
}
/** La diferencia del control después de una compra, con lo que quedó en el banco. */
const differenceWith = ({ movements, debts }: ReturnType<typeof read>, bank: number) => {
  const card = movements
    .filter(({ status }) => status === 'pending')
    .reduce((sum, { others = 0 }) => sum + others, 0)
  const balances = { cash: 0, bank, people: netOf(debts), card }
  return accountOf('2027-01', [december], movements, balances).difference
}

describe('dividir', () => {
  it('si pagué yo, mi parte es el gasto y el resto lo deben los demás', () => {
    const saved = read({ movement: dinner, shares })
    expect(saved.movements).toEqual([{ ...dinner, cents: 10_000, others: 20_000 }])
    const movementId = saved.changes[0]?.id
    expect(saved.debts).toEqual([
      { personId: 'ana', cents: 10_000, date: '2027-01-10', note: 'Cena', movementId },
      { personId: 'beto', cents: 10_000, date: '2027-01-10', note: 'Cena', movementId },
    ])
    expect(differenceWith(saved, 70_000)).toBe(0)
  })

  it('sin descripción, los demás ven la categoría', () => {
    const { debts, movements } = read({ movement: { ...dinner, note: '' }, shares })
    expect(debts.map(({ note }) => note)).toEqual(['Salidas', 'Salidas'])
    expect(movements[0]?.note).toBe('')
  })

  it('si pagó otra persona, solo le debo mi parte', () => {
    const saved = read({ movement: dinner, shares: { ...shares, payerId: 'ana' } })
    expect(saved.movements).toEqual([{ ...dinner, cents: 10_000, method: 'other' }])
    expect(saved.debts).toMatchObject([{ personId: 'ana', cents: -10_000 }])
    expect(differenceWith(saved, 100_000)).toBe(0)
  })

  it('con fecha de un mes cerrado suma lo que me deben a ese cierre', () => {
    const { closings } = read({ movement: { ...dinner, date: '2026-12-20' }, shares })
    expect(closings).toMatchObject([{ people: 20_000 }])
  })
})

describe('con crédito', () => {
  it('es un pendiente en el mes de pago, que recuerda el día de la compra', () => {
    const { movements } = read({
      movement: dinner,
      credit: { installments: 1, firstMonth: '2027-02' },
    })
    expect(movements).toEqual([
      {
        ...dinner,
        method: 'credit',
        status: 'pending',
        date: '2027-02-01',
        purchasedOn: '2027-01-10',
      },
    ])
  })

  it('en cuotas hay una por mes, y suman el total exacto', () => {
    const { movements, changes } = read({
      movement: { ...dinner, cents: 10_000 },
      credit: { installments: 3, firstMonth: '2027-12' },
    })
    expect(movements.map(({ cents, date, installment }) => [cents, date, installment])).toEqual([
      [3_334, '2027-12-01', 1],
      [3_333, '2028-01-01', 2],
      [3_333, '2028-02-01', 3],
    ])
    expect(new Set(movements.map(({ purchaseId }) => purchaseId))).toEqual(
      new Set([changes[0]?.id]),
    )
  })

  it('si se divide, lo deben desde hoy pero el control da bien antes y después de pagar', () => {
    const saved = read({
      movement: dinner,
      shares,
      credit: { installments: 1, firstMonth: '2027-01' },
    })
    expect(saved.debts.map(({ date }) => date)).toEqual(['2027-01-10', '2027-01-10'])
    expect(differenceWith(saved, 100_000)).toBe(0)
    const paid = saved.movements.map((one) => ({ ...one, status: 'confirmed' as const }))
    expect(differenceWith({ ...saved, movements: paid }, 70_000)).toBe(0)
  })

  it('una compra vieja con crédito no cambia con cuánto cerró el mes', () => {
    const { closings } = read({
      movement: { ...dinner, date: '2026-12-20' },
      shares,
      credit: { installments: 1, firstMonth: '2027-01' },
    })
    expect(closings).toEqual([])
  })
})

describe('dividir de nuevo', () => {
  const mine = { ...dinner, id: 'cena', createdAt: 5, unsynced: false }
  const saved = { ...mine, cents: 10_000, others: 20_000 }
  const base = { personId: 'ana', cents: 10_000, date: dinner.date, note: 'Cena' }
  const debts = [
    { ...base, id: 'a', movementId: 'cena' },
    { ...base, id: 'b', personId: 'beto', movementId: 'cena' },
    { ...base, id: 'c', note: 'Otra cosa' },
  ]
  const again = (movement: Movement, next?: Purchase['shares'], closings = [december]) =>
    divideAgain(saved, { movement, shares: next, categoryName: 'Salidas' }, debts, closings)

  it('lee las partes como se cargaron', () => {
    expect(splitOf(saved, debts)).toEqual({
      total: 30_000,
      split: {
        personIds: ['ana', 'beto'],
        isByHand: false,
        amounts: { ana: '100', beto: '100' },
        parts: { ana: 1, beto: 1 },
        payerId: '',
      },
    })
  })

  it('corrige a quien sigue y borra a quien ya no está', () => {
    const changes = again(dinner, { mine: 5_000, others: [{ personId: 'beto', cents: 25_000 }] })
    expect(changes).toMatchObject([
      { id: 'cena', data: { cents: 5_000, others: 25_000, createdAt: 5 } },
      { id: 'b', data: { cents: 25_000 } },
      { id: 'a', data: null },
    ])
    expect(changes).toHaveLength(3)
  })

  it('sin nadie vuelve a ser todo mío', () => {
    const [movement, ...others] = again(dinner)
    expect(movement?.data).toEqual({ ...dinner, createdAt: 5 })
    expect(others.map(({ id, data }) => [id, data])).toEqual([
      ['a', null],
      ['b', null],
    ])
  })

  it('en un mes cerrado, los cierres cambian lo mismo que las deudas', () => {
    const date = '2026-12-20'
    const old = debts.map((debt) => ({ ...debt, date }))
    const change = (cents: number) =>
      dataIn(
        divideAgain(
          { ...saved, date },
          {
            movement: { ...dinner, date },
            shares: { mine: 0, others: [{ personId: 'ana', cents }, shares.others[1] as never] },
            categoryName: '',
          },
          old,
          [{ ...december, people: 20_000 }],
        ),
        'closings',
      )
    expect(change(20_000)).toMatchObject([{ people: 30_000 }])
    // Si nadie debe otra cosa, el cierre no se toca.
    expect(change(10_000)).toEqual([])
  })

  it('no se cambia si alguien saldó, si es con crédito o si las partes no coinciden', () => {
    expect(divisionOf(mine, [])).toBe('free')
    expect(divisionOf(saved, debts)).toBe('free')
    expect(divisionOf(saved, [])).toBe('fixed')
    expect(divisionOf(saved, [{ ...debts[0], closedOn: '2027-01-11' } as never])).toBe('fixed')
    expect(divisionOf({ ...saved, method: 'credit' }, debts)).toBe('fixed')
    expect(divisionOf({ ...mine, status: 'pending' }, [])).toBeUndefined()
    const owe = { ...base, id: 'd', cents: -30_000, movementId: 'cena' }
    expect(divisionOf({ ...mine, method: 'other' }, [owe])).toBe('mine')
  })
})

describe('corregir y borrar', () => {
  const saved = { ...dinner, id: 'cena', others: 20_000, createdAt: 0, unsynced: false }
  const debt = {
    id: 'd',
    personId: 'ana',
    cents: 20_000,
    date: '2027-01-10',
    note: 'Cena',
    movementId: 'cena',
  }

  it('si pasa a un mes cerrado, la deuda lo acompaña y corrige el cierre', () => {
    const changes = editShared(saved, { date: '2026-12-30' }, 'Salidas', [debt], [december])
    expect(dataIn(changes, 'debts')).toMatchObject([{ date: '2026-12-30' }])
    expect(dataIn(changes, 'closings')).toMatchObject([{ people: 20_000 }])
  })

  it('las deudas de una compra en cuotas se borran solo si no se pagó ninguna', () => {
    const first = {
      ...saved,
      method: 'credit' as const,
      status: 'pending' as const,
      installment: 1,
      installments: 2,
      purchaseId: 'cena',
    }
    const second = { ...first, id: 'segunda', installment: 2 }
    const removed = (installments: (typeof first)[]) =>
      removePurchase(second, installments, [debt], [december]).map(({ id }) => id)
    expect(removed([first, second])).toEqual(['cena', 'segunda', 'd'])
    expect(removed([second])).toEqual(['segunda'])
  })

  it('lo que ya se saldó queda en el historial', () => {
    const paid = { ...debt, closedOn: '2027-01-12' }
    expect(removePurchase(saved, [saved], [paid], [])).toEqual([
      { in: 'movements', id: 'cena', data: null },
    ])
  })
})

describe('sacar algo ya pagado', () => {
  const saved = {
    ...dinner,
    id: 'cena',
    cents: 10_000,
    others: 20_000,
    createdAt: 0,
    unsynced: false,
  }
  const debt = {
    id: 'm2',
    personId: 'ana',
    cents: 20_000,
    date: dinner.date,
    note: 'Cena',
    movementId: 'cena',
  }
  const payment = { id: 'm3', personId: 'ana', cents: -5_000, date: dinner.date, note: 'Pago' }

  it('al omitirlo no quedan deudas, y el cierre de un mes que se está corrigiendo tampoco las cuenta', () => {
    const date = '2026-12-20'
    const old = { ...saved, date }
    const changes = unpay(
      old,
      { status: 'skipped', date, usual: old },
      [{ ...debt, date }],
      [{ ...december, people: 20_000 }],
    )
    expect(dataIn(changes, 'movements')).toMatchObject([{ status: 'skipped', cents: 30_000 }])
    expect(dataIn(changes, 'debts')).toEqual([null])
    expect(dataIn(changes, 'closings')).toMatchObject([{ people: 0 }])
  })

  it('reconoce si alguien ya pagó, también con los pagos que no guardaban el medio', () => {
    const paid = (...more: Debt[]) =>
      paidFor(saved, [debt, ...(more as (Debt & { id: string })[])]).map(({ personId }) => personId)
    expect(paid(payment)).toEqual(['ana'])
    expect(paid({ ...payment, note: 'Transferencia', method: 'bank' } as Debt)).toEqual(['ana'])
    // Lo que se le debe por otra cosa no es un pago, ni lo que pagó otra persona.
    expect(paid({ ...payment, note: 'Taxi' } as Debt)).toEqual([])
    expect(paid({ ...payment, personId: 'beto' } as Debt)).toEqual([])
    expect(paidFor(saved, [{ ...debt, closedOn: '2027-01-12' }])).toEqual([
      { personId: 'ana', isSettled: true },
    ])
  })

  it('un pago anterior al gasto es de otra cosa, salvo que se haya anotado después', () => {
    const before = { ...payment, date: '2027-01-02' }
    expect(paidFor(saved, [debt, { ...before, id: 'm1' }])).toEqual([])
    expect(paidFor(saved, [debt, before])).toHaveLength(1)
  })
})
