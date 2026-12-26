import { type Category, starterCategories } from '../categories/category.ts'
import { type Change, newId } from '../data/change.ts'
import type { Method, Movement } from '../movements/movement.ts'
import type { Day } from '../shared/dates.ts'

/** Con esta descripción se lo encuentra después, si uno se acuerda de qué era. */
export const LEFTOVER_NOTE = 'Diferencia sin identificar'

/** Dónde se anota lo que falta o sobra: Otros gastos u Otros ingresos, con el nombre que tengan. */
export function leftoverCategory(difference: number, categories: Category[]): Category {
  const id = difference < 0 ? 'otros-gastos' : 'otros-ingresos'
  const isThis = (category: Category) => category.id === id
  // Están desde el principio, pero se pueden borrar si nunca se usaron.
  return categories.find(isThis) ?? (starterCategories.find(isThis) as Category)
}

/** Anota la diferencia como un movimiento más, así la cuenta queda en cero. */
export function leaveAtZero(
  difference: number,
  categories: Category[],
  method: Method,
  day: Day,
): Change[] {
  const { id, ...category } = leftoverCategory(difference, categories)
  const movement: Movement = {
    kind: category.kind,
    status: 'confirmed',
    cents: Math.abs(difference),
    date: day,
    categoryId: id,
    note: LEFTOVER_NOTE,
    method,
  }
  const isMissing = !categories.some((one) => one.id === id)
  return [
    ...(isMissing ? [{ in: 'categories' as const, id, data: category }] : []),
    { in: 'movements', id: newId(), data: movement },
  ]
}
