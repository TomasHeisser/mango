import type { Category } from '../categories/category.ts'
import type { Day, Month } from '../shared/dates.ts'
import { parseMoney } from '../shared/money.ts'
import { findProblems, type Method, type Movement, type Problems } from './movement.ts'

/** Una fila de la tabla, con los datos como se escribieron. */
export type Row = {
  id: string
  date: Day
  amount: string
  categoryId: string
  note: string
  method: Method
}

/** El id será el del movimiento, así guardar dos veces la misma fila no lo duplica. */
export function newRow(date: Day): Row {
  return { id: crypto.randomUUID(), date, amount: '', categoryId: '', note: '', method: 'bank' }
}

export function isBlank({ amount, categoryId, note }: Row): boolean {
  return !amount.trim() && !categoryId && !note.trim()
}

/** Separa las filas completas de las que hay que corregir. Las vacías se ignoran. */
export function readRows(
  rows: Row[],
  categories: Category[],
  isLocked?: (month: Month) => boolean,
) {
  const ready = new Map<string, Movement>()
  const problems = new Map<string, Problems>()
  const kinds = new Map(categories.map(({ id, kind }) => [id, kind]))

  for (const row of rows) {
    if (isBlank(row)) continue
    const { id, amount, note, ...shared } = row
    const cents = parseMoney(amount)
    // Si es un gasto o un ingreso lo dice la categoría, así no hace falta otra columna.
    const kind = kinds.get(row.categoryId) ?? 'expense'
    const movement = { ...shared, kind, status: 'confirmed' as const, note: note.trim() }
    const found = findProblems({ ...movement, cents }, undefined, isLocked)
    if (cents !== null && Object.keys(found).length === 0) ready.set(id, { ...movement, cents })
    else problems.set(id, found)
  }
  return { ready, problems }
}
