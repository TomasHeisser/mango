import { adjustClosings, type SavedClosing } from '../control/closing.ts'
import { type Change, newId, saving } from '../data/change.ts'
import type { Debt, SavedDebt } from '../people/debts.ts'
import { addMonths, type Month } from '../shared/dates.ts'
import type { Movement } from './movement.ts'
import type { SavedMovement } from './store.ts'

/** Cómo se repartió un gasto. */
export type Shares = {
  mine: number
  others: { personId: string; cents: number }[]
  /** Quién pagó. Sin esto, yo. */
  payerId?: string | undefined
}

export type Purchase = {
  /** Lo que se anotó, con el total como monto y el día en que se hizo. */
  movement: Movement
  shares?: Shares | undefined
  /** Su categoría. Es lo que lee la otra persona en su lista si no hay una descripción. */
  categoryName: string
  /** Solo con crédito: en cuántas cuotas y cuándo se paga la primera. */
  credit?: { installments: number; firstMonth: Month } | undefined
}

const sum = (amounts: number[]) => amounts.reduce((total, cents) => total + cents, 0)

/** Una cuota. Los centavos que sobran van en la primera. */
const partOf = (total: number, count: number, index: number) =>
  Math.floor(total / count) + (index === 0 ? total % count : 0)

/**
 * Todo lo que se guarda al anotar una compra. Solo mi parte es un gasto, y lo de los demás va a sus
 * listas el día de la compra. Con crédito hay un pendiente por cuota, en el mes en que se paga.
 */
export function purchaseChanges(
  { movement, shares, credit, categoryName }: Purchase,
  closings: SavedClosing[],
): Change[] {
  const id = newId()
  const { date, note } = movement
  const mine = shares ? shares.mine : movement.cents
  const isPaidByOther = shares?.payerId !== undefined
  const others = shares && !isPaidByOther ? sum(shares.others.map(({ cents }) => cents)) : 0

  const count = credit?.installments ?? 1
  const movements = Array.from({ length: count }, (_, index): Change => {
    const part = partOf(others, count, index)
    const data: Movement = {
      ...movement,
      cents: partOf(mine, count, index),
      ...(isPaidByOther && { method: 'other' }),
      ...(part > 0 && { others: part }),
      ...(credit && {
        method: 'credit',
        status: 'pending',
        date: `${addMonths(credit.firstMonth, index)}-01`,
        purchasedOn: date,
      }),
      ...(count > 1 && { installment: index + 1, installments: count, purchaseId: id }),
    }
    return { in: 'movements', id: index === 0 ? id : newId(), data }
  })

  const owed = isPaidByOther
    ? // A los demás les debe quien pagó: conmigo no tienen nada.
      [{ personId: shares.payerId as string, cents: -mine }]
    : (shares?.others ?? [])
  const debts = owed.map(
    (one): Debt => ({
      ...one,
      date,
      note: note || categoryName,
      movementId: id,
    }),
  )
  // Con crédito la plata sigue en el banco: esas deudas no cambian con cuánto cerró un mes.
  const adjusted = credit ? [] : adjustClosings(closings, debts)
  return [
    ...movements,
    ...debts.map((data): Change => ({ in: 'debts', id: newId(), data })),
    ...adjusted.map((closing) => saving('closings', closing)),
  ]
}

const purchaseIdOf = ({ id, purchaseId }: SavedMovement) => purchaseId ?? id

const debtsOf = (saved: SavedMovement, debts: SavedDebt[]) =>
  debts.filter(({ movementId }) => movementId === purchaseIdOf(saved))

export const isShared = (saved: SavedMovement, debts: SavedDebt[]) =>
  saved.others !== undefined || debtsOf(saved, debts).length > 0

/**
 * Corregir algo dividido: las anotaciones de los demás siguen con la misma fecha y descripción. Las
 * etiquetas quedan como en `next`: si no trae ninguna, es que se quitaron.
 */
export function editShared(
  saved: SavedMovement,
  next: Partial<Movement>,
  categoryName: string,
  debts: SavedDebt[],
  closings: SavedClosing[],
): Change[] {
  const { tagIds: _, ...rest } = saved
  const movement = { ...rest, ...next }
  const isCredit = saved.method === 'credit'
  const before = debtsOf(saved, debts)
  const after = before.map((debt) => ({
    ...debt,
    note: movement.note || categoryName,
    // Con crédito, la fecha del movimiento es la del pago y la deuda es del día de la compra.
    date: isCredit ? debt.date : movement.date,
  }))
  const moved = isCredit ? [] : [...before.map(negated), ...after]
  return [
    saving('movements', movement),
    ...after.map((debt) => saving('debts', debt)),
    ...adjustClosings(closings, moved).map((closing) => saving('closings', closing)),
  ]
}

const negated = (debt: SavedDebt) => ({ ...debt, cents: -debt.cents })

/**
 * Borrar un gasto con lo que se anotó junto con él. De una compra en cuotas se borran esta y las que
 * faltan pagar; si alguna ya se pagó, lo que deben los demás queda como está.
 *
 * @param installments todas las cuotas de la compra, o solo el movimiento si no tiene.
 */
export function removePurchase(
  saved: SavedMovement,
  installments: SavedMovement[],
  debts: SavedDebt[],
  closings: SavedClosing[],
): Change[] {
  const removed = installments.filter(({ id, status }) => id === saved.id || status === 'pending')
  // Lo que ya se saldó es historia: borrarlo dejaría una lista cerrada que no suma cero.
  const open =
    // Sin conexión pueden faltar cuotas por leer: ante la duda, no se toca lo que deben los demás.
    removed.length < (saved.installments ?? 1)
      ? []
      : debtsOf(saved, debts).filter(({ closedOn }) => !closedOn)
  const adjusted = saved.method === 'credit' ? [] : adjustClosings(closings, open.map(negated))
  return [
    ...removed.map(({ id }): Change => ({ in: 'movements', id, data: null })),
    ...open.map(({ id }): Change => ({ in: 'debts', id, data: null })),
    ...adjusted.map((closing) => saving('closings', closing)),
  ]
}
