import { describe, expect, it } from 'vitest'
import type { Debt } from './debts.ts'
import { atHand, byUse, countDebts } from './frequent.ts'

const people = [...'jihgfedcba'].map((id) => ({ id, name: id.toUpperCase() }))
const debt = (personId: string, date: string): Debt => ({ personId, date, cents: 100, note: '' })
const ids = (list: { id: string }[]) => list.map(({ id }) => id).join('')

describe('byUse', () => {
  it('pone primero con quienes más se anotó hace poco, y el resto por nombre', () => {
    const uses = countDebts(
      [
        debt('h', '2026-12-01'),
        debt('h', '2026-12-02'),
        debt('d', '2026-11-01'),
        debt('a', '2026-01-01'),
      ],
      '2026-10-01',
    )
    expect(ids(byUse(people, uses))).toBe('hdabcefgij')
  })
})

describe('atHand', () => {
  const ordered = byUse(people, new Map())

  it('muestra todas si entran en dos filas', () => {
    expect(ids(atHand(ordered.slice(0, 8), []))).toBe('abcdefgh')
  })

  it('si no entran, deja un lugar para ver las demás', () => {
    expect(ids(atHand(ordered, ['b']))).toBe('abcdefg')
  })

  it('las elegidas están siempre, en lugar de las menos frecuentes', () => {
    expect(ids(atHand(ordered, ['j']))).toBe('abcdefj')
    expect(ids(atHand(ordered, ['g', 'i', 'j']))).toBe('abcdgij')
    expect(ids(atHand(ordered, [...'abcdefghi']))).toBe('abcdefghi')
  })
})
