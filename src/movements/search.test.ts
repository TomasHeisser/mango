import { expect, it } from 'vitest'
import type { Movement } from './movement.ts'
import { type Filters, noFilters, search, totalsOf } from './search.ts'

const names = new Map([
  ['delivery', 'Delivery'],
  ['verduleria', 'Verdulería'],
  ['ventas', 'Ventas'],
])
const pizza: Movement = {
  kind: 'expense',
  status: 'confirmed',
  cents: 1_800_000,
  date: '2027-01-12',
  categoryId: 'delivery',
  note: 'Pizza con amigos',
  method: 'bank',
}
const fruit: Movement = {
  ...pizza,
  cents: 320_000,
  date: '2026-12-31',
  categoryId: 'verduleria',
  note: '',
  method: 'cash',
}
const bike: Movement = {
  ...pizza,
  kind: 'income',
  status: 'pending',
  cents: 9_000_000,
  date: '2025-06-01',
  categoryId: 'ventas',
  note: 'Bici',
}
const skipped: Movement = { ...pizza, status: 'skipped', note: 'Pizza omitida' }
const all = [pizza, fruit, bike, skipped]

const find = (filters: Partial<Filters>) =>
  search(all, { ...noFilters, ...filters }, names, [], '2027-01-15')

it('sin filtros da todos, menos los fijos omitidos', () => {
  expect(find({})).toEqual([pizza, fruit, bike])
})

it('busca cada palabra en la descripción y la categoría, sin mayúsculas ni acentos', () => {
  expect(find({ text: ' AMIGOS  pizza ' })).toEqual([pizza])
  expect(find({ text: 'verduleria' })).toEqual([fruit])
  expect(find({ text: 'pizza bici' })).toEqual([])
})

it.each<[Partial<Filters>, Movement[]]>([
  [{ kinds: ['income'] }, [bike]],
  [{ kinds: ['income', 'expense'] }, [pizza, fruit, bike]],
  [{ methods: ['cash'] }, [fruit]],
  [{ status: 'pending' }, [bike]],
  [{ categoryId: 'delivery' }, [pizza]],
  [{ min: '3.200', max: '18.000' }, [pizza, fruit]],
  [{ min: 'abc' }, [pizza, fruit, bike]],
  [{ kinds: ['expense'], methods: ['bank'], text: 'delivery' }, [pizza]],
])('filtra por %j', (filters, expected) => expect(find(filters)).toEqual(expected))

it.each<[Partial<Filters>, Movement[]]>([
  [{ period: 'month' }, [pizza]],
  [{ period: 'last-month' }, [fruit]],
  [{ period: 'year' }, [pizza]],
  [{ period: 'last-year' }, [fruit]],
  [{ period: 'custom', to: '2026-12-31' }, [fruit, bike]],
  [{ period: 'custom', from: '2026-12-31', to: '2027-01-12' }, [pizza, fruit]],
])('acota el período con %j', (filters, expected) => expect(find(filters)).toEqual(expected))

it('suma gastos e ingresos, y los pendientes aparte', () => {
  expect(totalsOf(find({}))).toEqual({
    expenses: 2_120_000,
    income: 0,
    toPay: 0,
    toCollect: 9_000_000,
  })
})
