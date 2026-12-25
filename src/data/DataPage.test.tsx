// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { type Cell, readWorkbook, toSerial } from '../xlsx/read.ts'
import { BadFile } from '../xlsx/zip.ts'
import { DataPage } from './DataPage.tsx'
import { readMovementIds, replaceMovements } from './store.ts'

vi.mock('../categories/useCategories.ts', () => ({ useCategories: () => starterCategories }))
vi.mock('../xlsx/read.ts', async (original) => ({
  ...(await original<object>()),
  readWorkbook: vi.fn(),
}))
vi.mock('./store.ts', () => ({ readMovementIds: vi.fn(), replaceMovements: vi.fn() }))

const day = toSerial('2027-01-05')
const rows = (total: number): Cell[][] => [
  ['FECHA', 'CATEGORIA', 'DESCRIPCION', 'GASTO', 'INGRESO', 'GASTOS TOTALES', total],
  [day, 'Luz', '', 10, undefined, 'INGRESOS TOTALES', 0],
  [day, 'Compra', 'regla', 20],
  [day, 'Compra', 'goma', 30],
]

async function open(total = 60) {
  vi.mocked(readWorkbook).mockResolvedValue([{ name: 'ENE27', rows: rows(total) }])
  render(
    <MemoryRouter>
      <DataPage userId="ana" />
    </MemoryRouter>,
  )
  await userEvent.upload(screen.getByLabelText('Elegir archivo'), new File(['x'], 'copia.xlsx'))
}

beforeEach(() => {
  vi.mocked(readMovementIds).mockResolvedValue([])
  vi.mocked(replaceMovements).mockReset().mockResolvedValue()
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
})

it('avisa qué se reemplaza y qué no se toca', async () => {
  vi.mocked(readMovementIds).mockResolvedValue(['planilla-1', 'planilla-2', 'propio'])
  await open()
  expect(await screen.findByText(/Se reemplazan 2 movimientos/)).toBeDefined()
  expect(screen.getByText(/1 movimiento cargado en Mango: no se toca/)).toBeDefined()
  expect(screen.getByRole('button', { name: 'Reemplazar e importar' })).toBeDefined()
})

it('si los totales no coinciden, no deja importar', async () => {
  await open(61)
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

  vi.mocked(readWorkbook).mockResolvedValue([])
  vi.mocked(readMovementIds).mockRejectedValue(new Error('sin conexión'))
  await userEvent.upload(input, new File(['y'], 'otra.xlsx'))
  expect(await screen.findByText(/hace falta conexión/)).toBeDefined()
})
