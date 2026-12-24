import { expect, it } from 'vitest'
import { mostUsedFirst, selectable, starterCategories } from './category.ts'

it('las categorías iniciales no repiten id ni nombre', () => {
  expect(new Set(starterCategories.map(({ id }) => id)).size).toBe(starterCategories.length)
  expect(new Set(starterCategories.map(({ name }) => name)).size).toBe(starterCategories.length)
})

it('pone primero las más usadas y conserva el orden de las demás', () => {
  const uses = new Map([
    ['salud', 2],
    ['kiosco', 9],
    ['borrada', 20],
  ])
  const ordered = selectable(mostUsedFirst(starterCategories, uses), 'expense')
  expect(ordered.slice(0, 4).map(({ id }) => id)).toEqual(['kiosco', 'salud', 'super', 'salidas'])
  expect(ordered).toHaveLength(selectable(starterCategories, 'expense').length)
})

it('ofrece solo las activas del tipo elegido, en su orden', () => {
  const base = { kind: 'expense', archived: false } as const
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
