import { expect, it } from 'vitest'
import { type Change, undoing } from './change.ts'

const internet = {
  id: 'internet',
  name: 'Internet',
  kind: 'expense' as const,
  categoryId: 'internet',
  cents: 100,
  method: 'bank' as const,
  every: 1 as const,
  start: '2026-12',
  end: null,
  day: null,
  order: 0,
  paused: false,
}

it('de un cambio parcial vuelven solo esos campos, y el que no estaba se borra', () => {
  const pizza = {
    id: 'pizza',
    kind: 'expense' as const,
    status: 'pending' as const,
    cents: 100,
    date: '2026-12-10',
    categoryId: 'super',
    note: '',
    method: 'bank' as const,
  }
  const changes: Change[] = [
    { in: 'movements', id: 'pizza', fields: { status: 'confirmed', tagIds: ['viaje'] } },
    { in: 'recurring', id: 'internet', fields: { cents: 200 } },
  ]
  expect(undoing(changes, { movements: [pizza], recurring: [internet] })).toEqual([
    { in: 'movements', id: 'pizza', fields: { status: 'pending', tagIds: undefined } },
    { in: 'recurring', id: 'internet', fields: { cents: 100 } },
  ])
})

it('sin saber qué había no deshace: borraría algo que ya estaba', () => {
  expect(() => undoing([{ in: 'debts', id: 'a', data: null }], {})).toThrow()
  const change: Change = { in: 'recurring', id: 'internet', fields: { cents: 200 } }
  expect(() => undoing([change], { recurring: [] })).toThrow()
})
