import type { Movement } from '../movements/movement.ts'

export type Summary = {
  income: number
  expenses: number
  /** Lo que entró menos lo que salió. */
  net: number
  /** Gastos por categoría, de mayor a menor. */
  byCategory: { categoryId: string; cents: number }[]
}

/** Totales de un mes, en centavos. Suma solo lo confirmado: lo demás no se pagó ni se cobró. */
export function summarize(movements: Movement[]): Summary {
  let income = 0
  let expenses = 0
  const categories = new Map<string, number>()

  for (const { kind, status, cents, categoryId } of movements) {
    if (status !== 'confirmed') continue
    if (kind === 'income') {
      income += cents
    } else {
      expenses += cents
      categories.set(categoryId, (categories.get(categoryId) ?? 0) + cents)
    }
  }

  const byCategory = [...categories]
    .map(([categoryId, cents]) => ({ categoryId, cents }))
    .sort((a, b) => b.cents - a.cents)
  return { income, expenses, net: income - expenses, byCategory }
}
