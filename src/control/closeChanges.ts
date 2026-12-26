import { type Change, newId, saving } from '../data/change.ts'
import { MAX_NOTE } from '../movements/movement.ts'
import type { SavedMovement } from '../movements/store.ts'
import { addMonths, type Month, monthNameOf, today } from '../shared/dates.ts'
import type { Closing } from './closing.ts'

/**
 * Todo lo que cambia al cerrar un mes: se guarda el cierre, los saldos siguen a la vista y lo que
 * quedó pendiente pasa al mes siguiente, salvo lo que se descarta.
 */
export function closeChanges(
  month: Month,
  closing: Closing,
  pending: SavedMovement[],
  dropped: ReadonlySet<string>,
): Change[] {
  const { cash, bank } = closing
  const date = `${addMonths(month, 1)}-01`
  const changes: Change[] = [
    { in: 'closings', id: month, data: closing },
    // La plata es la misma: el mes siguiente empieza con estos saldos y sin diferencia.
    { in: 'control', id: 'last', data: { date: today(), cash, bank, difference: 0 } },
  ]
  for (const movement of pending) {
    const { recurringId, id: _, unsynced: __, createdAt: ___, ...rest } = movement
    if (dropped.has(movement.id)) {
      changes.push(saving('movements', { ...movement, status: 'skipped' }))
    } else if (recurringId) {
      // El del mes siguiente es otro: este se omite y queda una copia con su propio nombre.
      const note = `${movement.note} de ${monthNameOf(month)}`.trim().slice(0, MAX_NOTE)
      changes.push(saving('movements', { ...movement, status: 'skipped' }), {
        in: 'movements',
        id: newId(),
        data: { ...rest, date, note },
      })
    } else {
      changes.push(saving('movements', { ...movement, date }))
    }
  }
  return changes
}
