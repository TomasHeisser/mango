import { expect, it } from 'vitest'
import { type Debt, netByPerson, netOf, toMessage } from './debts.ts'

const debt = (cents: number, change: Partial<Debt> = {}): Debt => ({
  personId: 'ana',
  cents,
  date: '2027-01-05',
  note: 'Pizza',
  ...change,
})
/** `Intl` separa el signo $ con un espacio que no se corta. */
const message = (debts: Debt[]) => toMessage(debts).replaceAll('\u00a0', ' ')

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

it('arma el mensaje en orden, con los pagos restando', () => {
  const debts = [
    debt(-200_000, { note: 'Pago', date: '2027-01-09' }),
    debt(1_000_000),
    debt(7, { closedOn: '2026-12-31' }),
  ]
  expect(message(debts)).toBe(
    '• 5 ene 2027: Pizza, $ 10.000\n• 9 ene 2027: Pago, -$ 2.000\n\nMe debés $ 8.000',
  )
})

it('si debo yo, el total también queda en positivo', () => {
  expect(message([debt(-50_000, { note: '' })])).toBe(
    '• 5 ene 2027: Sin descripción, $ 500\n\nTe debo $ 500',
  )
  expect(message([debt(500), debt(-500)])).toContain('Estamos a mano.')
})
