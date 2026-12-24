import type { Kind } from '../movements/movement.ts'

export type Category = {
  id: string
  name: string
  kind: Kind
  order: number
  /** Ya no se ofrece al cargar, pero los movimientos anteriores la conservan. */
  archived: boolean
}

/**
 * Categorías con las que empieza cada persona. El id es fijo para que, si dos dispositivos las
 * crean a la vez, escriban lo mismo en lugar de duplicarlas.
 */
export const starterCategories: Category[] = (
  [
    ['expense', 'super', 'Supermercado'],
    ['expense', 'kiosco', 'Kiosco'],
    ['expense', 'salidas', 'Salidas'],
    ['expense', 'transporte', 'Transporte'],
    ['expense', 'casa', 'Casa'],
    ['expense', 'servicios', 'Servicios'],
    ['expense', 'salud', 'Salud'],
    ['expense', 'deporte', 'Deporte'],
    ['expense', 'ropa', 'Ropa'],
    ['expense', 'regalos', 'Regalos'],
    ['expense', 'otros-gastos', 'Otros gastos'],
    ['income', 'sueldo', 'Sueldo'],
    ['income', 'ventas', 'Ventas'],
    ['income', 'otros-ingresos', 'Otros ingresos'],
  ] as const
).map(([kind, id, name], order) => ({ id, name, kind, order, archived: false }))

/** Pone primero las más usadas. Las que empatan conservan el orden definido por la persona. */
export function mostUsedFirst(categories: Category[], uses: Map<string, number>): Category[] {
  const usesOf = ({ id }: Category) => uses.get(id) ?? 0
  return [...categories]
    .sort((a, b) => usesOf(b) - usesOf(a) || a.order - b.order)
    .map((category, order) => ({ ...category, order }))
}

/**
 * Las que se pueden elegir para un gasto o un ingreso, en el orden definido por la persona.
 * Al corregir un movimiento, su categoría sigue disponible aunque esté archivada.
 */
export function selectable(categories: Category[], kind: Kind, currentId?: string): Category[] {
  return categories
    .filter(({ id, kind: ofKind, archived }) => ofKind === kind && (!archived || id === currentId))
    .sort((a, b) => a.order - b.order)
}
