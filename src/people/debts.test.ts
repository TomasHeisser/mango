import { expect, it } from 'vitest'
import { type Debt, netByPerson, netOf } from './debts.ts'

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
