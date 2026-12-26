import type { SavedDebt } from '../people/debts.ts'
import { type SplitValues, splitFrom } from '../people/split.ts'
import { pendingId, type SavedRecurring } from '../recurring/recurring.ts'
import { addMonths, type Month } from '../shared/dates.ts'
import { splitOf } from './purchase.ts'
import type { SavedMovement } from './store.ts'

/** Lo que quedó anotado la última vez que se dividió un fijo, antes de un mes. */
function lastOwed(source: SavedRecurring, month: Month, debts: SavedDebt[]) {
  const isPayment = ({ movementId = '', cents }: SavedDebt) =>
    cents > 0 && movementId < month && movementId === pendingId(source, movementId.slice(0, 7))
  const past = debts.filter(isPayment)
  const lastId = past
    .map(({ movementId = '' }) => movementId)
    .sort()
    .at(-1)
  return { lastId, owed: past.filter(({ movementId }) => movementId === lastId) }
}

/** Una propuesta con lo que ya se tiene a mano: supone que el total fue el de siempre. */
export function guessSplit(
  source: SavedRecurring,
  month: Month,
  debts: SavedDebt[],
): SplitValues | undefined {
  const { lastId, owed } = lastOwed(source, month, debts)
  return lastId ? splitFrom(source.cents, owed) : undefined
}

/**
 * Cómo se dividió un fijo la última vez que se pagó. Si esa vez no se dividió, no propone nada: lo
 * último que se decidió es lo que vale.
 */
export async function usualSplit(
  source: SavedRecurring,
  month: Month,
  debts: SavedDebt[],
  find: (id: string) => Promise<SavedMovement | undefined>,
): Promise<SplitValues | undefined> {
  const { lastId } = lastOwed(source, month, debts)
  if (!lastId) return undefined
  const previousId = pendingId(source, addMonths(month, -source.every))
  if (previousId !== lastId) {
    const previous = await find(previousId)
    // Si pagó otra persona, tampoco dice cómo se reparte.
    if (previous?.status === 'confirmed' && previous.method !== 'other') return undefined
  }
  const saved = await find(lastId)
  return saved ? splitOf(saved, debts).split : guessSplit(source, month, debts)
}
