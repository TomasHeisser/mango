import type { Category } from '../categories/category.ts'
import type { Check, Closing, Matched } from '../control/closing.ts'
import type { Movement } from '../movements/movement.ts'
import type { Debt, Person } from '../people/debts.ts'
import type { DollarEntry, Plan } from '../plans/plans.ts'
import type { Recurring } from '../recurring/recurring.ts'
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
  recurring: Recurring
}

/** Algunos campos de un dato. Los que no tienen valor se borran. */
export type Fields<Data> = { [Field in keyof Data]?: Data[Field] | undefined }

/**
 * Un cambio en un dato. Con `data` es cómo queda completo, o `null` si se borra. Con `fields` cambian
 * solo esos campos: lo que se haya corregido en otro dispositivo no se pisa.
 */
export type Change = {
  [Name in keyof Collections]:
    | { in: Name; id: string; data: Collections[Name] | null; fields?: undefined }
    | { in: Name; id: string; fields: Fields<Collections[Name]>; data?: undefined }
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

/** Lo que había antes de unos cambios, en cada lista que se toca. Si todo lo de una es nuevo, vacía. */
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
    .map(({ in: name, id, fields }) => {
      const list = before[name]
      const old = list?.find((one) => one.id === id)
      // Sin saber qué había, deshacer borraría algo que ya estaba.
      if (!list || (fields && !old)) throw new Error(`Falta lo que había en ${name}`)
      if (!old) return { in: name, id, data: null } as Change
      if (!fields) return saving(name, old)
      const kept = Object.keys(fields).map((field) => [field, old[field as keyof typeof old]])
      return { in: name, id, fields: Object.fromEntries(kept) } as Change
    })
}
