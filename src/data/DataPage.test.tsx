// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { toSheets } from '../backup/write.ts'
import { starterCategories } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { Notice } from '../shared/Notice.tsx'
import { toSerial } from '../shared/serial.ts'
import { type Cell, readWorkbook } from '../xlsx/read.ts'
import type { OutSheet } from '../xlsx/write.ts'
import { BadFile } from '../xlsx/zip.ts'
import { DataPage } from './DataPage.tsx'
import { downloadBackup } from './download.ts'
import {
  CannotRestore,
  correctCategories,
  createCategories,
  importClosings,
  readMovementCategories,
  replaceMovements,
  restoreBackup,
} from './store.ts'

vi.mock('../categories/useCategories.ts', () => ({ useCategories: vi.fn() }))
vi.mock('../xlsx/read.ts', async (original) => ({
  ...(await original<object>()),
  readWorkbook: vi.fn(),
}))
vi.mock('./store.ts', () => ({
  correctCategories: vi.fn(async () => {}),
  createCategories: vi.fn(async () => {}),
  importClosings: vi.fn(),
  readMovementCategories: vi.fn(),
  replaceMovements: vi.fn(),
  restoreBackup: vi.fn(),
  CannotRestore: class extends Error {},
}))
vi.mock('./download.ts', () => ({ downloadBackup: vi.fn() }))

const day = toSerial('2027-01-05')
const rows = (total: number): Cell[][] => [
  ['FECHA', 'CATEGORIA', 'DESCRIPCION', 'GASTO', 'INGRESO', 'GASTOS TOTALES', total],
  [day, 'Luz', '', 10, undefined, 'INGRESOS TOTALES', 0],
  [day, 'Compra', 'regla', 20],
  [day, 'Compra', 'goma', 30],
]

const history = (total = 60) => [{ name: 'ENE27', rows: rows(total) }]
const backup = () =>
  readableSheets(
    toSheets(
      {
        movements: [],
        categories: starterCategories,
        recurring: [],
        closings: [],
        people: [],
        debts: [],
        plans: [],
        dollars: [],
        tags: [],
      },
      '2027-01-20',
    ),
  )
/** Lo que se leería del archivo. */
const readableSheets = (sheets: OutSheet[]) =>
  sheets.map(({ name, rows }) => ({ name, rows: rows as Cell[][] }))

async function open(sheets = history()) {
  vi.mocked(readWorkbook).mockResolvedValue(sheets)
  render(
    <MemoryRouter>
      <DataPage userId="ana" />
    </MemoryRouter>,
  )
  await userEvent.upload(screen.getByLabelText('Elegir archivo'), new File(['x'], 'copia.xlsx'))
}

beforeEach(() => {
  localStorage.clear()
  vi.mocked(useCategories).mockReturnValue(starterCategories)
  vi.mocked(readMovementCategories).mockResolvedValue(new Map())
  vi.mocked(replaceMovements).mockReset().mockResolvedValue()
  vi.mocked(restoreBackup).mockReset().mockResolvedValue()
  vi.mocked(downloadBackup).mockReset().mockResolvedValue(true)
})
afterEach(cleanup)

it('muestra qué se importa, pide las categorías que faltan y recién ahí guarda', async () => {
  await open()
  expect(await screen.findByRole('heading', { name: '3 movimientos' })).toBeDefined()
  await userEvent.click(screen.getByRole('button', { name: 'Importar' }))
  expect(screen.getByText('Elegí una categoría')).toBeDefined()
  expect(replaceMovements).not.toHaveBeenCalled()

  await userEvent.selectOptions(screen.getByLabelText('Compra · 2 gastos'), 'Compras varias')
  await userEvent.selectOptions(screen.getByLabelText(/Categoría de regla/), 'Estudio')
  await userEvent.click(screen.getByRole('button', { name: 'Importar' }))
  const [userId, movements] = vi.mocked(replaceMovements).mock.calls[0] ?? []
  expect(userId).toBe('ana')
  expect(movements?.map(({ categoryId, cents }) => [categoryId, cents])).toEqual([
    ['luz', 1000],
    ['estudio', 2000],
    ['compras-varias', 3000],
  ])
  expect(importClosings).toHaveBeenCalledWith('ana', [])
})

it('avisa qué se reemplaza y qué no se toca', async () => {
  vi.mocked(readMovementCategories).mockResolvedValue(
    new Map([
      ['planilla-1', 'luz'],
      ['planilla-2', 'luz'],
      ['propio', 'luz'],
    ]),
  )
  await open()
  await userEvent.click(await screen.findByRole('button', { name: 'Ver qué se reemplaza' }))
  expect(await screen.findByText(/Se reemplazan 2 movimientos/)).toBeDefined()
  expect(screen.getByText(/1 movimiento cargado en Mango: no se toca/)).toBeDefined()

  // No se puede reemplazar sin haber guardado antes lo actual.
  const replace = screen.getByRole<HTMLButtonElement>('button', { name: 'Reemplazar e importar' })
  expect(replace.disabled).toBe(true)
  vi.mocked(downloadBackup).mockResolvedValueOnce(false)
  await userEvent.click(screen.getByRole('button', { name: 'Descargar lo actual' }))
  expect(replace.disabled).toBe(true)
  await userEvent.click(screen.getByRole('button', { name: 'Descargar lo actual' }))
  expect(replace.disabled).toBe(false)
})

it('con lo ya importado, corrige solo las categorías elegidas y se puede deshacer', async () => {
  const everything = starterCategories.filter(({ id }) => id !== 'articulos-deportivos')
  vi.mocked(useCategories).mockReturnValue(everything)
  vi.mocked(readMovementCategories).mockResolvedValue(
    new Map([
      ['planilla-2027-01-2', 'luz'],
      ['planilla-2027-01-3', 'padel'],
      ['planilla-2027-01-4', 'padel'],
      ['propio', 'padel'],
    ]),
  )
  const equivalences: Cell[][] = [
    ['Antes', 'Si la descripción dice', 'Ahora'],
    ['Compra', undefined, 'Artículos deportivos'],
  ]
  await open([...history(), { name: 'Equivalencias', rows: equivalences }])

  await userEvent.click(await screen.findByRole('checkbox', { name: /goma/ }))
  expect(screen.getAllByText(/Pádel → Artículos deportivos/)).toHaveLength(2)
  await userEvent.click(screen.getByRole('button', { name: 'Corregir 1 categoría' }))
  expect(vi.mocked(createCategories).mock.lastCall?.[1]).toMatchObject([
    { id: 'articulos-deportivos', group: 'compras' },
  ])
  const chosen = new Map([['planilla-2027-01-3', 'articulos-deportivos']])
  expect(correctCategories).toHaveBeenLastCalledWith('ana', chosen)
  expect(replaceMovements).not.toHaveBeenCalled()

  render(<Notice />)
  await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
  const before = new Map([['planilla-2027-01-3', 'padel']])
  expect(correctCategories).toHaveBeenLastCalledWith('ana', before)
})

it('si los totales no coinciden, no deja importar', async () => {
  await open(history(61))
  const problems = await screen.findByRole('list')
  expect(within(problems).getByText(/no coincide con GASTOS TOTALES/)).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Importar' })).toBeNull()
})

it('explica si el archivo no sirve o si falta conexión', async () => {
  await open()
  cleanup()
  vi.mocked(readWorkbook).mockRejectedValue(new BadFile('El archivo está dañado'))
  render(
    <MemoryRouter>
      <DataPage userId="ana" />
    </MemoryRouter>,
  )
  const input = screen.getByLabelText('Elegir archivo')
  await userEvent.upload(input, new File(['x'], 'copia.xlsx'))
  expect(await screen.findByText('El archivo está dañado. Elegí un archivo .xlsx.')).toBeDefined()

  vi.mocked(readWorkbook).mockResolvedValue(history())
  vi.mocked(readMovementCategories).mockRejectedValue(new Error('sin conexión'))
  await userEvent.upload(input, new File(['y'], 'otra.xlsx'))
  expect(await screen.findByText(/hace falta conexión/)).toBeDefined()
})

it('restaura un respaldo solo después de descargar lo actual', async () => {
  vi.mocked(readMovementCategories).mockResolvedValue(new Map([['propio', 'luz']]))
  await open(backup())
  expect(await screen.findByText(/Tiene 0 movimientos, 47 categorías y 0 fijos/)).toBeDefined()
  await userEvent.click(screen.getByRole('button', { name: 'Reemplazar todo' }))
  expect(restoreBackup).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('button', { name: 'Descargar lo actual' }))
  await userEvent.click(screen.getByRole('button', { name: 'Reemplazar todo' }))
  expect(vi.mocked(restoreBackup).mock.calls[0]?.[1].categories).toHaveLength(47)
})

it('si no hay nada cargado, restaura directo', async () => {
  await open(backup())
  await userEvent.click(await screen.findByRole('button', { name: 'Restaurar' }))
  expect(restoreBackup).toHaveBeenCalledOnce()
})

it('si no se puede restaurar, dice por qué', async () => {
  vi.mocked(restoreBackup).mockRejectedValueOnce(new CannotRestore('No se cambió nada.'))
  render(<Notice />)
  await open(backup())
  await userEvent.click(await screen.findByRole('button', { name: 'Restaurar' }))
  expect(await screen.findByText('No se cambió nada.')).toBeDefined()
})

it('no restaura un respaldo con errores', async () => {
  const sheets = backup()
  sheets.find(({ name }) => name === 'Movimientos')?.rows.push(['ayer'])
  await open(sheets)
  expect(await screen.findByText(/Movimientos, fila 2/)).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Restaurar' })).toBeNull()
})

it('recuerda descargar una copia, y después dice de cuándo es', async () => {
  render(
    <MemoryRouter>
      <DataPage userId="ana" />
    </MemoryRouter>,
  )
  const button = screen.getByRole('button', { name: 'Descargar en Excel' })
  expect(screen.getByText(/^Conviene descargar una copia por mes/)).toBeDefined()

  // En el teléfono se puede cancelar: no cuenta como descargada.
  vi.mocked(downloadBackup).mockResolvedValueOnce(false)
  await userEvent.click(button)
  expect(screen.getByText(/^Conviene descargar una copia por mes/)).toBeDefined()

  await userEvent.click(button)
  expect(screen.getByText(/^Última copia desde este dispositivo/)).toBeDefined()
})
