import { expect, it, vi } from 'vitest'
import type { SavedDebt } from '../people/debts.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { guessSplit, lastGroupId, sameGroup, usualSplit } from './pastSplit.ts'
import type { SavedMovement } from './store.ts'

const internet = { id: 'internet', cents: 3_000, every: 1 } as SavedRecurring
const owed = (movementId: string, personId: string, cents: number): SavedDebt => ({
  id: `${movementId}-${personId}`,
  personId,
  cents,
  date: '2026-10-05',
  note: 'Internet',
  movementId,
})
const debts = [
  owed('2026-09-internet', 'carla', 1_500),
  owed('2026-10-internet', 'ana', 1_000),
  owed('2026-10-internet', 'beto', 1_000),
  // Otro fijo, y un mes posterior.
  owed('2026-10-luz', 'dani', 1_000),
  owed('2026-12-internet', 'dani', 1_500),
]
const paid = { status: 'confirmed', method: 'bank', cents: 1_000 } as SavedMovement
const finding = (found: Record<string, Partial<SavedMovement>>) =>
  vi.fn((id: string) =>
    Promise.resolve(found[id] && ({ ...paid, ...found[id], id } as SavedMovement)),
  )

it('toma la última vez que se dividió ese fijo antes de ese mes', () => {
  expect(guessSplit(internet, '2026-11', debts)?.personIds).toEqual(['ana', 'beto'])
  expect(guessSplit(internet, '2026-10', debts)?.personIds).toEqual(['carla'])
  expect(guessSplit(internet, '2026-09', debts)).toBeUndefined()
  expect(guessSplit({ ...internet, id: 'gas' }, '2026-11', debts)).toBeUndefined()
})

it('usa el total de esa vez, aunque el del fijo haya cambiado', async () => {
  const find = finding({ '2026-10-internet': { others: 2_000 } })
  const split = await usualSplit({ ...internet, cents: 9_000 }, '2026-11', debts, find)
  expect(split).toMatchObject({ isByHand: false, parts: { ana: 1, beto: 1 } })
  expect(find).toHaveBeenCalledOnce()
})

it('si la última vez no se dividió, no propone nada', async () => {
  const october = { others: 2_000 }
  const find = (november: Partial<SavedMovement>) =>
    finding({ '2026-10-internet': october, '2026-11-internet': november })
  const ask = (november: Partial<SavedMovement>) =>
    usualSplit(internet, '2026-12', debts, find(november))
  expect(await ask({})).toBeUndefined()
  // Si se omitió, o si esa vez pagó otra persona, vale la anterior.
  expect((await ask({ status: 'skipped' }))?.personIds).toEqual(['ana', 'beto'])
  expect((await ask({ method: 'other' }))?.personIds).toEqual(['ana', 'beto'])
})

it('repite el último grupo, sin los montos que eran de otro total', () => {
  expect(lastGroupId([])).toBeUndefined()
  // El de diciembre es de una sola persona: alcanza con elegirla.
  expect(lastGroupId(debts)).toBe('2026-10-internet')

  const saved = { ...paid, id: '2026-10-internet', others: 2_000 }
  const group = { personIds: ['ana', 'beto'], isByHand: false, amounts: {}, payerId: '' }
  expect(sameGroup(saved, debts)).toEqual({ ...group, parts: { ana: 1, beto: 1 } })
  expect(sameGroup({ ...saved, cents: 50 }, debts)).toEqual({ ...group, parts: undefined })
})
