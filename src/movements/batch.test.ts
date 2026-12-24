import { expect, it } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { newRow, type Row, readRows } from './batch.ts'

const row = (id: string, change: Partial<Row>): Row => ({ ...newRow('2027-01-12'), id, ...change })

it('separa las filas completas de las que tienen errores, e ignora las vacías', () => {
  const { ready, problems } = readRows(
    [
      row('cafe', { amount: '5.400', categoryId: 'kiosco', note: ' Café ', method: 'cash' }),
      row('sueldo', { amount: '950.000', categoryId: 'sueldo' }),
      row('sin-categoria', { amount: '9.800' }),
      row('sin-monto', { categoryId: 'nafta', date: '' }),
      row('vacia', { note: '  ' }),
    ],
    starterCategories,
  )
  expect(ready).toEqual(
    new Map([
      [
        'cafe',
        {
          kind: 'expense',
          status: 'confirmed',
          cents: 540_000,
          date: '2027-01-12',
          categoryId: 'kiosco',
          note: 'Café',
          method: 'cash',
        },
      ],
      ['sueldo', expect.objectContaining({ kind: 'income', cents: 95_000_000 })],
    ]),
  )
  expect([...problems].map(([id, found]) => [id, Object.keys(found)])).toEqual([
    ['sin-categoria', ['categoryId']],
    ['sin-monto', ['cents', 'date']],
  ])
})
