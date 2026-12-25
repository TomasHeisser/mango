import { type Day, formatMonth, isDay, type Month, monthOf } from '../shared/dates.ts'

export type Kind = 'expense' | 'income'
/** `skipped` es un fijo que se omitió ese mes: se guarda para no volver a crearlo. */
export type Status = 'confirmed' | 'pending' | 'skipped'
/**
 * Cómo se pagó. Con crédito queda pendiente hasta pagar el resumen, y `other` es algo que pagó otra
 * persona: ninguno de los dos se elige al anotar un fijo o un ingreso.
 */
export type Method = 'bank' | 'cash' | 'credit' | 'other'

export const kindOptions: [Kind, string][] = [
  ['expense', 'Gasto'],
  ['income', 'Ingreso'],
]
export const methodOptions: [Method, string][] = [
  ['bank', 'Banco'],
  ['cash', 'Efectivo'],
]
export const methodNames: Record<Method, string> = {
  bank: 'Banco',
  cash: 'Efectivo',
  credit: 'Crédito',
  other: 'Otra persona',
}

export type Movement = {
  kind: Kind
  /** Un pendiente se ve en el mes, pero no suma hasta confirmarlo. */
  status: Status
  /**
   * Siempre positivo: si entra o sale lo dice `kind`. En un gasto dividido es solo mi parte, y puede
   * ser cero si pagué algo que era todo de otros.
   */
  cents: number
  date: Day
  categoryId: string
  note: string
  method: Method
  /** El fijo del que salió, si salió de uno. */
  recurringId?: string
  /** La parte de los demás en algo dividido que pago yo. También sale de mi plata. */
  others?: number
  /** El día de una compra con crédito. `date` es cuando se paga. */
  purchasedOn?: Day
  /** Qué cuota es y de cuántas, si es en más de una. */
  installment?: number
  installments?: number
  /** El id de la primera cuota, igual en todas las de la compra. */
  purchaseId?: string
  /** El plan de pago que baja, si es uno de sus pagos. */
  planId?: string
  /** Cuántos dólares se compraron, se vendieron o se entregaron, en centavos. Siempre positivo. */
  usd?: number
  /** Sus etiquetas. Sin ninguna, el dato no está. */
  tagIds?: string[]
  /** Dónde estaba en la planilla histórica y qué se le corrigió, si se importó de ahí. */
  origin?: string
}

/** Lo que tiene de particular algo dividido o comprado con crédito, para mostrarlo junto a los datos. */
export function purchaseDetails({ method, others, installment, installments }: Movement) {
  return [
    method === 'credit' && methodNames.credit,
    installments && `Cuota ${installment} de ${installments}`,
    method === 'other' && 'Pagó otra persona',
    others && 'Dividido',
  ].filter((detail) => typeof detail === 'string')
}

/** Los mismos límites están en firestore.rules: si cambia uno, cambia el otro. */
export const MAX_CENTS = 10_000_000_000_000
export const MAX_NOTE = 200
export const MAX_ORIGIN = 200
export const MAX_INSTALLMENTS = 60

export type Problems = Partial<Record<'cents' | 'date' | 'categoryId' | 'note', string>>

/**
 * Lo que falta corregir para poder guardar. Sin problemas devuelve un objeto vacío.
 * Un fijo no cambia de mes: el suyo volvería a figurar como faltante.
 */
export function findProblems(
  movement: Omit<Movement, 'cents'> & { cents: number | null },
  recurringMonth?: Month,
  isLocked?: (month: Month) => boolean,
) {
  const { cents, date, categoryId, note, others = 0 } = movement
  const problems: Problems = {}

  if (cents === null) problems.cents = 'Escribí un monto, por ejemplo 12.500'
  else if (cents < 0 || cents + others <= 0) problems.cents = 'El monto tiene que ser mayor a cero'
  else if (!Number.isSafeInteger(cents) || cents > MAX_CENTS) {
    problems.cents = 'El monto es demasiado grande'
  }
  if (!isDay(date)) problems.date = 'Elegí una fecha'
  else if (recurringMonth && monthOf(date) !== recurringMonth) {
    problems.date = `Es un fijo: elegí un día de ${formatMonth(recurringMonth).toLowerCase()}`
  } else if (isLocked?.(monthOf(date))) {
    problems.date = `${formatMonth(monthOf(date))} está cerrado. En Mes lo podés corregir`
  }
  if (!categoryId) problems.categoryId = 'Elegí una categoría'
  if (note.length > MAX_NOTE) problems.note = `Usá hasta ${MAX_NOTE} letras`

  return problems
}
