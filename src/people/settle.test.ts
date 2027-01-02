import { expect, it } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { type Change, undoing } from '../data/change.ts'
import type { Debt, SavedDebt } from './debts.ts'
import { netOf } from './debts.ts'
import { evenUp, pay, payAll } from './settle.ts'

const debt = (id: string, cents: number): SavedDebt => ({
  id,
  personId: 'ana',
  cents,
  date: '2026-12-20',
  note: id,
})
const day = '2026-12-24'
const debtsIn = (changes: Change[]) =>
  changes.filter((change) => change.in === 'debts').map(({ data }) => data as Debt)

it('un pago parcial se descuenta y la lista sigue abierta', () => {
  const open = [debt('pizza', 5_000), debt('cancha', 3_000)]
  const changes = pay('ana', open, { cents: 6_000, method: 'cash' }, day)
  expect(debtsIn(changes)).toEqual([
    { personId: 'ana', cents: -6_000, date: day, note: 'Pago', method: 'cash' },
  ])
})

it('un pago total cierra la lista entera, sin perder nada', () => {
  const open = [debt('pizza', 5_000), debt('cancha', 3_000)]
  const after = debtsIn(pay('ana', open, { cents: 8_000, method: 'bank' }, day))
  expect(after).toHaveLength(3)
  expect(after.every(({ closedOn }) => closedOn === day)).toBe(true)
  expect(after.reduce((sum, { cents }) => sum + cents, 0)).toBe(0)
  expect(netOf(after as SavedDebt[])).toBe(0)
})

it('si debo yo, el pago va en positivo', () => {
  expect(
    debtsIn(pay('ana', [debt('bar', -5_000)], { cents: 2_000, method: 'bank' }, day))[0]?.cents,
  ).toBe(2_000)
})

it('un pago de dos personas cierra las dos listas, también si a una le debo', () => {
  const open = [
    debt('pizza', 5_000),
    { ...debt('bar', -2_000), personId: 'beto' },
    { ...debt('a', 700), personId: 'carla' },
    { ...debt('b', -700), personId: 'carla' },
  ]
  const after = debtsIn(payAll(open, 'cash', day))
  expect(after.every(({ closedOn }) => closedOn === day)).toBe(true)
  const payments = after.filter(({ note }) => note === 'Pago')
  expect(payments).toMatchObject([
    { personId: 'ana', cents: -5_000, method: 'cash' },
    { personId: 'beto', cents: 2_000, method: 'cash' },
  ])
  expect(after).toHaveLength(6)
})

it.each([
  [500, 'expense', 'ajustes'],
  [-500, 'income', 'ajustes-ingreso'],
])('quedar a mano con un saldo de %i crea un movimiento en Ajustes', (cents, kind, categoryId) => {
  const changes = evenUp({ id: 'ana', name: 'Ana' }, [debt('bar', cents)], starterCategories, day)
  expect(changes.map((change) => change.in)).toEqual(['categories', 'movements', 'debts', 'debts'])
  expect(changes[1]?.data).toMatchObject({ kind, cents: 500, categoryId, note: 'A mano con Ana' })
  expect(debtsIn(changes).reduce((sum, one) => sum + one.cents, 0)).toBe(0)
})

it('no vuelve a crear la categoría, ni nada si el saldo ya era cero', () => {
  const category = { ...starterCategories[0], id: 'ajustes', name: 'Otro nombre' } as never
  const person = { id: 'ana', name: 'Ana' }
  const once = evenUp(person, [debt('bar', 500)], [category], day)
  expect(once.some((change) => change.in === 'categories')).toBe(false)
  const even = evenUp(person, [debt('a', 500), debt('b', -500)], [], day)
  expect(even.map((change) => change.in)).toEqual(['debts', 'debts'])
})

it('deshacer deja la lista como estaba y borra lo agregado', () => {
  const open = [debt('bar', 500)]
  const changes = evenUp({ id: 'ana', name: 'Ana' }, open, [], day)
  const [movement, added, old, ...rest] = undoing(changes, { debts: open, movements: [] })
  expect(rest).toEqual([])
  expect(movement).toMatchObject({ in: 'movements', data: null })
  expect(added).toMatchObject({ in: 'debts', data: null })
  const { id, ...data } = open[0] as SavedDebt
  expect(old).toEqual({ in: 'debts', id, data })
})
