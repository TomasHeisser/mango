// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import type { StoredMovement } from '../data/store.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { toSerial } from '../shared/serial.ts'
import { type Cell, readWorkbook, type Sheet } from '../xlsx/read.ts'
import { writeWorkbook } from '../xlsx/write.ts'
import { type Backup, SHEETS } from './backup.ts'
import { isBackup, readBackup } from './read.ts'
import { toSheets } from './write.ts'

const movement: StoredMovement = {
  id: 'uno',
  createdAt: 1_800_000_000_123,
  kind: 'expense',
  status: 'confirmed',
  cents: 1_250_050,
  date: '2027-01-05',
  categoryId: 'super',
  note: '=1+1 "pan" & <leche> 🥖',
  method: 'bank',
}
const internet: SavedRecurring = {
  id: 'fijo-1',
  name: 'Internet',
  kind: 'expense',
  categoryId: 'internet',
  cents: 1_990_000,
  method: 'cash',
  every: 3,
  start: '2026-12',
  end: '2027-12',
  day: 31,
  order: 1,
  paused: true,
}
const backup: Backup = {
  categories: [
    ...starterCategories,
    // Una archivada puede llamarse igual que una en uso.
    { ...starterCategories[0], id: 'super-viejo', order: 90, archived: true } as never,
  ],
  recurring: [
    internet,
    { ...internet, id: 'fijo-2', end: null, day: null, order: 2, paused: false },
  ],
  movements: [
    movement,
    { ...movement, id: 'dos', categoryId: 'super-viejo', cents: 1, method: 'cash', note: '' },
    { ...movement, id: 'tres', kind: 'income', categoryId: 'regalos-recibidos', cents: 10 ** 13 },
    { ...movement, id: 'cuatro', status: 'pending', recurringId: 'fijo-1', date: '2027-02-28' },
    { ...movement, id: 'cinco', status: 'skipped', origin: 'ENE27, fila 2', date: '2026-11-01' },
    // Su categoría ya no existe.
    { ...movement, id: 'seis', categoryId: 'borrada', note: '-' },
  ],
}
const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)
const sorted = ({ movements, categories, recurring }: Backup) => ({
  movements: movements.toSorted(byId),
  categories: categories.toSorted(byId),
  recurring: recurring.toSorted(byId),
})
const exported = async (data = backup) =>
  readWorkbook(await writeWorkbook(toSheets(data, '2027-01-20')))
const rowsOf = (sheets: Sheet[], name: string) =>
  sheets.find((sheet) => sheet.name === name)?.rows ?? []

it('exportar y restaurar no pierde ni cambia nada', async () => {
  const sheets = await exported()
  expect(isBackup(sheets)).toBe(true)
  const { backup: read, errors } = readBackup(sheets)
  expect(errors).toEqual([])
  expect(sorted(read)).toEqual(sorted(backup))
})

it('funciona sin ningún dato', async () => {
  const empty = { movements: [], categories: [], recurring: [] }
  expect(readBackup(await exported(empty))).toEqual({ backup: empty, errors: [] })
})

it('los resúmenes ya vienen calculados, y siguen un año más', async () => {
  const sheets = await exported()
  const summary = rowsOf(sheets, SHEETS.summary)
  expect(summary[0]).toEqual(['Mes', 'Ingresos', 'Gastos', 'Neto', 'Falta cobrar', 'Falta pagar'])
  expect(summary[1]).toEqual([toSerial('2026-11-01'), 0, 0, 0, 0, 0])
  expect(summary[3]?.slice(0, 3)).toEqual([toSerial('2027-01-01'), 10 ** 11, 25_001.01])
  expect(summary[4]?.[5]).toBe(12_500.5)
  expect(summary.at(-1)?.[0]).toBe(toSerial('2028-02-01'))

  const [names = [], , , january = []] = rowsOf(sheets, SHEETS.byCategory)
  expect(names.filter((name) => name === 'Supermercado')).toHaveLength(1)
  expect(january[names.indexOf('Supermercado')]).toBe(12_500.51)
})

describe('con cambios hechos a mano', () => {
  const withRow = async (cells: Cell[]) => {
    const sheets = await exported()
    rowsOf(sheets, SHEETS.movements).push(cells)
    return readBackup(sheets)
  }

  it('acepta una fila nueva con lo mínimo', async () => {
    const { backup: read, errors } = await withRow([
      toSerial('2027-01-09'),
      'gasto',
      'verduleria',
      undefined,
      99.9,
    ])
    expect(errors).toEqual([])
    expect(read.movements.at(-1)).toMatchObject({
      kind: 'expense',
      status: 'confirmed',
      cents: 9990,
      date: '2027-01-09',
      categoryId: 'verduleria',
      note: '',
      method: 'bank',
    })
    expect(read.movements.at(-1)?.id).toMatch(/^a-mano-/)
  })

  it('si se cambió el nombre de la categoría, vale el nombre', async () => {
    const sheets = await exported()
    const row = rowsOf(sheets, SHEETS.movements).find((cells) => cells.includes('uno')) ?? []
    row[2] = 'Kiosco'
    expect(readBackup(sheets).backup.movements.find(({ id }) => id === 'uno')?.categoryId).toBe(
      'kiosco',
    )
  })

  it.each([
    [['ayer', 'Gasto', 'Kiosco', '', 10], 'elegí una fecha'],
    [[toSerial('2027-01-09'), 'Gasto', 'Kiosko', '', 10], 'elegí una categoría'],
    [[toSerial('2027-01-09'), 'Gasto', 'Kiosco', '', -10], 'mayor a cero'],
    [[toSerial('2027-01-09'), 'Otro', 'Kiosco', '', 10], 'revisá el Tipo'],
  ])('explica en qué fila está el error: %j', async (cells, problem) => {
    const { errors } = await withRow(cells)
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain('Movimientos, fila 8')
    expect(errors[0]).toContain(problem)
  })

  it('rechaza códigos repetidos y columnas borradas', async () => {
    const sheets = await exported()
    const rows = rowsOf(sheets, SHEETS.movements)
    rows.push(rows[1] ?? [])
    expect(readBackup(sheets).errors).toEqual(['Movimientos: hay códigos repetidos.'])
    rows[0] = ['Fecha']
    expect(readBackup(sheets).errors[0]).toContain('faltan columnas')
  })
})
