// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { type SavedClosing, startingPoint } from '../control/closing.ts'
import { addMonths, monthOf, today } from '../shared/dates.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { SeveralMovements } from './SeveralMovements.tsx'
import { addMovements } from './store.ts'

/** Los meses cerrados. */
let closings: SavedClosing[] = []
beforeEach(() => {
  closings = []
})

vi.mock('../control/useClosings.ts', () => ({ useClosings: () => closings }))
vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('../control/store.ts', () => ({
  watchMatched: () => () => {},
  watchCheck: (_: string, onChange: (check: null) => void) => {
    onChange(null)
    return () => {}
  },
}))
vi.mock('../people/store.ts', () => ({
  watchDebts: (_: string, onChange: (debts: unknown[]) => void) => {
    onChange([])
    return () => {}
  },
}))
vi.mock('../tags/store.ts', () => ({
  watchTags: (_: string, onChange: (tags: unknown) => void) => {
    onChange([{ id: 'viaje', name: 'Viaje', archived: false }])
    return () => {}
  },
}))
vi.mock('./store.ts', () => ({
  addMovements: vi.fn(() => Promise.resolve()),
  downloadHistory: () => Promise.resolve(false),
  readHistory: () =>
    Promise.resolve([{ kind: 'expense', categoryId: 'delivery', note: 'pizza con amigos' }]),
  watchSince: (_: string, __: string, onChange: (movements: unknown) => void) => {
    onChange([])
    return () => {}
  },
}))
vi.mock('../categories/store.ts', () => ({
  watchCategories: (_: string, onChange: (categories: unknown) => void) => {
    onChange(starterCategories)
    return () => {}
  },
}))

let person = 0
function open(userId = `persona-${++person}`) {
  render(
    <MemoryRouter>
      <Notice />
      <SeveralMovements userId={userId} />
    </MemoryRouter>,
  )
  return userId
}

beforeEach(() => {
  vi.clearAllMocks()
  closeNotice()
})
afterEach(cleanup)

const { keyboard } = userEvent
const save = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name)
const notice = () => screen.getByRole('status').textContent
const choose = (row: number, name: string) =>
  userEvent.selectOptions(field(`Categoría, fila ${row}`), name)

it('se completa con el teclado, y cada fila hereda la fecha de la anterior', async () => {
  open()
  await userEvent.clear(field('Fecha, fila 1'))
  await userEvent.type(field('Fecha, fila 1'), '2026-12-20')
  await userEvent.type(field('Monto, fila 1'), '5.400{Tab}Café')
  await choose(1, 'Kiosco')
  await keyboard('{Enter}')
  expect(document.activeElement).toBe(field('Monto, fila 2'))
  expect(field('Fecha, fila 2').value).toBe('2026-12-20')

  await keyboard('950.000')
  await choose(2, 'Sueldo')
  await save()
  const saved = [...(vi.mocked(addMovements).mock.calls[0]?.[1].values() ?? [])]
  expect(saved).toMatchObject([
    { kind: 'expense', cents: 540_000, note: 'Café', date: '2026-12-20' },
    { kind: 'income', cents: 95_000_000, note: '', date: '2026-12-20' },
  ])
  expect(notice()).toBe('2 movimientos guardados')
  expect(field('Monto, fila 1').value).toBe('')
})

it('guarda las completas y deja la que tiene un error para corregir', async () => {
  open()
  await keyboard('9.800{Enter}32.000')
  await choose(2, 'Nafta')
  await save()
  expect(vi.mocked(addMovements).mock.calls[0]?.[1].size).toBe(1)
  expect(notice()).toBe('1 movimiento guardado · 1 fila para corregir')
  expect(field('Monto, fila 1').value).toBe('9.800')
  expect(screen.getByText('Elegí una categoría')).toBeDefined()
  await choose(1, 'Kiosco')
  expect(screen.queryByText('Elegí una categoría')).toBeNull()
})

it('sin nada escrito no guarda', async () => {
  open()
  await save()
  expect(addMovements).not.toHaveBeenCalled()
  expect(notice()).toBe('Completá al menos una fila.')
})

it('conserva lo escrito al salir y volver, solo para la misma persona', async () => {
  const userId = open()
  await keyboard('700')
  cleanup()
  open(userId)
  expect(field('Monto, fila 1').value).toBe('700')
  cleanup()
  open()
  expect(field('Monto, fila 1').value).toBe('')
})

it('si el servidor los rechaza, vuelven a la tabla', async () => {
  open()
  vi.mocked(addMovements).mockRejectedValueOnce(new Error('denied'))
  await keyboard('700')
  await choose(1, 'Kiosco')
  await save()
  expect(await screen.findByDisplayValue('700')).toBeDefined()
  expect(screen.getByText('No se pudieron guardar. Volvieron a la tabla.')).toBeDefined()
})

it('sugiere la categoría según la descripción, y respeta la que se eligió', async () => {
  open()
  await keyboard('18.000{Tab}pizz')
  await vi.waitFor(() => expect(field('Categoría, fila 1').value).toBe('delivery'))
  expect(screen.getByText('Sugerida')).toBeDefined()
  await choose(1, 'Salidas')
  expect(screen.queryByText('Sugerida')).toBeNull()
  await userEvent.type(field('Descripción, fila 1'), 'a')
  expect(field('Categoría, fila 1').value).toBe('salidas')
})

it('pone las etiquetas a todas las filas, y después empieza sin ninguna', async () => {
  open()
  await keyboard('700')
  await choose(1, 'Kiosco')
  await userEvent.click(screen.getByText('Etiquetar'))
  await userEvent.click(screen.getByRole('button', { name: 'Viaje' }))
  expect(screen.getByText('Se ponen a todas las filas.')).toBeDefined()
  await save()
  const saved = [...(vi.mocked(addMovements).mock.calls[0]?.[1].values() ?? [])]
  expect(saved).toMatchObject([{ cents: 70_000, tagIds: ['viaje'] }])
  expect(screen.queryByText('Se ponen a todas las filas.')).toBeNull()
})

it('muestra cómo queda el balance con las filas completas', async () => {
  closings = [{ ...startingPoint(0, 10_000_000), id: addMonths(monthOf(today()), -1) }]
  open()
  const totals = () =>
    [...document.querySelectorAll('dl > div')].map((one) => one.textContent?.replace(/\s/g, ' '))
  expect(totals()).toEqual([])
  await keyboard('30.000')
  await choose(1, 'Kiosco')
  await userEvent.click(field('Monto, fila 1'))
  await keyboard('{Enter}5.000')
  await choose(2, 'Sueldo')
  expect(totals()).toEqual([
    'Gastos$ 30.000',
    'Ingresos$ 5.000',
    'Al guardar, deberías tener$ 75.000',
  ])
})
