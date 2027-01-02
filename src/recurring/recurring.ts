import { type Kind, MAX_CENTS, type Method, type Movement } from '../movements/movement.ts'
import { type Day, dayIn, isDay, type Month, monthOf, monthsBetween } from '../shared/dates.ts'

/** Cada cuántos meses se repite. */
export const frequencies = [
  [1, 'Mensual'],
  [2, 'Bimestral'],
  [3, 'Trimestral'],
  [6, 'Semestral'],
  [12, 'Anual'],
] as const
export type Frequency = (typeof frequencies)[number][0]

/** Un gasto o ingreso que se repite. Al abrir un mes se copia como pendiente. */
export type Recurring = {
  name: string
  kind: Kind
  categoryId: string
  /** El último monto confirmado, o el inicial si todavía no se confirmó ninguno. */
  cents: number
  method: Method
  every: Frequency
  /** El primer mes que corresponde. Los siguientes se cuentan desde acá. */
  start: Month
  end: Month | null
  /** Día de vencimiento, del 1 al 31. */
  day: number | null
  order: number
  paused: boolean
  /**
   * Con quién se divide, para proponerlo al pagarlo. Ver `savedSplit.ts`. Sin esto, todavía no se
   * eligió: vale cómo se dividió la última vez.
   */
  split?: string
}
export type SavedRecurring = Recurring & { id: string }

/** El mismo límite está en firestore.rules. */
export const MAX_NAME = 40

export function isDue({ paused, start, end, every }: Recurring, month: Month): boolean {
  const passed = monthsBetween(start, month)
  return !paused && passed >= 0 && passed % every === 0 && (end === null || month <= end)
}

/** Sin día de vencimiento, va al primero del mes. */
export function dueDate({ day }: Recurring, month: Month): Day {
  return dayIn(month, day ?? 1)
}

/**
 * El id del pendiente de un fijo en un mes. Siempre es el mismo: si dos dispositivos abren el mes
 * sin conexión, el servidor acepta el primero y no quedan duplicados.
 */
export function pendingId({ id }: SavedRecurring, month: Month): string {
  return `${month}-${id}`
}

/** Los fijos que corresponden a un mes y todavía no están en él. */
export function missingIn(
  month: Month,
  recurring: SavedRecurring[],
  movements: { id: string }[],
): SavedRecurring[] {
  const ids = new Set(movements.map(({ id }) => id))
  return recurring.filter((item) => isDue(item, month) && !ids.has(pendingId(item, month)))
}

/** La copia de un fijo para un mes. No suma hasta confirmarla. */
export function toPending(recurring: SavedRecurring, month: Month): Movement {
  const { kind, cents, categoryId, name, method, id } = recurring
  return {
    kind,
    status: 'pending',
    cents,
    date: dueDate(recurring, month),
    categoryId,
    note: name,
    method,
    recurringId: id,
  }
}

/** Al confirmar cuenta el día de hoy, salvo que sea de otro mes: lo de enero queda en enero. */
export function confirmationDate(pendingDate: Day, now: Day): Day {
  return monthOf(pendingDate) === monthOf(now) ? now : pendingDate
}

export function frequencyName(every: Frequency): string {
  return frequencies.find(([months]) => months === every)?.[1] ?? ''
}

export type RecurringProblems = Partial<
  Record<'name' | 'cents' | 'categoryId' | 'day' | 'start' | 'end', string>
>

/** Lo que falta corregir para poder guardarlo. Sin problemas devuelve un objeto vacío. */
export function findRecurringProblems(
  recurring: Omit<Recurring, 'cents'> & { cents: number | null },
): RecurringProblems {
  const { name, cents, categoryId, day, start, end } = recurring
  const isMonth = (month: Month) => isDay(`${month}-01`)
  const problems: RecurringProblems = {}

  if (!name) problems.name = 'Escribí un nombre, por ejemplo Internet'
  if (cents === null) problems.cents = 'Escribí un monto, por ejemplo 12.500'
  else if (cents <= 0) problems.cents = 'El monto tiene que ser mayor a cero'
  else if (cents > MAX_CENTS) problems.cents = 'El monto es demasiado grande'
  if (!categoryId) problems.categoryId = 'Elegí una categoría'
  if (day !== null && !(Number.isInteger(day) && day >= 1 && day <= 31)) {
    problems.day = 'Escribí un día entre 1 y 31, o dejalo vacío'
  }
  if (!isMonth(start)) problems.start = 'Elegí el primer mes'
  if (end !== null && !isMonth(end)) problems.end = 'Elegí un mes, o dejalo vacío'
  else if (end !== null && end < start) problems.end = 'No puede terminar antes de empezar'

  return problems
}
