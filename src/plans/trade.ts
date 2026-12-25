import { type Category, starterCategories } from '../categories/category.ts'
import { type Change, newId } from '../data/change.ts'
import type { Kind, Method } from '../movements/movement.ts'
import type { Day } from '../shared/dates.ts'

const bought = starterCategories.find(({ id }) => id === 'dolares') as Category

/** Dónde se registran las compras y las ventas. La de ventas se crea la primera vez que hace falta. */
export const dollarCategories: Record<Kind, Category> = {
  expense: bought,
  income: {
    id: 'venta-dolares',
    name: 'Venta de dólares',
    kind: 'income',
    group: 'ingresos',
    order: 902,
    archived: false,
  },
}

export const isDollarCategory = (id: string) =>
  Object.values(dollarCategories).some((category) => category.id === id)

export type Trade = { kind: Kind; cents: number; usd: number; date: Day; method: Method }

/** Comprar dólares es un gasto y venderlos un ingreso, los dos con su cantidad. */
export function tradeDollars(trade: Trade, categories: Category[]): Change[] {
  const { id: categoryId, ...category } = dollarCategories[trade.kind]
  const isMissing = !categories.some(({ id }) => id === categoryId)
  return [
    ...(isMissing ? [{ in: 'categories' as const, id: categoryId, data: category }] : []),
    {
      in: 'movements',
      id: newId(),
      data: { ...trade, status: 'confirmed', categoryId, note: '' },
    },
  ]
}
