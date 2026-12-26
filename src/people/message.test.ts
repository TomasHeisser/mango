import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Debt, SavedDebt } from './debts.ts'
import { phoneOf, toMessage, whatsappLink } from './message.ts'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 10) })
})
afterEach(() => {
  vi.useRealTimers()
})

const ana = [{ id: 'ana', name: 'Ana' }]
let count = 0
const debt = (cents: number, change: Partial<Debt> = {}): SavedDebt => ({
  id: `${++count}`,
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

it('si pagan juntas va una sola lista: lo compartido una vez, y lo propio con su nombre', () => {
  const beto = { id: 'beto', name: 'Beto' }
  const both = (movementId: string, one: number, other: number, note: string) => [
    debt(one, { movementId, note }),
    debt(other, { movementId, note, personId: 'beto' }),
  ]
  const debts = [
    ...both('x', 340_000, 340_000, 'internet'),
    ...both('y', 300_000, 200_000, 'super'),
    debt(200_000, { note: 'bebidas' }),
    debt(900, { personId: 'carla' }),
  ]
  expect(toMessage([...ana, beto], debts)).toBe(
    [
      'Ana y Beto:',
      '05/01 6.800 internet (3.400 cada uno)',
      '05/01 5.000 super (Ana 3.000, Beto 2.000)',
      '05/01 2.000 bebidas (Ana)',
      'Total: 13.800',
    ].join('\n'),
  )
  expect(toMessage([...ana, beto], [debt(-500)])).toContain('Total que les debo: 5')
  // En la lista de cada una, solo lo suyo.
  expect(toMessage(ana, debts)).toContain('\n05/01 3.400 internet\n')
})

it('va directo al chat si hay un solo número', () => {
  const [one, two] = [
    { name: 'Ana', phone: '5491155551234' },
    { name: 'Beto', phone: '5491155554321' },
  ]
  expect(phoneOf([one, { name: 'Beto' }])).toBe(one.phone)
  expect(phoneOf([one, two])).toBeUndefined()
})

it('el enlace lleva el texto completo, y sin número deja elegir a quién', () => {
  expect(whatsappLink(undefined, 'a & b\nc')).toBe('https://wa.me/?text=a%20%26%20b%0Ac')
})
