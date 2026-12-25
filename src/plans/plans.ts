import type { Movement } from '../movements/movement.ts'
import type { Day } from '../shared/dates.ts'
import type { Currency } from '../shared/money.ts'

/** Una deuda larga que se devuelve de a poco. Lo pagado no se guarda: sale siempre de los pagos. */
export type Plan = {
  name: string
  /** En centavos de su moneda. */
  total: number
  currency: Currency
  /** La de sus pagos. No es la de lo que se compró: eso se registra aparte. */
  categoryId: string
}
export type SavedPlan = Plan & { id: string }

/**
 * Un cambio en los dólares ahorrados que no mueve pesos: los que ya había al empezar, una corrección
 * o los que se entregaron para pagar un plan. Las compras y las ventas son movimientos.
 */
export type DollarEntry = {
  date: Day
  /** En centavos de dólar, con su signo. */
  usd: number
  note: string
  planId?: string
}
export type SavedDollarEntry = DollarEntry & { id: string }

/** El mismo límite está en firestore.rules. */
export const MAX_PLAN_NAME = 40

const sum = (amounts: number[]) => amounts.reduce((total, amount) => total + amount, 0)

/** Cuánto se pagó de un plan, en su moneda. */
export function paidOf(plan: SavedPlan, movements: Movement[], entries: DollarEntry[]): number {
  const payments = movements.filter(
    ({ planId, status, kind }) =>
      planId === plan.id && status === 'confirmed' && kind === 'expense',
  )
  if (plan.currency === 'ARS') return sum(payments.map(({ cents }) => cents))
  const given = entries.filter(({ planId }) => planId === plan.id)
  return sum([...payments.map(({ usd = 0 }) => usd), ...given.map(({ usd }) => -usd)])
}

/**
 * Los dólares ahorrados: lo comprado menos lo vendido y los ajustes. Lo que se compró para pagar un
 * plan se entregó en el momento, así que nunca llegó a ser ahorro.
 */
export function savedDollars(movements: Movement[], entries: DollarEntry[]): number {
  const traded = movements
    .filter(({ planId, status }) => !planId && status === 'confirmed')
    .map(({ kind, usd = 0 }) => (kind === 'expense' ? usd : -usd))
  return sum([...traded, ...entries.map(({ usd }) => usd)])
}
