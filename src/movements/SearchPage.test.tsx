// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import type { SavedDebt } from '../people/debts.ts'
import { today } from '../shared/dates.ts'
import { Notice } from '../shared/Notice.tsx'
import { EditMovement } from './EditMovement.tsx'
import { SearchPage } from './SearchPage.tsx'
import { filtersFor, noFilters } from './search.ts'
import { type SavedMovement, updateMovements, watchAll, watchMonth } from './store.ts'

/** Los meses cerrados. */
let closings: { id: string }[] = []
let debts: SavedDebt[] = []
beforeEach(() => {
  debts = []
  closings = []
})

vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('../people/usePeople.ts', () => ({
  useDebts: () => debts,
  usePeople: () => [
    { id: 'x', name: 'Beto' },
    { id: 'y', name: 'Carla' },
  ],
}))
vi.mock('../tags/store.ts', () => ({
  watchTags: (_: string, onChange: (tags: unknown) => void) => {
    onChange([
      { id: 'viaje', name: 'Viaje', archived: false },
      { id: 'mudanza', name: 'Mudanza', archived: true },
    ])
    return () => {}
  },
}))
vi.mock('../recurring/useRecurring.ts', () => ({ useRecurring: () => [] }))
vi.mock('../control/useClosings.ts', () => ({ useClosings: () => closings }))
vi.mock('./store.ts', () => ({
  countUses: () => Promise.resolve(new Map()),
  watchAll: vi.fn(),
  watchMonth: vi.fn(),
  updateMovement: vi.fn(() => Promise.resolve()),
  updateMovements: vi.fn(() => Promise.resolve()),
}))
vi.mock('../categories/store.ts', () => ({
  watchCategories: (_: string, onChange: (categories: unknown) => void) => {
    onChange(starterCategories)
    return () => {}
  },
}))

const pizza: SavedMovement = {
  id: 'pizza',
  kind: 'expense',
  status: 'confirmed',
  cents: 1_800_000,
  date: '2026-12-20',
  categoryId: 'delivery',
  note: 'Pizza',
  method: 'bank',
  createdAt: 2,
  unsynced: false,
}
const all: SavedMovement[] = [
  pizza,
  { ...pizza, id: 'cafe', note: 'Café', categoryId: 'kiosco', method: 'cash', cents: 320_000 },
  { ...pizza, id: 'luz', note: 'Luz', categoryId: 'luz', status: 'pending', cents: 500_000 },
  { ...pizza, id: 'sueldo', note: '', categoryId: 'sueldo', kind: 'income', date: '2024-03-01' },
]

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})
afterEach(cleanup)

/** Sin `state`, empieza como al entrar desde la barra de direcciones. */
async function open(movements = all, fromServer = true, state: unknown = { filters: noFilters }) {
  vi.mocked(watchAll).mockImplementation((_, onChange) => {
    onChange(movements, fromServer)
    return () => {}
  })
  vi.mocked(watchMonth).mockImplementation((_, __, onChange) => {
    onChange(movements, true)
    return () => {}
  })
  render(
    <MemoryRouter>
      <Notice />
      <Routes>
        <Route
          path="/"
          element={
            <Link to="/movimientos/buscar" state={state}>
              Buscar
            </Link>
          }
        />
        <Route path="/movimientos/buscar" element={<SearchPage userId="ana" />} />
        <Route path="/movimientos/:id" element={<EditMovement userId="ana" />} />
      </Routes>
    </MemoryRouter>,
  )
  await userEvent.click(screen.getByRole('link', { name: 'Buscar' }))
}

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const results = () => screen.queryAllByRole('listitem').map(({ textContent }) => textContent)
// El primero es el lugar de los avisos.
const status = () => screen.getAllByRole('status').at(-1)?.textContent
const textBox = () => screen.getByLabelText<HTMLInputElement>('Descripción, categoría o etiqueta')

/** Lo mínimo para ver resultados, sin dejar ninguno afuera. */
const showAll = () => userEvent.type(screen.getByLabelText('Monto desde'), '1')

it('no muestra nada hasta que algo acote la búsqueda', async () => {
  await open()
  expect(results()).toHaveLength(0)
  expect(screen.queryByText(/resultados/)).toBeNull()
  // Gastos y Banco siguen siendo casi todo.
  await click('Gastos')
  await click('Banco')
  await userEvent.type(textBox(), 'p')
  expect(results()).toHaveLength(0)
  expect(screen.getByText('Categorías más usadas')).toBeDefined()
  await userEvent.type(textBox(), 'i')
  expect(results()).toEqual([expect.stringContaining('Pizza')])
  expect(screen.queryByText('Categorías más usadas')).toBeNull()
})

it('muestra el día, y suma los pendientes aparte', async () => {
  await open()
  await showAll()
  expect(results()).toHaveLength(4)
  expect(results()[0]).toMatch(/^Pizza−\$\s18\.000Delivery$/)
  expect(screen.getAllByRole('heading', { level: 3 })[0]?.textContent).toBe(
    'Domingo, 20 de diciembre',
  )
  expect(status()).toMatch(/4 resultados · Gastos \$\s21\.200 · Ingresos \$\s18\.000/)
  expect(status()).toMatch(/Falta pagar \$\s5\.000/)
})

it('combina texto y botones, y los quita con un toque', async () => {
  await open()
  await userEvent.type(textBox(), 'ca')
  await click('Gastos')
  await click('Efectivo')
  expect(results()).toEqual([expect.stringContaining('Café')])
  expect(status()).toContain('1 resultado ·')
  await click('Quitar filtros')
  expect(screen.getByRole('button', { name: 'Efectivo' }).getAttribute('aria-pressed')).toBe(
    'false',
  )
  expect(textBox().value).toBe('ca')
})

it('filtra por categoría, fechas y monto, y avisa si un monto no se entiende', async () => {
  await open()
  await userEvent.selectOptions(screen.getByLabelText('Período'), 'Elegir fechas')
  await userEvent.type(screen.getByLabelText('Desde'), '2025-01-01')
  expect(results()).toHaveLength(3)
  await userEvent.type(screen.getByLabelText('Monto desde'), '4.000')
  expect(results()).toHaveLength(2)
  await userEvent.selectOptions(screen.getByLabelText('Categoría'), 'Luz')
  expect(results()).toEqual([expect.stringContaining('Pendiente')])
  expect(screen.getByText(/^Más filtros: Luz, Monto$/)).toBeDefined()
  await userEvent.type(screen.getByLabelText('Monto hasta'), 'x')
  expect(screen.getByText(/Escribí un monto/)).toBeDefined()
})

it('al corregir un resultado vuelve a la misma búsqueda, y al entrar de nuevo empieza vacía', async () => {
  await open()
  await userEvent.type(textBox(), 'pizza')
  await userEvent.click(screen.getByRole('link', { name: /pizza/i }))
  await click('Guardar')
  expect(textBox().value).toBe('pizza')
  expect(results()).toHaveLength(1)
  cleanup()
  await open()
  expect(textBox().value).toBe('')
})

it('muestra de a 50, y dice si no hay nada o si puede faltar algo', async () => {
  await open(Array.from({ length: 60 }, (_, id) => ({ ...pizza, id: String(id) })))
  await showAll()
  expect(results()).toHaveLength(50)
  await click('Mostrar más')
  expect(results()).toHaveLength(60)
  await userEvent.type(textBox(), 'nada')
  expect(status()).toBe('No hay movimientos con esa búsqueda.')
  cleanup()
  await open([], false)
  await showAll()
  expect(status()).toContain('Con conexión puede haber más')
})

it('al llegar desde una categoría de Mes muestra solo sus gastos de ese mes', async () => {
  vi.mocked(watchAll).mockImplementation((_, onChange) => {
    const inMonth = { ...pizza, date: '2026-11-30' }
    onChange([{ ...pizza, id: 'otro', date: '2026-12-01' }, inMonth], true)
    return () => {}
  })
  const state = { filters: filtersFor('2026-11', pizza.categoryId) }
  const link = (
    <Link to="/movimientos/buscar" state={state}>
      Salidas
    </Link>
  )
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={link} />
        <Route path="/movimientos/buscar" element={<SearchPage userId="ana" />} />
      </Routes>
    </MemoryRouter>,
  )
  await userEvent.click(screen.getByRole('link', { name: 'Salidas' }))
  expect(results()).toHaveLength(1)
  expect(screen.getByRole('button', { name: /^Noviembre de 2026$/ }).ariaPressed).toBe('true')
  expect(screen.getByText(/^Más filtros/).textContent).toMatch(/Confirmados$/)
})

it('busca por etiqueta, escribiendo o eligiéndola', async () => {
  await open([{ ...pizza, tagIds: ['viaje'] }, ...all.slice(1)])
  await userEvent.type(textBox(), 'pizza')
  expect(results()[0]).toContain('Delivery · Viaje')
  await userEvent.clear(textBox())
  await userEvent.type(textBox(), 'viaje')
  expect(results()).toHaveLength(1)
  await userEvent.clear(textBox())
  await userEvent.selectOptions(screen.getByLabelText('Etiqueta'), 'Viaje')
  expect(results()).toHaveLength(1)
  expect(screen.getByText('Más filtros: Viaje')).toBeDefined()
})

it('etiqueta varios resultados juntos, sin los que se desmarcan, y se puede deshacer', async () => {
  await open([{ ...pizza, tagIds: ['otra'] }, ...all.slice(1)])
  await showAll()
  await click('Gastos')
  await click('Etiquetar')
  await userEvent.click(screen.getByRole('checkbox', { name: /Luz/ }))
  await click('Etiquetar 2 movimientos')
  expect(screen.getByText('Elegí una etiqueta')).toBeDefined()
  expect(screen.queryByRole('radio', { name: 'Mudanza' })).toBeNull()
  await userEvent.click(screen.getByRole('radio', { name: 'Viaje' }))
  await click('Etiquetar 2 movimientos')
  const sent = () => [...(vi.mocked(updateMovements).mock.lastCall?.[1] ?? [])]
  expect(sent()).toEqual([
    ['pizza', { tagIds: ['otra', 'viaje'] }],
    ['cafe', { tagIds: ['viaje'] }],
  ])
  expect(results()).toHaveLength(3)
  await click('Deshacer')
  expect(sent()).toEqual([
    ['pizza', { tagIds: ['otra'] }],
    ['cafe', { tagIds: undefined }],
  ])
})

it('pasa varios resultados a otra categoría, y se puede deshacer', async () => {
  await open()
  await showAll()
  await click('Cambiar categoría')
  // Hay gastos e ingresos: no comparten categorías.
  expect(screen.getByText(/Elegí primero Gastos o Ingresos/)).toBeDefined()
  await click('Cancelar')
  await click('Gastos')
  await click('Cambiar categoría')
  await userEvent.click(screen.getByRole('checkbox', { name: /Luz/ }))
  await userEvent.selectOptions(screen.getByLabelText('A qué categoría'), 'Salidas')
  await click('Cambiar 2 movimientos')
  const sent = () => Object.fromEntries(vi.mocked(updateMovements).mock.lastCall?.[1] ?? [])
  expect(sent()).toMatchObject({ pizza: { categoryId: 'salidas' } })
  await click('Deshacer')
  expect(sent()).toMatchObject({ pizza: { categoryId: pizza.categoryId } })
})

it('no etiqueta más de los que se pueden guardar juntos', async () => {
  await open(Array.from({ length: 501 }, (_, id) => ({ ...pizza, id: String(id) })))
  await showAll()
  await click('Etiquetar')
  expect(screen.getByText(/hasta 500 juntos/)).toBeDefined()
})

it('antes de buscar ofrece las últimas búsquedas y las categorías más usadas', async () => {
  await open([{ ...pizza, date: today() }])
  await userEvent.click(screen.getByRole('button', { name: 'Delivery' }))
  expect(results()).toEqual([expect.stringContaining('Pizza')])
  expect(screen.getByText('Más filtros: Delivery')).toBeDefined()

  await click('Quitar filtros')
  await userEvent.type(textBox(), 'Pizza')
  cleanup()
  await open()
  await click('Pizza')
  expect(textBox().value).toBe('Pizza')
  expect(results()).toHaveLength(1)

  await userEvent.clear(textBox())
  cleanup()
  await open()
  await click('Borrar las últimas búsquedas')
  expect(screen.queryByText('Últimas búsquedas')).toBeNull()
  expect(localStorage).toHaveLength(0)
})

it('los resultados se separan por mes', async () => {
  await open()
  await showAll()
  const months = screen.getAllByRole('heading', { level: 2 }).map(({ textContent }) => textContent)
  expect(months).toEqual(['Diciembre de 2026', 'Marzo de 2024'])
})

it('empieza con este mes, dice cuántos quedan afuera y busca en todos con un toque', async () => {
  const old = { ...pizza, id: 'vieja', date: '2024-03-01' }
  await open(
    [{ ...pizza, date: today() }, { ...all[1], date: today() } as SavedMovement, old],
    true,
    null,
  )
  const month = () => screen.getByRole('button', { name: 'Este mes' })
  expect(month().ariaPressed).toBe('true')
  expect(results()).toHaveLength(2)
  // Todavía no se busca nada en particular: el resto del historial no es una respuesta.
  expect(screen.queryByText(/fuera de ese período/)).toBeNull()

  await userEvent.type(textBox(), 'pizza')
  expect(results()).toHaveLength(1)
  await click('Ver otro fuera de ese período')
  expect(results()).toHaveLength(2)
  expect(month().ariaPressed).toBe('false')

  await click('Este mes')
  expect(results()).toHaveLength(1)
  await click('Ingresos')
  await click('Quitar filtros')
  // El mes no es un filtro más: queda como estaba.
  expect(month().ariaPressed).toBe('true')
})
