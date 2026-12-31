import { expect, it } from 'vitest'
import { sideOf, sideOfPage } from './arrival.ts'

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

it.each([
  ['?mes=2026-10', '?mes=2026-11', 'right'],
  ['?mes=2027-01', '?mes=2026-12', 'left'],
  ['', '?vista=anual', 'right'],
  ['?vista=anual', '?vista=evolucion', 'left'],
  ['?mes=2026-10', '?mes=2026-10&ver=juntos', undefined],
])('de %s a %s, dentro de una pantalla, entra desde %s', (from, to, side) => {
  expect(sideOfPage(from, to)).toBe(side)
})
