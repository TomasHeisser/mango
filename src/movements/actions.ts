import type { SavedClosing } from '../control/closing.ts'
import type { Before, Change, Fields } from '../data/change.ts'
import type { SavedDebt } from '../people/debts.ts'
import { repeating, splitFrom } from '../people/split.ts'
import {
  confirmationDate,
  dueDate,
  type Recurring,
  type SavedRecurring,
} from '../recurring/recurring.ts'
import { splitToText } from '../recurring/savedSplit.ts'
import { type Day, monthOf } from '../shared/dates.ts'
import type { Movement } from './movement.ts'
import {
  divideAgain,
  divisionOf,
  editShared,
  isShared,
  type Purchase,
  paidFor,
  removePurchase,
  type Shares,
  unpay,
} from './purchase.ts'
import type { SavedMovement } from './store.ts'

/*
 * Qué se guarda al hacer algo con un movimiento ya cargado. Es el único lugar que lo decide: las
 * pantallas dicen qué se quiere hacer, y el gasto, sus deudas y los cierres cambian juntos.
 *
 * Si no hay nada de otras personas cambian solo los campos necesarios, para no pisar lo que se haya
 * corregido en otro dispositivo.
 */

/** Lo que puede cambiar junto con un movimiento. */
export type Known = {
  debts: SavedDebt[]
  closings: SavedClosing[]
  /** El fijo del que salió, si todavía existe. */
  source?: SavedRecurring | undefined
}

/** Qué guardar, y lo que había para poder deshacerlo. */
export type Action = {
  changes: Change[]
  before: Before
  /** Lo que se guarda por separado, porque no puede impedir lo demás. */
  apart?: Change[]
}

const beforeOf = (movements: SavedMovement[], { debts, closings, source }: Known): Before => ({
  movements,
  debts,
  closings,
  recurring: source ? [source] : [],
})

const changing = (saved: SavedMovement, fields: Fields<Movement>, known: Known): Action => ({
  changes: [{ in: 'movements', id: saved.id, fields }],
  before: beforeOf([saved], known),
})

/** Lo que se paga de una sola vez. Con crédito se dividió al comprarlo. */
export const canDivide = ({ kind, method, planId }: SavedMovement) =>
  kind === 'expense' && method !== 'credit' && !planId

type Paid = {
  /** El total, también si se divide. */
  cents: number
  shares?: Shares | undefined
  categoryName: string
}

/** Lo que cambia en el fijo al pagarlo: el próximo mes se proponen este monto y esta división. */
function learned(source: SavedRecurring, saved: SavedMovement, { cents, shares }: Paid) {
  const fields: Fields<Recurring> = source.cents === cents ? {} : { cents }
  // Si pagó otra persona, no dice cómo se reparte cuando pago yo.
  if (canDivide(saved) && !shares?.payerId) {
    const split = shares ? splitToText(repeating(splitFrom(cents, shares.others))) : ''
    if (split !== (source.split ?? '')) fields.split = split
  }
  return fields
}

/** Confirma un pendiente, y el fijo del que salió recuerda cómo se pagó. */
export function pay(saved: SavedMovement, paid: Paid, known: Known, now: Day): Action {
  const { cents, shares, categoryName } = paid
  const { debts, closings, source } = known
  const fields = { status: 'confirmed' as const, cents, date: confirmationDate(saved.date, now) }
  const next = source ? learned(source, saved, paid) : {}
  // Si no se pudiera guardar, solo habría que ajustarlo el mes que viene.
  const apart: Change[] =
    source && Object.keys(next).length > 0 ? [{ in: 'recurring', id: source.id, fields: next }] : []
  if (!shares && !(canDivide(saved) && isShared(saved, debts))) {
    return { ...changing(saved, fields, known), apart }
  }
  const { others: _, ...rest } = saved
  const purchase = { movement: { ...rest, ...fields }, shares, categoryName }
  const changes = divideAgain(saved, purchase, debts, closings)
  return { changes, before: beforeOf([saved], known), apart }
}

/** Confirma juntas las compras del resumen de la tarjeta: se pagan de una sola vez. */
export const payCard = (card: SavedMovement[], now: Day): Action => ({
  changes: card.map(({ id, date }) => ({
    in: 'movements',
    id,
    fields: { status: 'confirmed', date: confirmationDate(date, now) },
  })),
  before: { movements: card },
})

/** Algo ya resuelto vuelve a pendientes, con el total y sin que nadie deba nada. */
export function reopen(saved: SavedMovement, known: Known): Action {
  const { source } = known
  const date = source ? dueDate(source, monthOf(saved.date)) : saved.date
  return leavePaid(saved, 'pending', date, known)
}

/** Un fijo no se borra del mes: se omite, para no volver a ofrecerlo. Ver `obstacleTo`. */
export const skip = (saved: SavedMovement, known: Known): Action =>
  leavePaid(saved, 'skipped', saved.date, known)

function leavePaid(
  saved: SavedMovement,
  status: 'pending' | 'skipped',
  date: Day,
  known: Known,
): Action {
  const { debts, closings, source } = known
  if (!isShared(saved, debts)) {
    return changing(saved, status === 'skipped' ? { status } : { status, date }, known)
  }
  const changes = unpay(saved, { status, date, usual: source ?? saved }, debts, closings)
  return { changes, before: beforeOf([saved], known) }
}

/**
 * Por qué un movimiento no puede dejar de estar pagado, si hay un motivo: `card`, es una compra con
 * crédito dividida, y lo que deben los demás es por la compra entera; `settled`, alguien ya saldó la
 * cuenta con esto incluido; `paid`, alguien pagó después, y ese pago quedaría suelto.
 */
export type Obstacle = { reason: 'card' } | { reason: 'settled' | 'paid'; personId: string }

export function obstacleTo(saved: SavedMovement, debts: SavedDebt[]): Obstacle | undefined {
  if (saved.method === 'credit' && isShared(saved, debts)) return { reason: 'card' }
  const paid = paidFor(saved, debts)
  // Primero lo que no tiene arreglo.
  const first = paid.find(({ isSettled }) => isSettled) ?? paid[0]
  return first && { reason: first.isSettled ? 'settled' : 'paid', personId: first.personId }
}

/** Guarda lo que se corrigió. Según cómo esté dividido, cambia también lo que deben los demás. */
export function edit(saved: SavedMovement, purchase: Purchase, known: Known): Action {
  const { movement, categoryName, shares } = purchase
  const { debts, closings } = known
  const before = beforeOf([saved], known)
  const division = divisionOf(saved, debts)
  if (division === 'fixed') {
    return { changes: editShared(saved, movement, categoryName, debts, closings), before }
  }
  if (division === 'mine') {
    // Pagó otra persona: el monto que se corrige es mi parte.
    const payerId = debts.find(({ movementId }) => movementId === saved.id)?.personId
    const mine = { ...purchase, shares: { mine: movement.cents, others: [], payerId } }
    return { changes: divideAgain(saved, mine, debts, closings), before }
  }
  if (shares || isShared(saved, debts)) {
    return { changes: divideAgain(saved, purchase, debts, closings), before }
  }
  // Lo que se vació se borra.
  const { usd, tagIds } = movement
  return changing(saved, { ...movement, usd, tagIds }, known)
}

/**
 * Borra un movimiento con todo lo que se anotó con él.
 *
 * @param installments todas las cuotas de la compra, o solo el movimiento si no tiene.
 */
export function remove(
  saved: SavedMovement,
  installments: SavedMovement[],
  known: Known,
): Action & { isPartial: boolean } {
  const changes = removePurchase(saved, installments, known.debts, known.closings)
  const removed = changes.filter((change) => change.in === 'movements').length
  return {
    changes,
    before: beforeOf(installments, known),
    isPartial: installments.length > removed,
  }
}
