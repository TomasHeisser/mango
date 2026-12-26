import { adjustClosings, type SavedClosing } from '../control/closing.ts'
import { type Change, newId, saving } from '../data/change.ts'
import type { Debt, SavedDebt } from '../people/debts.ts'
import { type SplitValues, splitEvenly } from '../people/split.ts'
import { addMonths, type Day, type Month } from '../shared/dates.ts'
import { moneyToText } from '../shared/money.ts'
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

/** Lo que se anota en cada persona. */
function owedIn(shares: Shares | undefined): Shares['others'] {
  if (!shares) return []
  // A los demás les debe quien pagó: conmigo no tienen nada.
  return shares.payerId ? [{ personId: shares.payerId, cents: -shares.mine }] : shares.others
}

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

  const debts = owedIn(shares).map(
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
 * Qué se puede cambiar de la división de algo ya cargado: `free`, todo, también dividirlo por primera
 * vez; `mine`, solo mi parte, porque pagó otra persona y el total no se guarda; `fixed`, nada, porque
 * es una compra con crédito o alguien ya saldó su parte. Sin nada de eso, no se divide.
 */
export type Division = 'free' | 'mine' | 'fixed' | undefined

export function divisionOf(saved: SavedMovement, debts: SavedDebt[]): Division {
  const owed = debtsOf(saved, debts)
  const isOpen = owed.every(({ closedOn }) => !closedOn)
  if (isOpen && saved.method === 'other' && owed.length === 1 && owed[0]?.cents === -saved.cents) {
    return 'mine'
  }
  const isComplete = isOpen && sum(owed.map(({ cents }) => cents)) === (saved.others ?? 0)
  const isPaid = saved.status === 'confirmed' && ['bank', 'cash'].includes(saved.method)
  if (isPaid && isComplete && !saved.purchaseId && !saved.planId) return 'free'
  return isShared(saved, debts) ? 'fixed' : undefined
}

/** El total de un gasto dividido y sus partes, como se completaron. */
export function splitOf(saved: SavedMovement, debts: SavedDebt[]) {
  const owed = debtsOf(saved, debts)
  const total = saved.cents + (saved.others ?? 0)
  const even = splitEvenly(total, owed.length)
  const split: SplitValues = {
    personIds: owed.map(({ personId }) => personId),
    isByHand: owed.some(({ cents }, index) => cents !== even.others[index]),
    amounts: Object.fromEntries(owed.map(({ personId, cents }) => [personId, moneyToText(cents)])),
    payerId: '',
  }
  return { total, split }
}

/**
 * Dividir algo que ya estaba cargado, o volver a dividirlo. Las anotaciones de quienes siguen se
 * corrigen, las de quienes ya no están se borran, y sin `shares` vuelve a ser todo mío.
 *
 * @param next cómo queda, con el total como monto.
 */
export function divideAgain(
  saved: SavedMovement,
  { movement: next, shares, categoryName }: Purchase,
  debts: SavedDebt[],
  closings: SavedClosing[],
): Change[] {
  const { others: _, tagIds: __, usd: ___, ...kept } = saved
  const others = shares && !shares.payerId ? sum(shares.others.map(({ cents }) => cents)) : 0
  const movement = {
    ...kept,
    ...next,
    cents: shares ? shares.mine : next.cents,
    ...(shares?.payerId && { method: 'other' as const }),
    ...(others > 0 && { others }),
  }
  const before = debtsOf(saved, debts)
  const after = owedIn(shares).map(
    ({ personId, cents }): SavedDebt => ({
      id: before.find((debt) => debt.personId === personId)?.id ?? newId(),
      personId,
      cents,
      date: movement.date,
      note: movement.note || categoryName,
      movementId: saved.id,
    }),
  )
  const removed = before.filter(({ id }) => !after.some((debt) => debt.id === id))
  return [
    saving('movements', movement),
    ...after.map((debt) => saving('debts', debt)),
    ...removed.map(({ id }): Change => ({ in: 'debts', id, data: null })),
    ...adjustClosings(closings, movedBetween(before, after)).map((one) => saving('closings', one)),
  ]
}

/**
 * Vuelve a pendiente algo que se había pagado, con el total: hasta que se pague, nadie debe nada.
 *
 * @param usual cómo es el fijo del que salió. Si pagó otra persona, es lo único que dice cuánto era.
 */
export function unpay(
  saved: SavedMovement,
  date: Day,
  usual: Pick<Movement, 'cents' | 'method'>,
  debts: SavedDebt[],
  closings: SavedClosing[],
): Change[] {
  const { others: _, ...rest } = saved
  const isPaidByOther = saved.method === 'other'
  const movement = {
    ...rest,
    status: 'pending' as const,
    date,
    cents: isPaidByOther ? usual.cents : splitOf(saved, debts).total,
    method: isPaidByOther ? usual.method : saved.method,
  }
  return divideAgain(saved, { movement, categoryName: '' }, debts, closings)
}

/** Lo que cambió entre unas anotaciones y otras. Lo que quedó igual no mueve ningún cierre. */
function movedBetween(before: SavedDebt[], after: SavedDebt[]) {
  const isIn = (debts: SavedDebt[], { id, cents, date }: SavedDebt) =>
    debts.some((one) => one.id === id && one.cents === cents && one.date === date)
  return [
    ...before.filter((debt) => !isIn(after, debt)).map(negated),
    ...after.filter((debt) => !isIn(before, debt)),
  ]
}

/**
 * Corregir algo dividido sin tocar sus partes: las anotaciones de los demás siguen con la misma fecha y descripción. Las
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
  const moved = isCredit ? [] : movedBetween(before, after)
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
