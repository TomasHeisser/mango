import { expect, it } from 'vitest'
import { starterCategories } from './category.ts'
import { iconOf } from './icons.ts'

it('las iniciales tienen un dibujo que las distingue dentro de su grupo', () => {
  for (const category of starterCategories) {
    const others = starterCategories.filter(({ id, group }) => {
      return id !== category.id && group === category.group
    })
    expect(others.map(iconOf), category.name).not.toContain(iconOf(category))
  }
})

it('una creada a mano usa el dibujo de su grupo', () => {
  expect(iconOf({ id: 'k2j3', group: 'casa' })).toBe(iconOf({ id: 'alquiler', group: 'casa' }))
})
