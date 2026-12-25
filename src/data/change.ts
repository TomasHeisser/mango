import type { Category } from '../categories/category.ts'
import type { Closing } from '../control/closing.ts'
import type { Movement } from '../movements/movement.ts'
import type { Debt, Person } from '../people/debts.ts'

/** Qué se guarda en cada lista de una persona, sin el id. */
export type Collections = {
  movements: Movement & { createdAt?: number }
  categories: Omit<Category, 'id'>
  closings: Closing
  people: Person
  debts: Debt
}

/** Un cambio en un dato: `data` es cómo queda completo, o `null` si se borra. */
export type Change = {
  [Name in keyof Collections]: { in: Name; id: string; data: Collections[Name] | null }
}[keyof Collections]

/** Un id que respeta el orden de carga: lo que se anota el mismo día queda como se fue anotando. */
export function newId(now = Date.now()): string {
  return `${now.toString(36)}-${crypto.randomUUID().slice(0, 8)}`
}
