import { adjustClosings, type SavedClosing } from '../control/closing.ts'
import { type Change, newId, saving } from '../data/change.ts'
import type { Debt } from '../people/debts.ts'
import { addMonths, type Month } from '../shared/dates.ts'
import type { Movement } from './movement.ts'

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
  { movement, shares, credit }: Purchase,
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
  const debts = owed.map((one): Debt => ({ ...one, date, note, movementId: id }))
  // Con crédito la plata sigue en el banco: esas deudas no cambian con cuánto cerró un mes.
  const adjusted = credit ? [] : adjustClosings(closings, debts)
  return [
    ...movements,
    ...debts.map((data): Change => ({ in: 'debts', id: newId(), data })),
    ...adjusted.map((closing) => saving('closings', closing)),
  ]
}
