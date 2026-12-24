// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { type SavedMovement, watchMonth } from '../movements/store.ts'
import { MonthPage } from './MonthPage.tsx'

vi.mock('../movements/store.ts', () => ({ watchMonth: vi.fn() }))
vi.mock('../categories/store.ts', () => ({
  watchCategories: (_: string, onChange: (categories: unknown) => void) => {
    onChange(starterCategories)
    return () => {}
  },
}))

const lunch: SavedMovement = {
  id: '1',
  kind: 'expense',
  status: 'confirmed',
  cents: 1_250_000,
  date: '2026-11-10',
  categoryId: 'salidas',
  note: '',
  method: 'bank',
  createdAt: 0,
  unsynced: false,
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24) })
  vi.mocked(watchMonth).mockImplementation((_, month, onChange) => {
    onChange(month === '2026-11' ? [lunch] : [], true)
    return () => {}
  })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const open = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <MonthPage userId="ana" />
    </MemoryRouter>,
  )
const text = () => screen.getByRole('main').textContent?.replace(/\u00a0/g, ' ')

it('empieza en el mes actual y, si está vacío, invita a cargar', () => {
  open()
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Diciembre de 2026')
  expect(screen.getByRole('link', { name: 'Cargar uno' }).getAttribute('href')).toBe('/nuevo')
})

it('permite ir a otro mes y ver sus totales', async () => {
  open()
  await userEvent.click(screen.getByRole('link', { name: 'Ir a Noviembre de 2026' }))
  expect(text()).toContain('Neto del mes-$ 12.500')
  expect(text()).toContain('Ingresos$ 0')
  expect(text()).toContain('Salidas$ 12.500')
})

it('ignora un mes mal escrito en la dirección', () => {
  open('/?mes=2026-99')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Diciembre de 2026')
})

it('sin conexión no afirma que el mes está vacío', () => {
  vi.mocked(watchMonth).mockImplementation((_, __, onChange) => {
    onChange([], false)
    return () => {}
  })
  open()
  expect(text()).toContain('Sin conexión no podemos saber')
  expect(text()).not.toContain('Todavía no hay movimientos')
})

it('avisa que está buscando mientras no hay respuesta', () => {
  vi.mocked(watchMonth).mockReturnValue(() => {})
  open()
  expect(text()).toContain('Buscando tus movimientos')
})

it('explica qué hacer si no se pueden leer los datos', () => {
  vi.mocked(watchMonth).mockImplementation((_, __, ___, onError) => {
    onError()
    return () => {}
  })
  open()
  expect(text()).toContain('No pudimos leer tus movimientos')
})
