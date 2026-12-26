import type { Category } from '../categories/category.ts'
import type { Check, Closing, Matched } from '../control/closing.ts'
import type { Movement } from '../movements/movement.ts'
import type { Debt, Person } from '../people/debts.ts'
import type { DollarEntry, Plan } from '../plans/plans.ts'
import type { Tag } from '../tags/tags.ts'

/** Qué se guarda en cada lista de una persona, sin el id. */
export type Collections = {
  movements: Movement & { createdAt?: number }
  categories: Omit<Category, 'id'>
  closings: Closing
  /** Dos documentos: `last`, el último control, y `matched`, la última vez que coincidió. */
  control: Check | Matched
  people: Person
  debts: Debt
  plans: Plan
  dollars: DollarEntry
  tags: Tag
}

/** Un cambio en un dato: `data` es cómo queda completo, o `null` si se borra. */
export type Change = {
  [Name in keyof Collections]: { in: Name; id: string; data: Collections[Name] | null }
}[keyof Collections]

/** Un id que respeta el orden de carga: lo que se anota el mismo día queda como se fue anotando. */
export function newId(now = Date.now()): string {
  return `${now.toString(36)}-${crypto.randomUUID().slice(0, 8)}`
}

/** Cómo guardar algo que se leyó, sin lo que no forma parte de sus datos. */
export function saving<Name extends keyof Collections>(
  name: Name,
  saved: Collections[Name] & { id: string; unsynced?: boolean },
): Change {
  const { id, unsynced: _, ...data } = saved
  return { in: name, id, data } as unknown as Change
}

/** Lo que había antes de unos cambios. Alcanza con las listas que se tocan. */
export type Before = {
  [Name in keyof Collections]?: (Collections[Name] & { id: string; unsynced?: boolean })[]
}

/**
 * Lo contrario de unos cambios: lo que ya estaba queda como antes y lo nuevo se borra. Las
 * categorías que se crearon se conservan, porque otro movimiento puede haberlas usado.
 */
export function undoing(changes: Change[], before: Before): Change[] {
  return changes
    .filter((change) => change.in !== 'categories')
    .map(({ in: name, id }) => {
      const old = before[name]?.find((one) => one.id === id)
      return old ? saving(name, old) : ({ in: name, id, data: null } as Change)
    })
}
