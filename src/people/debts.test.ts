import { expect, it } from 'vitest'
import { byNet, type Debt, netByPerson, netOf } from './debts.ts'

const debt = (cents: number, change: Partial<Debt> = {}): Debt => ({
  personId: 'ana',
  cents,
  date: '2027-01-05',
  note: 'Pizza',
  ...change,
})

it('el neto junta lo que me deben y lo que debo, sin las listas cerradas', () => {
  const debts = [
    debt(1_000),
    debt(-300),
    debt(5_000, { closedOn: '2027-01-06' }),
    debt(-900, { personId: 'beto' }),
  ]
  expect(netOf(debts)).toBe(-200)
  expect([...netByPerson(debts)]).toEqual([
    ['ana', 700],
    ['beto', -900],
  ])
})

it('ordena por quién más debe, y deja para el final a quienes les debo', () => {
  expect([-900, 700, 0, -5_000, 1_200].toSorted(byNet)).toEqual([1_200, 700, 0, -5_000, -900])
})
