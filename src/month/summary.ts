import type { Movement } from '../movements/movement.ts'

export type Summary = {
  income: number
  expenses: number
  /** Lo que entró menos lo que salió. */
  net: number
  /** Lo pendiente: todavía no se pagó ni se cobró. */
  toPay: number
  toCollect: number
  /** Cómo terminaría el mes si se confirma todo lo pendiente. */
  estimate: number
  /** Gastos por categoría, de mayor a menor. */
  byCategory: { categoryId: string; cents: number }[]
}

/** Totales de un mes, en centavos. Lo pendiente se suma aparte y lo omitido no cuenta. */
export function summarize(movements: Movement[]): Summary {
  let income = 0
  let expenses = 0
  let toPay = 0
  let toCollect = 0
  const categories = new Map<string, number>()

  for (const { kind, status, cents, categoryId } of movements) {
    if (status === 'skipped') continue
    if (status === 'pending') {
      if (kind === 'income') toCollect += cents
      else toPay += cents
    } else if (kind === 'income') {
      income += cents
    } else {
      expenses += cents
      categories.set(categoryId, (categories.get(categoryId) ?? 0) + cents)
    }
  }

  const byCategory = [...categories]
    .map(([categoryId, cents]) => ({ categoryId, cents }))
    .sort((a, b) => b.cents - a.cents)
  const net = income - expenses
  return { income, expenses, net, toPay, toCollect, estimate: net + toCollect - toPay, byCategory }
}
