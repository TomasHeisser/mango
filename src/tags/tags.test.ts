import { expect, it } from 'vitest'
import { findTagProblem, type SavedTag, tagNames } from './tags.ts'

const tags: SavedTag[] = [
  { id: 'viaje', name: 'Viaje a la costa', archived: false },
  { id: 'mudanza', name: 'Mudanza', archived: true },
]

it('no acepta un nombre vacío, con comas ni repetido', () => {
  expect(findTagProblem(tags, 'Cumpleaños')).toBeUndefined()
  expect(findTagProblem(tags, '  ')).toBe('Escribí un nombre')
  expect(findTagProblem(tags, 'Sol, playa')).toContain('comas')
  expect(findTagProblem(tags, 'viaje a la cóstá')).toContain('Ya hay una')
  expect(findTagProblem(tags, 'mudanza')).toContain('archivada')
  // Al renombrar, su propio nombre no cuenta.
  expect(findTagProblem(tags, 'Viaje a la Costa', 'viaje')).toBeUndefined()
})

it('da los nombres en el orden en que se pusieron, sin las que ya no existen', () => {
  expect(tagNames(tags, ['mudanza', 'borrada', 'viaje'])).toEqual(['Mudanza', 'Viaje a la costa'])
  expect(tagNames(tags)).toEqual([])
})
