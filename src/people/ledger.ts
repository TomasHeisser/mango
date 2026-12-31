import { adjustClosings, type SavedClosing } from '../control/closing.ts'
import { type Change, saving } from '../data/change.ts'
import type { SavedDebt } from './debts.ts'

/**
 * La libreta: todo lo que se guarda cuando unas anotaciones pasan de `before` a `after`. Las que
 * faltan en `after` se borran, y si alguna es de un mes cerrado se corrigen sus cierres. Es el único
 * lugar que lo decide, para que dé lo mismo desde cualquier pantalla.
 *
 * @param isOnCard si son de una compra con crédito: la plata sigue en el banco, así que no cambian con
 * cuánto cerró un mes.
 */
export function debtChanges(
  before: SavedDebt[],
  after: SavedDebt[],
  closings: SavedClosing[],
  isOnCard = false,
): Change[] {
  const removed = before.filter(({ id }) => !after.some((debt) => debt.id === id))
  const adjusted = isOnCard ? [] : adjustClosings(closings, movedBetween(before, after))
  return [
    ...after.map((debt) => saving('debts', debt)),
    ...removed.map(({ id }): Change => ({ in: 'debts', id, data: null })),
    ...adjusted.map((closing) => saving('closings', closing)),
  ]
}

/** Lo que cambió entre unas anotaciones y otras. Lo que quedó igual no mueve ningún cierre. */
function movedBetween(before: SavedDebt[], after: SavedDebt[]) {
  const isIn = (debts: SavedDebt[], { id, cents, date }: SavedDebt) =>
    debts.some((one) => one.id === id && one.cents === cents && one.date === date)
  return [
    ...before.filter((debt) => !isIn(after, debt)).map((debt) => ({ ...debt, cents: -debt.cents })),
    ...after.filter((debt) => !isIn(before, debt)),
  ]
}
