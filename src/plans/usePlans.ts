import {
  type SavedMovement,
  watchDollarMovements,
  watchPayments,
  watchUnpaidCredit,
} from '../movements/store.ts'
import { useWatched } from '../shared/useWatched.ts'
import type { SavedDollarEntry, SavedPlan } from './plans.ts'
import { watchDollars, watchPlans } from './store.ts'

export type Plans = {
  plans: SavedPlan[]
  payments: SavedMovement[]
  /** Los que movieron dólares, incluidos los pagos de un plan. */
  trades: SavedMovement[]
  entries: SavedDollarEntry[]
}

/** Lo que falta pagar de la tarjeta, en vivo. */
export const useUnpaidCredit = (userId: string) =>
  useWatched<SavedMovement[]>(watchUnpaidCredit, userId)

/** Todo lo que hace falta para saber cuánto falta pagar y cuántos dólares hay, en vivo. */
export function usePlans(userId: string): Plans | 'error' | undefined {
  const plans = useWatched(watchPlans, userId)
  const payments = useWatched<SavedMovement[]>(watchPayments, userId)
  const trades = useWatched<SavedMovement[]>(watchDollarMovements, userId)
  const entries = useWatched(watchDollars, userId)

  if (plans === 'error' || payments === 'error' || trades === 'error' || entries === 'error') {
    return 'error'
  }
  return plans && payments && trades && entries ? { plans, payments, trades, entries } : undefined
}
