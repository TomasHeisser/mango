// @vitest-environment jsdom

import { describe, expect, it } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import type { SavedClosing } from '../control/closing.ts'
import type { StoredMovement } from '../data/store.ts'
import type { SavedDebt } from '../people/debts.ts'
import type { SavedPlan } from '../plans/plans.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { toSerial } from '../shared/serial.ts'
import { type Cell, readWorkbook, type Sheet } from '../xlsx/read.ts'
import { writeWorkbook } from '../xlsx/write.ts'
import { type Backup, COLUMNS, SHEETS } from './backup.ts'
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
    { ...internet, id: 'fijo-2', end: null, day: null, order: 2, paused: false, split: '' },
    { ...internet, id: 'fijo-3', order: 3, split: 'ana=1,beto=$500050' },
  ],
  movements: [
    movement,
    { ...movement, id: 'dos', categoryId: 'super-viejo', cents: 1, method: 'cash', note: '' },
    { ...movement, id: 'tres', kind: 'income', categoryId: 'regalos-recibidos', cents: 10 ** 13 },
    { ...movement, id: 'cuatro', status: 'pending', recurringId: 'fijo-1', date: '2027-02-28' },
    { ...movement, id: 'cinco', status: 'skipped', origin: 'ENE27, fila 2', date: '2026-11-01' },
    { ...movement, id: 'siete', cents: 0, others: 750 },
    {
      ...movement,
      id: 'ocho',
      status: 'pending',
      method: 'credit',
      purchasedOn: '2026-12-20',
      installment: 2,
      installments: 6,
      purchaseId: 'siete',
    },
    // Su categoría ya no existe.
    { ...movement, id: 'seis', categoryId: 'borrada', note: '-' },
  ],
  closings: [],
  people: [],
  debts: [],
  plans: [],
  dollars: [],
  tags: [],
}
const closing: SavedClosing = {
  id: '2027-01',
  opening: 9_000_000,
  cash: 1_050,
  bank: 9_000_000,
  people: -250_000,
  card: 100,
  ahead: -5_000,
  imported: false,
}
const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)
const sorted = (data: Backup) =>
  Object.fromEntries(
    Object.entries(data).map(([name, items]: [string, { id: string }[]]) => [
      name,
      items.toSorted(byId),
    ]),
  )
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

it('lee un respaldo anterior a dividir gastos y al crédito, y rechaza una cuota imposible', async () => {
  const sheets = await exported({ ...backup, movements: [movement] })
  const rows = rowsOf(sheets, SHEETS.movements)
  const at = COLUMNS.movements.indexOf('Parte de otros')
  const older = rows.map((row) => row.slice(0, at))
  const withMovements = (rows: Sheet['rows']) =>
    sheets.map((sheet) => (sheet.name === SHEETS.movements ? { ...sheet, rows } : sheet))
  expect(readBackup(withMovements(older))).toMatchObject({
    errors: [],
    backup: { movements: [movement] },
  })
  const wrong = rows.map((row, index) => (index === 1 ? [...row.slice(0, at + 2), 7, 6] : row))
  expect(readBackup(withMovements(wrong)).errors).toEqual([
    'Movimientos, fila 2: revisá la Parte de otros, la Fecha de compra, las Cuotas y los Dólares.',
  ])
})

it('funciona sin ningún dato', async () => {
  const empty = {
    movements: [],
    categories: [],
    recurring: [],
    closings: [],
    people: [],
    debts: [],
    plans: [],
    dollars: [],
    tags: [],
  }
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

describe('los cierres', () => {
  const withClosings = {
    ...backup,
    closings: [closing, { ...closing, id: '2026-11', imported: true }],
  }

  it('se restauran, con la diferencia ya calculada', async () => {
    const sheets = await exported(withClosings)
    expect(sorted(readBackup(sheets).backup)).toEqual(sorted(withClosings))
    const [, first, second] = rowsOf(sheets, SHEETS.closings)
    expect(first?.[0]).toBe(toSerial('2026-11-01'))
    // En enero entraron 100.000 millones y salieron 25.001,01.
    const expected = 90_000 + 10 ** 11 - 25_001.01
    expect(second?.slice(8)).toEqual([expected, 87_559.5, expect.closeTo(87_559.5 - expected, 2)])
  })

  it('un respaldo anterior, sin esa hoja, se sigue pudiendo leer', async () => {
    const sheets = (await exported(withClosings)).filter(({ name }) => name !== SHEETS.closings)
    expect(readBackup(sheets)).toMatchObject({ errors: [], backup: { closings: [] } })
  })

  it('explica en qué fila está el error', async () => {
    const sheets = await exported(withClosings)
    const rows = rowsOf(sheets, SHEETS.closings)
    rows.push(['enero', 1], [toSerial('2027-02-01'), 'mil'], [...(rows[1] ?? [])])
    expect(readBackup(sheets).errors).toEqual([
      'Cierres, fila 4: revisá el Mes y los montos.',
      'Cierres, fila 5: revisá el Mes y los montos.',
      'Cierres: hay meses repetidos.',
    ])
  })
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
    expect(errors[0]).toContain('Movimientos, fila 10')
    expect(errors[0]).toContain(problem)
  })

  it('rechaza lo que el servidor no aceptaría, antes de restaurar nada', async () => {
    const sheets = await exported()
    const change = (name: string, column: string, cell: Cell) => {
      const [header = [], first = []] = rowsOf(sheets, name)
      first[header.indexOf(column)] = cell
    }
    change(SHEETS.categories, 'Nombre', 'a'.repeat(41))
    change(SHEETS.recurring, 'Medio', 'Crédito')
    change(SHEETS.recurring, 'Orden', 1.5)
    change(SHEETS.movements, 'Fijo', 'a'.repeat(65))
    expect(readBackup(sheets).errors).toEqual([
      'Categorías, fila 2: Mango no puede guardar Nombre.',
      'Fijos, fila 2: Mango no puede guardar Medio, Orden.',
      'Movimientos, fila 2: Mango no puede guardar Fijo.',
    ])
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

describe('las personas y sus deudas', () => {
  const debt: SavedDebt = {
    id: 'd1',
    personId: 'p1',
    cents: 500_050,
    date: '2026-12-20',
    note: 'Pizza',
    movementId: 'uno',
  }
  const withDebts: Backup = {
    ...backup,
    people: [
      { id: 'p1', name: 'Ana', phone: '5491155551234', partnerId: 'p2' },
      { id: 'p2', name: 'Beto', partnerId: 'p1' },
    ],
    debts: [
      debt,
      { ...debt, id: 'd2', cents: -100_000, note: '' },
      { ...debt, id: 'd3', cents: 900, closedOn: '2026-12-22', method: 'cash' },
      { id: 'd4', personId: 'p2', cents: -700, date: '2027-01-02', note: 'Entrada' },
    ],
  }

  it('se restauran, con el neto de cada una sin contar lo cerrado', async () => {
    const sheets = await exported(withDebts)
    const { backup: read, errors } = readBackup(sheets)
    expect(errors).toEqual([])
    expect(sorted(read)).toEqual(sorted(withDebts))
    expect(rowsOf(sheets, SHEETS.people).map(([name, net]) => [name, net])).toEqual([
      ['Nombre', 'Neto'],
      ['Ana', 4_000.5],
      ['Beto', -7],
    ])
  })

  it('un respaldo anterior, sin esas hojas, se sigue pudiendo leer', async () => {
    const added: string[] = [SHEETS.people, SHEETS.debts]
    const sheets = (await exported(withDebts)).filter(({ name }) => !added.includes(name))
    expect(readBackup(sheets)).toMatchObject({ errors: [], backup: { people: [], debts: [] } })
  })

  it('uno anterior, sin por dónde entró cada pago, también', async () => {
    const old = (await exported(withDebts)).map((sheet) =>
      sheet.name === SHEETS.debts
        ? { ...sheet, rows: sheet.rows.map((row) => row.slice(0, 8)) }
        : sheet,
    )
    const { backup: read, errors } = readBackup(old)
    expect(errors).toEqual([])
    expect(read.debts).toHaveLength(4)
    expect(read.debts.some((one) => 'method' in one)).toBe(false)
  })

  it('uno anterior, sin WhatsApp ni con quién paga cada una, también', async () => {
    const sheets = await exported(withDebts)
    const old = sheets.map((sheet) =>
      sheet.name === SHEETS.people
        ? { ...sheet, rows: sheet.rows.map((row) => row.slice(0, 3)) }
        : sheet,
    )
    const { backup: read, errors } = readBackup(old)
    expect(errors).toEqual([])
    expect(read.people).toEqual([
      { id: 'p1', name: 'Ana' },
      { id: 'p2', name: 'Beto' },
    ])
  })

  it('avisa si alguien paga junto con una persona que no está, o consigo misma', async () => {
    const sheets = await exported(withDebts)
    const [, ana = [], beto = []] = rowsOf(sheets, SHEETS.people)
    ana[4] = 'Carla'
    beto[4] = 'beto'
    expect(readBackup(sheets).errors).toEqual([
      'Personas, fila 2: revisá Paga junto con.',
      'Personas, fila 3: revisá Paga junto con.',
    ])
  })

  it('en una fila a mano alcanza con el nombre, y explica lo que no entiende', async () => {
    const sheets = await exported(withDebts)
    rowsOf(sheets, SHEETS.debts).push(
      [toSerial('2027-01-05'), 'beto', 'A mano', 10],
      [toSerial('2027-01-05'), 'Carla', '', 10],
      [toSerial('2027-01-05'), 'Ana', '', 0],
    )
    const { backup: read, errors } = readBackup(sheets)
    expect(read.debts.at(-1)).toMatchObject({ personId: 'p2', cents: 1_000, note: 'A mano' })
    expect(errors).toEqual([
      'Deudas, fila 7: revisá la Persona, las fechas, el Monto y el Medio del pago.',
      'Deudas, fila 8: revisá la Persona, las fechas, el Monto y el Medio del pago.',
    ])
  })
})

describe('los planes y los dólares', () => {
  const plan: SavedPlan = {
    id: 'bici',
    name: 'Bicicleta',
    total: 50_000,
    currency: 'USD',
    categoryId: 'deudas',
  }
  const withPlans: Backup = {
    ...backup,
    movements: [
      { ...movement, planId: 'bici', usd: 10_050 },
      { ...movement, id: 'compra', categoryId: 'dolares', usd: 30_000 },
      { ...movement, id: 'pago', planId: 'tele' },
    ],
    plans: [plan, { ...plan, id: 'tele', name: 'Tele', total: 9_000_000, currency: 'ARS' }],
    dollars: [
      { id: 'antes', date: '2026-12-01', usd: 20_000, note: 'Los que ya tenía' },
      { id: 'entrega', date: '2026-12-20', usd: -5_000, note: '', planId: 'bici' },
    ],
  }

  it('se restauran, con lo pagado y lo que falta de cada plan', async () => {
    const sheets = await exported(withPlans)
    const { backup: read, errors } = readBackup(sheets)
    expect(errors).toEqual([])
    expect(sorted(read)).toEqual(sorted(withPlans))
    expect(rowsOf(sheets, SHEETS.plans).map((row) => row.slice(2, 5))).toEqual([
      ['Total', 'Pagado', 'Falta'],
      [500, 150.5, 349.5],
      [90_000, 12_500.5, 77_499.5],
    ])
  })

  it('un respaldo anterior, sin esas hojas ni columnas, se sigue pudiendo leer', async () => {
    const added: string[] = [SHEETS.plans, SHEETS.dollars]
    const at = COLUMNS.movements.indexOf('Dólares')
    const sheets = (await exported())
      .filter(({ name }) => !added.includes(name))
      .map((sheet) =>
        sheet.name === SHEETS.movements
          ? { ...sheet, rows: sheet.rows.map((row) => row.slice(0, at)) }
          : sheet,
      )
    const { backup: read, errors } = readBackup(sheets)
    expect(errors).toEqual([])
    expect(sorted(read)).toEqual(sorted(backup))
  })

  it('explica en qué fila está el error', async () => {
    const sheets = await exported(withPlans)
    rowsOf(sheets, SHEETS.plans).push(['Auto', 'Euros', 10])
    rowsOf(sheets, SHEETS.dollars).push(['ayer', 10])
    expect(readBackup(sheets).errors).toEqual([
      'Planes, fila 4: revisá los datos y el Código.',
      'Dólares, fila 4: revisá la Fecha y los Dólares.',
    ])
  })
})

describe('las etiquetas', () => {
  const withTags: Backup = {
    ...backup,
    movements: [
      { ...movement, tagIds: ['viaje', 'cumple'] },
      { ...movement, id: 'dos', tagIds: ['cumple'] },
      { ...movement, id: 'tres' },
    ],
    tags: [
      { id: 'viaje', name: 'Viaje a la costa', archived: false },
      { id: 'cumple', name: 'Cumpleaños', archived: true },
    ],
  }
  const at = COLUMNS.movements.indexOf('Etiquetas')

  it('se restauran, y cada movimiento muestra sus nombres', async () => {
    const sheets = await exported(withTags)
    const { backup: read, errors } = readBackup(sheets)
    expect(errors).toEqual([])
    expect(sorted(read)).toEqual(sorted(withTags))
    expect(rowsOf(sheets, SHEETS.movements).map((row) => row[at])).toEqual([
      'Etiquetas',
      'Viaje a la costa, Cumpleaños',
      'Cumpleaños',
      undefined,
    ])
  })

  it('un respaldo anterior, sin esa hoja ni esas columnas, se sigue pudiendo leer', async () => {
    const sheets = (await exported())
      .filter(({ name }) => name !== SHEETS.tags)
      .map((sheet) =>
        sheet.name === SHEETS.movements
          ? { ...sheet, rows: sheet.rows.map((row) => row.slice(0, at)) }
          : sheet,
      )
    const { backup: read, errors } = readBackup(sheets)
    expect(errors).toEqual([])
    expect(sorted(read)).toEqual(sorted(backup))
  })

  it('valen los nombres escritos a mano, y avisa si alguno no existe', async () => {
    const sheets = await exported(withTags)
    const [, first = [], second = [], third = []] = rowsOf(sheets, SHEETS.movements)
    first[at] = undefined
    second[at] = ' viaje a la costa ,cumpleanos'
    third[at] = 'Mudanza'
    const { backup: read, errors } = readBackup(sheets)
    expect(read.movements[0]).not.toHaveProperty('tagIds')
    expect(read.movements[1]?.tagIds).toEqual(['viaje', 'cumple'])
    expect(errors).toEqual([
      'Movimientos, fila 4: revisá que sus Etiquetas estén en la hoja Etiquetas.',
    ])
  })
})
