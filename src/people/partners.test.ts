import { expect, it } from 'vitest'
import type { SavedPerson } from './debts.ts'
import { accountsOf, partnerOf, savePerson } from './partners.ts'

const ana: SavedPerson = { id: 'ana', name: 'Ana', partnerId: 'beto' }
const beto: SavedPerson = { id: 'beto', name: 'Beto', phone: '5491155551234', partnerId: 'ana' }
const carla: SavedPerson = { id: 'carla', name: 'Carla' }
const people = [ana, beto, carla]

it('pagan juntas solo si las dos se apuntan', () => {
  expect(partnerOf(ana, people)).toBe(beto)
  expect(partnerOf(carla, people)).toBeUndefined()
  expect(partnerOf(ana, [ana, carla])).toBeUndefined()
  expect(partnerOf(ana, [ana, { ...beto, partnerId: 'carla' }])).toBeUndefined()
})

it('en la lista, las dos que pagan juntas son una sola cuenta', () => {
  expect(accountsOf([carla, beto, ana])).toEqual([[ana, beto], [carla]])
})

it('al elegir a alguien, la otra también queda apuntada', () => {
  expect(savePerson('carla', { name: 'Carla', partnerId: 'dani' }, [...people, dani])).toEqual([
    { in: 'people', id: 'carla', data: { name: 'Carla', partnerId: 'dani' } },
    { in: 'people', id: 'dani', data: { name: 'Dani', partnerId: 'carla' } },
  ])
})
const dani: SavedPerson = { id: 'dani', name: 'Dani' }

it('si alguien cambia de pareja, la anterior queda sola y conserva su número', () => {
  expect(savePerson('carla', { name: 'Carla', partnerId: 'ana' }, people)).toEqual([
    { in: 'people', id: 'carla', data: { name: 'Carla', partnerId: 'ana' } },
    { in: 'people', id: 'ana', data: { name: 'Ana', partnerId: 'carla' } },
    { in: 'people', id: 'beto', data: { name: 'Beto', phone: '5491155551234' } },
  ])
})

it('al separarlas o borrar a una, la otra queda sola', () => {
  const alone = { in: 'people', id: 'beto', data: { name: 'Beto', phone: '5491155551234' } }
  expect(savePerson('ana', { name: 'Ana' }, people)[1]).toEqual(alone)
  expect(savePerson('ana', null, people)).toEqual([{ in: 'people', id: 'ana', data: null }, alone])
})

it('cambiar solo el nombre no toca a nadie más', () => {
  expect(savePerson('ana', { name: 'Anita', partnerId: 'beto' }, people)).toHaveLength(1)
})
