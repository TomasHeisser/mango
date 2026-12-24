import { type Kind, MAX_CENTS, type Method } from '../movements/movement.ts'
import { isDay, type Month, monthsBetween } from '../shared/dates.ts'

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
}
export type SavedRecurring = Recurring & { id: string }

/** El mismo límite está en firestore.rules. */
export const MAX_NAME = 40

export function isDue({ paused, start, end, every }: Recurring, month: Month): boolean {
  const passed = monthsBetween(start, month)
  return !paused && passed >= 0 && passed % every === 0 && (end === null || month <= end)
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
