import { type Change, newId } from '../data/change.ts'
import type { Method } from '../movements/movement.ts'
import type { Day } from '../shared/dates.ts'
import type { SavedPlan } from './plans.ts'

export type Payment = {
  date: Day
  method: Method
  /** Los pesos que salieron. Con dólares ahorrados, ninguno. */
  cents: number
  /** Los dólares entregados, si el plan es en dólares. */
  usd: number
  /** Eran dólares que ya tenía: esos pesos ya se contaron como gasto al comprarlos. */
  isFromSavings: boolean
}

/** Lo que se guarda al pagar una parte de un plan. */
export function payPlan(plan: SavedPlan, payment: Payment): Change[] {
  const { date, method, cents, usd, isFromSavings } = payment
  const shared = { date, note: plan.name, planId: plan.id }
  if (isFromSavings) return [{ in: 'dollars', id: newId(), data: { ...shared, usd: -usd } }]
  return [
    {
      in: 'movements',
      id: newId(),
      data: {
        ...shared,
        kind: 'expense',
        status: 'confirmed',
        cents,
        categoryId: plan.categoryId,
        method,
        ...(plan.currency === 'USD' && { usd }),
      },
    },
  ]
}
