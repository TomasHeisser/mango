import { expect, it } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { toSerial } from '../shared/serial.ts'
import type { Cell, Sheet } from '../xlsx/read.ts'

import { findCategory, findDoubts, monthOfSheet, readHistory } from './history.ts'

const HEADER = ['FECHA', 'CATEGORIA', 'DESCRIPCION', 'GASTO', 'INGRESO']
const day = (text: string) => toSerial(text)

/** Una hoja con sus totales al costado, como en la planilla. */
function sheet(name: string, rows: Cell[][], expenses: number, income = 0): Sheet {
  const totals = [
    ['GASTOS TOTALES', expenses],
    ['INGRESOS TOTALES', income],
  ]
  const all = [HEADER, ...rows]
  while (all.length < 3) all.push([])
  return {
    name,
    rows: all.map((cells, index) => {
      const total = totals[index - 1]
      return total ? [...Array.from({ length: 6 }, (_, at) => cells[at]), ...total] : cells
    }),
  }
}

it('reconoce el mes de una hoja', () => {
  expect(monthOfSheet('DIC26')).toBe('2026-12')
  expect(monthOfSheet('SET/26')).toBe('2026-09')
  expect(monthOfSheet('Sep 2025')).toBe('2025-09')
  expect(monthOfSheet('CONFIG')).toBeUndefined()
  expect(monthOfSheet('Hoja26')).toBeUndefined()
})

it('lee cada fila con su fecha, su monto y de dónde salió', () => {
  const { entries, months, errors } = readHistory([
    sheet('ENE27', [[day('2027-01-05'), 'Super', '-', 1500.5]], 1500.5),
  ])
  expect(errors).toEqual([])
  expect(months).toEqual([{ month: '2027-01', expense: 150_050, income: 0 }])
  expect(entries).toMatchObject([
    {
      id: 'planilla-2027-01-2',
      category: 'Super',
      isDateFixed: false,
      movement: {
        kind: 'expense',
        status: 'confirmed',
        cents: 150_050,
        date: '2027-01-05',
        note: '',
        origin: 'ENE27, fila 2 · categoría Super',
      },
    },
  ])
})

it('corrige la fecha de otro mes, conserva la original y completa la que falta', () => {
  const { entries } = readHistory([
    sheet(
      'FEB27',
      [
        [day('2027-01-31'), 'Luz', 'enero', 10],
        [undefined, 'Agua', undefined, 20],
      ],
      30,
    ),
  ])
  expect(entries.map(({ movement }) => movement.date)).toEqual(['2027-02-28', '2027-02-28'])
  expect(entries.every(({ isDateFixed }) => isDateFixed)).toBe(true)
  expect(entries[0]?.movement.origin).toContain('fecha 31 ene 2027')
})

it('una precarga queda pendiente en el mes abierto, y en los anteriores suma como estaba', () => {
  const both = [day('2027-01-10'), 'Reintegro', 'cena', 40, 40]
  const { entries } = readHistory([
    sheet('ENE27', [both, [day('2027-01-11'), 'Reintegro', '', undefined, 5]], 40, 45),
    sheet('FEB27', [both, [day('2027-02-03'), 'Celular', '', 70, 70]], 110, 110),
  ])
  const seen = entries.map(({ movement: { kind, status, cents } }) => [kind, status, cents / 100])
  expect(seen).toEqual([
    ['expense', 'confirmed', 40],
    ['income', 'confirmed', 40],
    ['income', 'confirmed', 5],
    ['income', 'pending', 40],
    ['expense', 'pending', 70],
  ])
  expect(new Set(entries.map(({ id }) => id)).size).toBe(entries.length)
})

it('trae el control de cada mes, salvo el del último, que sigue abierto', () => {
  const withControl = (name: string, balances: [string, number][]) => {
    const month = sheet(name, [[undefined, 'Luz', 'banco', 10]], 10)
    balances.forEach(([label, amount], index) => {
      month.rows[index + 3] = [...Array.from({ length: 6 }, () => undefined), label, amount]
    })
    return month
  }
  const balances: [string, number][] = [
    ['AHORROS', 100.5],
    ['EFECTIVO', 0],
    ['BANCO', 60],
    ['DEUDA', -5],
  ]
  const { closings, errors } = readHistory([
    withControl('NOV26', balances.slice(0, 1)),
    withControl('DIC26', balances),
    withControl('ENE27', balances),
  ])
  expect(errors).toEqual([])
  expect(closings).toEqual([
    {
      id: '2026-12',
      opening: 10_050,
      cash: 0,
      bank: 6_000,
      people: -500,
      card: 0,
      ahead: 0,
      imported: true,
    },
  ])
})

it('saltea las filas sin monto, y no importa si algo no coincide', () => {
  const rows = [
    [day('2027-01-05'), 'Gimnasio', '-'],
    [day('2027-01-05'), 'Luz', '', 0],
    [day('2027-01-05'), 'Agua', '', 30],
  ]
  expect(readHistory([sheet('ENE27', rows, 30)])).toMatchObject({ skipped: 2, errors: [] })
  expect(readHistory([sheet('ENE27', rows, 31)]).errors).toEqual([
    'ENE27: la suma de las filas no coincide con GASTOS TOTALES.',
  ])
  expect(readHistory([sheet('ENE27', [[1, 'Luz', '', 'diez']], 0)]).errors[0]).toContain('fila 2')
  expect(readHistory([{ name: 'ENE27', rows: [['Otra']] }]).errors[0]).toContain('faltan columnas')
  expect(readHistory([]).errors).toHaveLength(1)
})

it('encuentra las fechas aunque su título esté pisado', () => {
  const january = sheet('ENE27', [[day('2027-01-05'), 'Luz', '', 10]], 10)
  january.rows[0] = ['fe', ...HEADER.slice(1)]
  expect(readHistory([january])).toMatchObject({
    errors: [],
    entries: [{ movement: { date: '2027-01-05' }, isDateFixed: false }],
  })
})

it('busca la categoría por nombre o equivalencia, y junta las que hay que elegir', () => {
  const history = readHistory([
    sheet(
      'ENE27',
      [
        [day('2027-01-05'), 'Verduleria', '', 1],
        [day('2027-01-05'), 'Compra', 'Zapatillas azules', 2],
        [day('2027-01-05'), 'Compra', 'regla', 3],
        [day('2027-01-05'), 'compra', 'goma', 4],
        [day('2027-01-05'), 'Venta', 'mesa', undefined, 5],
        [day('2027-01-05'), 'Venta', 'envío', 6],
        [day('2027-01-05'), 'Luz', '', 7],
      ],
      23,
      5,
    ),
    {
      name: 'Equivalencias',
      rows: [
        ['Antes', 'Si la descripción dice', 'Ahora'],
        ['Compra', 'zapatillas', 'Ropa'],
        ['Venta', undefined, 'Ventas'],
        ['Venta', undefined, 'Compras varias'],
        ['Luz', undefined, 'Preguntar'],
      ],
    },
  ])
  const found = history.entries.map((entry) =>
    findCategory(entry, starterCategories, history.equivalences),
  )
  expect(found.slice(0, 5)).toEqual(['verduleria', 'ropa', undefined, undefined, 'ventas'])
  expect(found.slice(5)).toEqual(['compras-varias', undefined])
  expect(findDoubts(history, starterCategories)).toMatchObject([
    { category: 'Compra', kind: 'expense', entries: [{}, {}] },
    { category: 'Luz', kind: 'expense', entries: [{}] },
  ])
})
