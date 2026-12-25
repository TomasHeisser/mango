// @vitest-environment jsdom

import { expect, it } from 'vitest'
import { toSerial } from '../shared/serial.ts'
import { readWorkbook } from './read.ts'
import { columnName, writeWorkbook } from './write.ts'

it('lo que se escribe se vuelve a leer igual', async () => {
  const tricky = ' =1+1 & "comillas" <b> ñ 🥭\r\notra línea '
  const [first, second] = await readWorkbook(
    await writeWorkbook([
      {
        name: 'Uno & dos',
        widths: [10, 20],
        rows: [
          ['Título', 'Monto'],
          [tricky, { cents: 1_250_050 }, undefined, 3],
          [{ day: '2027-01-05' }, { month: '2027-02' }],
        ],
        choices: { 0: ['a', 'b'], 1: "'Dos'!$A:$A" },
      },
      { name: 'Dos', widths: [], rows: [['Total'], [{ formula: 'SUM(A1:A2)', cents: 700 }]] },
    ]),
  )
  expect(first?.name).toBe('Uno & dos')
  expect(first?.rows[1]).toEqual([tricky, 12_500.5, undefined, 3])
  expect(first?.rows[2]).toEqual([toSerial('2027-01-05'), toSerial('2027-02-01')])
  expect(second?.rows).toEqual([['Total'], [7]])
})

it('quita los caracteres que dañarían el archivo', async () => {
  const [sheet] = await readWorkbook(
    await writeWorkbook([{ name: 'Uno', widths: [], rows: [['a\u0000b\u001fc']] }]),
  )
  expect(sheet?.rows).toEqual([['abc']])
})

it('nombra las columnas como Excel', () => {
  expect([0, 25, 26, 51, 52, 701, 702].map(columnName)).toEqual([
    'A',
    'Z',
    'AA',
    'AZ',
    'BA',
    'ZZ',
    'AAA',
  ])
})
