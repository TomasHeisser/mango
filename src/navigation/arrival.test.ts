import { expect, it } from 'vitest'
import { sideOf } from './arrival.ts'

it.each([
  ['/', '/movimientos', 'right'],
  ['/analisis', '/personas', 'left'],
  ['/personas', '/personas/ana', 'right'],
  ['/personas/ana', '/personas', 'left'],
  ['/', '/ajustes', 'right'],
  ['/ajustes/fijos/nuevo', '/ajustes/fijos', 'left'],
])('de %s a %s entra desde %s', (from, to, side) => {
  expect(sideOf(from, to)).toBe(side)
})

it('cargar y la misma pantalla no entran de ningún lado', () => {
  expect(sideOf('/', '/nuevo')).toBeUndefined()
  expect(sideOf('/nuevo', '/')).toBeUndefined()
  expect(sideOf('/movimientos', '/movimientos')).toBeUndefined()
})
