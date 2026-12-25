import type { SavedMovement } from '../movements/store.ts'
import { type Month, monthOf } from '../shared/dates.ts'

/** Una compra con crédito que todavía no se terminó de pagar. */
export type Purchase = {
  id: string
  note: string
  categoryId: string
  /** Lo que falta pagar de la tarjeta, con la parte de otros si se dividió. */
  cents: number
  /** Cuántas cuotas faltan, y de cuántas. */
  left: number
  installments: number
  /** Cuándo se paga la próxima y la última. */
  next: Month
  last: Month
}

/** Junta las cuotas pendientes de cada compra. La que termina antes va primero. */
export function groupPurchases(unpaid: SavedMovement[]): Purchase[] {
  const purchases = new Map<string, Purchase>()
  for (const movement of unpaid.toSorted((a, b) => a.date.localeCompare(b.date))) {
    const { purchaseId, note, categoryId, cents, others = 0, installments = 1 } = movement
    const id = purchaseId ?? movement.id
    const month = monthOf(movement.date)
    const known = purchases.get(id)
    purchases.set(id, {
      id,
      note,
      categoryId,
      cents: (known?.cents ?? 0) + cents + others,
      left: (known?.left ?? 0) + 1,
      installments,
      next: known?.next ?? month,
      last: month,
    })
  }
  return [...purchases.values()].sort(
    (a, b) => a.last.localeCompare(b.last) || a.next.localeCompare(b.next),
  )
}

export const totalOf = (purchases: Purchase[]) =>
  purchases.reduce((sum, { cents }) => sum + cents, 0)
