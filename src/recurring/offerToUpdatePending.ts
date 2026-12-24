import type { Movement } from '../movements/movement.ts'
import { findPending, updateMovement } from '../movements/store.ts'
import { formatMonth, monthOf } from '../shared/dates.ts'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { type SavedRecurring, toPending } from './recurring.ts'

/** Un cambio en un fijo vale para los próximos meses. Si ya está pendiente en alguno, pregunta. */
export async function offerToUpdatePending(userId: string, recurring: SavedRecurring) {
  const outdated: { id: string; next: Movement }[] = []
  for (const pending of await findPending(userId, recurring.id)) {
    const next = toPending(recurring, monthOf(pending.date))
    const keys = Object.keys(next) as (keyof Movement)[]
    if (keys.some((key) => next[key] !== pending[key])) outdated.push({ id: pending.id, next })
  }
  if (outdated.length === 0) return

  const months = outdated.map(({ next }) => formatMonth(monthOf(next.date)).toLowerCase())
  showNotice({
    text: `Fijo guardado. ¿Cambiar también el pendiente de ${months.join(' y ')}?`,
    action: {
      label: 'Cambiar',
      run: () => {
        for (const { id, next } of outdated) updateMovement(userId, id, next).catch(warnRejected)
      },
    },
  })
}
