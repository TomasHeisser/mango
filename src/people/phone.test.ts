import { expect, it } from 'vitest'
import { formatPhone, readPhone } from './phone.ts'

it.each([
  '11 5555-1234',
  '011 5555 1234',
  '011 15 5555-1234',
  '+54 9 11 5555-1234',
  '+54 11 5555 1234',
  '5491155551234',
])('entiende un celular argentino escrito como "%s"', (text) => {
  expect(readPhone(text)).toBe('5491155551234')
})

it('entiende otros códigos de área y el 15 en el medio', () => {
  expect(readPhone('(0299) 15-555-1234')).toBe('5492995551234')
  expect(readPhone('02945 15 551234')).toBe('5492945551234')
})

it('con el + acepta otros países', () => {
  expect(readPhone('+598 99 123 456')).toBe('59899123456')
})

it.each(['', '5555', '11 5555', 'hola', '+1', '1234567890123456'])('no acepta "%s"', (text) => {
  expect(readPhone(text)).toBeUndefined()
})

it('lo que muestra se vuelve a leer igual', () => {
  expect(formatPhone('5491155551234')).toBe('+54 9 1155551234')
  expect(readPhone(formatPhone('5491155551234'))).toBe('5491155551234')
  expect(readPhone(formatPhone('59899123456'))).toBe('59899123456')
})
