import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Debt } from './debts.ts'
import { toMessage, whatsappLink } from './message.ts'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 10) })
})
afterEach(() => {
  vi.useRealTimers()
})

const ana = { name: 'Ana' }
const debt = (cents: number, change: Partial<Debt> = {}): Debt => ({
  personId: 'ana',
  cents,
  date: '2027-01-05',
  note: 'pizza',
  ...change,
})

it('arma la lista en orden, con los pagos restando y el año solo si es otro', () => {
  const debts = [
    debt(-200_000, { note: 'Pago', date: '2027-01-09' }),
    debt(1_000_050),
    debt(300_000, { note: '', date: '2026-12-20' }),
    debt(7, { closedOn: '2026-12-31' }),
  ]
  expect(toMessage(ana, debts)).toBe(
    'Ana:\n20/12/26 3.000\n05/01 10.000,50 pizza\n09/01 -2.000 Pago\nTotal: 11.000,50',
  )
})

it('si debo yo, lo dice y el total queda en positivo', () => {
  expect(toMessage(ana, [debt(-50_000)])).toBe('Ana:\n05/01 500 pizza\nTotal que te debo: 500')
  expect(toMessage(ana, [debt(500), debt(-500)])).toContain('Total: 0, estamos a mano')
})

it('el enlace lleva el texto completo, y sin número deja elegir a quién', () => {
  expect(whatsappLink(ana, 'a & b\nc')).toBe('https://wa.me/?text=a%20%26%20b%0Ac')
})
