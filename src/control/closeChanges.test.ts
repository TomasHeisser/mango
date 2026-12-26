import { expect, it } from 'vitest'
import { undoing } from '../data/change.ts'
import type { SavedMovement } from '../movements/store.ts'
import { closeChanges } from './closeChanges.ts'
import type { Closing } from './closing.ts'

const closing: Closing = {
  opening: 0,
  cash: 1,
  bank: 2,
  people: 0,
  card: 0,
  ahead: 0,
  imported: false,
}
const internet: SavedMovement = {
  id: '2026-12-internet',
  kind: 'expense',
  status: 'pending',
  cents: 100,
  date: '2026-12-10',
  categoryId: 'internet',
  note: 'Internet',
  method: 'bank',
  recurringId: 'internet',
  createdAt: 5,
  unsynced: false,
}
const { recurringId: _, ...loose } = { ...internet, id: 'suelto', note: 'Arreglo' }

it('lo pendiente pasa al mes siguiente, y un fijo no ocupa el lugar del próximo', () => {
  const [close, check, skipped, copy, moved, ...rest] = closeChanges(
    '2026-12',
    closing,
    [internet, loose],
    new Set(),
  )
  expect(close).toEqual({ in: 'closings', id: '2026-12', data: closing })
  const { cash, bank } = closing
  expect(check?.data).toMatchObject({ cash, bank, difference: 0 })
  expect(skipped).toMatchObject({ id: '2026-12-internet', data: { status: 'skipped' } })
  expect(copy?.data).toEqual({
    kind: 'expense',
    status: 'pending',
    cents: 100,
    date: '2027-01-01',
    categoryId: 'internet',
    note: 'Internet de diciembre',
    method: 'bank',
  })
  expect(moved).toMatchObject({ id: 'suelto', data: { date: '2027-01-01', status: 'pending' } })
  expect(rest).toEqual([])
})

it('lo descartado queda omitido en su mes', () => {
  const changes = closeChanges(
    '2026-12',
    closing,
    [internet, loose],
    new Set([internet.id, 'suelto']),
  )
  expect(changes.slice(2)).toMatchObject([
    { id: internet.id, data: { status: 'skipped', date: '2026-12-10' } },
    { id: 'suelto', data: { status: 'skipped', date: '2026-12-10' } },
  ])
})

it('deshacer vuelve todo a como estaba y borra las copias', () => {
  const changes = closeChanges('2026-12', closing, [internet], new Set())
  const check = { id: 'last', date: '2026-12-24', cash: 1, bank: 1, difference: 0 }
  const undone = undoing(changes, { closings: [], movements: [internet], control: [check] })
  expect(undone).toMatchObject([
    { in: 'closings', data: null },
    { in: 'control', id: 'last', data: { cash: 1 } },
    { id: internet.id, data: { status: 'pending', createdAt: 5 } },
    { in: 'movements', data: null },
  ])
})
