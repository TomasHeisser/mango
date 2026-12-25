import { expect, it } from 'vitest'
import type { SavedMovement } from '../movements/store.ts'
import { groupPurchases, totalOf } from './purchases.ts'

const installment = (id: string, date: string, changes: Partial<SavedMovement> = {}) =>
  ({
    id,
    date,
    kind: 'expense',
    status: 'pending',
    method: 'credit',
    cents: 100_000,
    categoryId: 'tecnologia',
    note: 'Auriculares',
    installments: 6,
    purchaseId: 'auriculares',
    ...changes,
  }) as SavedMovement

it('junta las cuotas de cada compra, con lo que falta y hasta cuándo', () => {
  const purchases = groupPurchases([
    installment('c6', '2027-03-01', { others: 50_000 }),
    installment('c4', '2027-01-01'),
    installment('c5', '2027-02-01'),
    { ...installment('super', '2027-01-01', { note: 'Compra grande' }), purchaseId: undefined },
  ] as SavedMovement[])
  expect(purchases).toMatchObject([
    { id: 'super', cents: 100_000, left: 1, next: '2027-01', last: '2027-01' },
    { id: 'auriculares', cents: 350_000, left: 3, installments: 6, last: '2027-03' },
  ])
  expect(totalOf(purchases)).toBe(450_000)
})
