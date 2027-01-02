import { describe, expect, it } from 'vitest'
import { type Change, undoing } from '../data/change.ts'
import type { SavedDebt } from '../people/debts.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { type Action, obstacleTo, pay, remove, reopen, skip } from './actions.ts'
import type { Shares } from './purchase.ts'
import type { SavedMovement } from './store.ts'

const source: SavedRecurring = {
  id: 'internet',
  name: 'Internet',
  kind: 'expense',
  categoryId: 'internet',
  cents: 30_000,
  method: 'bank',
  every: 1,
  start: '2026-10',
  end: null,
  day: 15,
  order: 0,
  paused: false,
}
const pending: SavedMovement = {
  id: '2026-12-internet',
  kind: 'expense',
  status: 'pending',
  cents: 30_000,
  date: '2026-12-15',
  categoryId: 'internet',
  note: 'Internet',
  method: 'bank',
  recurringId: 'internet',
  createdAt: 5,
  unsynced: false,
}
const shares = { mine: 20_000, others: [{ personId: 'ana', cents: 20_000 }] }
const now = '2026-12-20'
const undone = ({ changes, before, apart = [] }: Action) => [
  ...undoing(changes, before),
  ...undoing(apart, before),
]
const dataIn = (changes: Change[], name: string) =>
  changes.filter((one) => one.in === name).map(({ data }) => data)

it('pagar dividido con otro monto y deshacerlo deja el gasto, las deudas y el fijo como estaban', () => {
  const known = { debts: [], closings: [], source }
  const action = pay(pending, { cents: 40_000, shares, categoryName: 'Internet' }, known, now)
  const { id, unsynced: _, ...data } = pending
  expect(action.changes).toHaveLength(2)
  expect(undone(action)).toEqual([
    { in: 'movements', id, data },
    { in: 'debts', id: action.changes[1]?.id, data: null },
    { in: 'recurring', id: 'internet', fields: { cents: 30_000 } },
  ])
})

it('el fijo recuerda cómo se dividió, salvo que haya pagado otra persona', () => {
  const learned = (split: string | undefined, paid: Shares | undefined) => {
    const known = {
      debts: [],
      closings: [],
      source: { ...source, cents: 3_000_000, ...(split && { split }) },
    }
    const action = pay(pending, { cents: 3_000_000, shares: paid, categoryName: '' }, known, now)
    return action.apart?.map(({ fields }) => fields)
  }
  const half = { mine: 1_000_000, others: [{ personId: 'ana', cents: 2_000_000 }] }
  expect(learned(undefined, half)).toEqual([{ split: 'ana=2' }])
  expect(learned('ana=2', half)).toEqual([])
  expect(
    learned('ana=2', { mine: 2_340_000, others: [{ personId: 'ana', cents: 660_000 }] }),
  ).toEqual([{ split: 'ana=$660000' }])
  // Esta vez no se dividió: el próximo mes tampoco lo propone.
  expect(learned('ana=2', undefined)).toEqual([{ split: '' }])
  expect(learned(undefined, undefined)).toEqual([])
  expect(learned('ana=2', { ...half, payerId: 'ana' })).toEqual([])
})

describe('algo ya pagado', () => {
  const debt: SavedDebt = {
    id: 'm2',
    personId: 'ana',
    cents: 20_000,
    date: now,
    note: 'Internet',
    movementId: pending.id,
  }
  const paid = {
    ...pending,
    status: 'confirmed' as const,
    cents: 20_000,
    others: 20_000,
    date: now,
  }
  const known = { debts: [debt], closings: [], source }

  it('sin nada de otros, omitirlo o reabrirlo cambia solo lo necesario', () => {
    const { others: _, ...mine } = paid
    const alone = { ...known, debts: [] }
    expect(skip(mine, alone).changes).toEqual([
      { in: 'movements', id: paid.id, fields: { status: 'skipped' } },
    ])
    expect(reopen(mine, alone).changes).toEqual([
      { in: 'movements', id: paid.id, fields: { status: 'pending', date: '2026-12-15' } },
    ])
  })

  it.each([
    ['omitirlo', skip],
    ['reabrirlo', reopen],
  ])('%s borra lo que deben los demás y vuelve al total', (_, act) => {
    const { changes } = act(paid, known)
    expect(dataIn(changes, 'movements')).toMatchObject([{ cents: 40_000 }])
    expect(dataIn(changes, 'debts')).toEqual([null])
  })

  it('no puede dejar de estarlo si alguien ya pagó, o si es una compra con crédito', () => {
    const payment = { ...debt, id: 'm3', cents: -5_000, note: 'Pago', movementId: undefined }
    const { movementId: _, ...loose } = payment
    const personId = 'ana'
    expect(obstacleTo(paid, [debt])).toBeUndefined()
    expect(obstacleTo(paid, [debt, loose])).toEqual({ reason: 'paid', personId })
    const settled = { ...debt, closedOn: now }
    expect(obstacleTo(paid, [settled])).toEqual({ reason: 'settled', personId })
    expect(obstacleTo({ ...paid, method: 'credit' }, [debt])).toEqual({ reason: 'card' })
  })

  it('al borrar dice si quedó alguna cuota ya pagada', () => {
    const first = { ...paid, purchaseId: 'x', installment: 1, installments: 2 }
    const second = { ...first, id: 'segunda', status: 'pending' as const }
    expect(remove(second, [first, second], known).isPartial).toBe(true)
    expect(remove(paid, [paid], known).isPartial).toBe(false)
  })
})
