import { expect, it } from 'vitest'
import { balanceOf, type SavedClosing } from '../control/closing.ts'
import { type Change, undoing } from '../data/change.ts'
import type { SavedDebt } from '../people/debts.ts'
import { addDebts } from '../people/settle.ts'
import { divideAgain, editShared, purchaseChanges, removePurchase, unpay } from './purchase.ts'
import type { SavedMovement } from './store.ts'

/*
 * Lo que se cumple después de cualquier acción sobre un gasto dividido, también en un mes cerrado que
 * se está corrigiendo. Es la cuenta: si algo de esto falla, un saldo queda mal.
 */

type Data = { movements: SavedMovement[]; debts: SavedDebt[]; closings: SavedClosing[] }

const closing = (id: string, opening: number, people: number): SavedClosing => ({
  id,
  opening,
  cash: 0,
  bank: 100_000,
  people,
  card: 0,
  ahead: 0,
  imported: false,
})
const paid: SavedMovement = {
  id: 'cena',
  kind: 'expense',
  status: 'confirmed',
  cents: 10_000,
  others: 20_000,
  date: '2026-11-20',
  categoryId: 'salidas',
  note: 'Cena',
  method: 'bank',
  createdAt: 5,
  unsynced: false,
}
const debt: SavedDebt = {
  id: 'a',
  personId: 'ana',
  cents: 10_000,
  date: paid.date,
  note: 'Cena',
  movementId: 'cena',
}
const { movementId: _, ...loose } = { ...debt, id: 'c', cents: 5_000, note: 'Préstamo' }
const start: Data = {
  movements: [paid],
  debts: [debt, { ...debt, id: 'b', personId: 'beto' }, loose],
  closings: [closing('2026-11', 0, 25_000), closing('2026-12', 125_000, 25_000)],
}

/** Cómo quedan los datos después de guardar unos cambios. */
function after(data: Data, changes: Change[]): Data {
  const next = (name: keyof Data) => {
    const all = new Map(data[name].map((one) => [one.id, one as { id: string }]))
    for (const { in: list, id, data } of changes) {
      if (list !== name) continue
      if (data) all.set(id, { ...data, id })
      else all.delete(id)
    }
    // El orden no importa: lo que se recupera queda al final.
    return [...all.values()]
      .toSorted((a, b) => a.id.localeCompare(b.id))
      .map((one) => ({
        ...one,
        ...(name === 'movements' && { unsynced: false }),
      }))
  }
  return { movements: next('movements'), debts: next('debts'), closings: next('closings') } as Data
}

const sum = (amounts: number[]) => amounts.reduce((total, cents) => total + cents, 0)

function check({ movements, debts, closings }: Data) {
  const ids = movements.map(({ id }) => id)
  // Ninguna deuda queda de un gasto que ya no está.
  expect(debts.filter(({ movementId }) => movementId && !ids.includes(movementId))).toEqual([])
  for (const { id, status, method, others = 0, cents } of movements) {
    const owed = sum(debts.filter(({ movementId }) => movementId === id).map(({ cents }) => cents))
    const expected = method === 'other' ? -cents : others
    expect(owed).toBe(status === 'confirmed' ? expected : 0)
  }
  // Cada cierre cuenta las deudas que ya existían, y el mes siguiente empieza con ese saldo.
  closings.forEach((one, index) => {
    const known = debts.filter(({ date }) => date.slice(0, 7) <= one.id)
    expect(one.people).toBe(sum(known.map(({ cents }) => cents)))
    if (index > 0) expect(one.opening).toBe(balanceOf(closings[index - 1] as SavedClosing))
  })
}

const { id: __, unsynced: ___, others: ____, ...whole } = { ...paid, cents: 30_000 }
const { debts, closings } = start
const halves = { mine: 15_000, others: [{ personId: 'ana', cents: 15_000 }] }
const purchase = { movement: whole, shares: halves, categoryName: 'Salidas' }
const back = { date: '2026-11-15', usual: paid }

const actions: [string, Change[]][] = [
  ['anotar otro gasto dividido', purchaseChanges(purchase, closings)],
  [
    'anotar uno que pagó otra persona',
    purchaseChanges(
      { ...purchase, shares: { mine: 15_000, others: [], payerId: 'ana' } },
      closings,
    ),
  ],
  ['cambiar con quiénes y cuánto', divideAgain(paid, purchase, debts, closings)],
  [
    'pasar a que pagó otra persona',
    divideAgain(
      paid,
      { ...purchase, shares: { mine: 15_000, others: [], payerId: 'beto' } },
      debts,
      closings,
    ),
  ],
  [
    'pasarlo a otro mes al dividirlo de nuevo',
    divideAgain(paid, { ...purchase, movement: { ...whole, date: '2026-12-05' } }, debts, closings),
  ],
  [
    'dejarlo todo mío',
    divideAgain(paid, { movement: whole, categoryName: 'Salidas' }, debts, closings),
  ],
  [
    'cambiar la fecha sin tocar las partes',
    editShared(paid, { date: '2026-12-05' }, 'Salidas', debts, closings),
  ],
  ['volverlo a pendiente', unpay(paid, { status: 'pending', ...back }, debts, closings)],
  ['omitirlo', unpay(paid, { status: 'skipped', ...back }, debts, closings)],
  ['borrarlo', removePurchase(paid, [paid], debts, closings)],
  ['anotar una deuda sin gasto', addDebts([{ ...loose, cents: -2_000 }], closings)],
]

it('los datos de la prueba cierran', () => check(start))

it.each(actions)(
  '%s: gasto, deudas y cierres siguen coincidiendo, y se puede deshacer',
  (_, changes) => {
    const next = after(start, changes)
    expect(next).not.toEqual(start)
    check(next)
    // Lo que otra persona debía por otra cosa no se toca.
    expect(next.debts).toContainEqual(loose)
    expect(after(next, undoing(changes, start))).toEqual(start)
  },
)
