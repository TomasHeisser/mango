import { expect, it } from 'vitest'
import { findNameProblem, mostUsed, selectable, starterCategories } from './category.ts'

it('las categorías iniciales no repiten id, ni nombre dentro del mismo tipo', () => {
  const names = starterCategories.map(({ kind, name }) => `${kind} ${name}`)
  expect(new Set(starterCategories.map(({ id }) => id)).size).toBe(starterCategories.length)
  expect(new Set(names).size).toBe(starterCategories.length)
})

it('da las más usadas en orden, sin las que nunca se usaron ni las que no existen', () => {
  const uses = new Map([
    ['ropa', 2],
    ['salud', 2],
    ['kiosco', 9],
    ['borrada', 20],
  ])
  expect(mostUsed(starterCategories, uses).map(({ id }) => id)).toEqual(['kiosco', 'salud', 'ropa'])
  const all = new Map(starterCategories.map(({ id }) => [id, 1]))
  expect(mostUsed(starterCategories, all)).toHaveLength(8)
})

it('ofrece solo las activas del tipo elegido, en su orden', () => {
  const base = { kind: 'expense', group: 'otros', archived: false } as const
  const categories = [
    { ...base, id: 'b', name: 'B', order: 2 },
    { ...base, id: 'a', name: 'A', order: 1 },
    { ...base, id: 'vieja', name: 'Vieja', order: 0, archived: true },
    { ...base, id: 'sueldo', name: 'Sueldo', order: 0, kind: 'income' as const },
  ]
  expect(selectable(categories, 'expense').map(({ id }) => id)).toEqual(['a', 'b'])
  expect(selectable(categories, 'expense', 'vieja').map(({ id }) => id)).toEqual([
    'vieja',
    'a',
    'b',
  ])
  expect(selectable(categories, 'income').map(({ id }) => id)).toEqual(['sueldo'])
})

it('no acepta un nombre vacío, largo o que ya usa otra activa del mismo tipo', () => {
  const problemOf = (name: string, id?: string, categories = starterCategories) =>
    findNameProblem(categories, { id, name, kind: 'expense' })
  expect(problemOf('Mascotas')).toBeUndefined()
  expect(problemOf('  ')).toBe('Escribí un nombre')
  expect(problemOf('a'.repeat(41))).toBe('Usá hasta 40 letras')
  expect(problemOf(' verduleria')).toBe('Ya hay una categoría con ese nombre')
  // La misma, una de ingresos o una archivada no molestan.
  expect(problemOf('Verdulería', 'verduleria')).toBeUndefined()
  expect(problemOf('Sueldo')).toBeUndefined()
  const archived = starterCategories.map((category) => ({ ...category, archived: true }))
  expect(problemOf('Kiosco', undefined, archived)).toBeUndefined()
})
