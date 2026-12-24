// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { addMovements, type SavedMovement, watchMonth } from '../movements/store.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { watchRecurring } from '../recurring/store.ts'
import { MonthPage } from './MonthPage.tsx'

vi.mock('../movements/store.ts', () => ({
  addMovements: vi.fn(() => Promise.resolve()),
  watchMonth: vi.fn(),
}))
vi.mock('../recurring/store.ts', () => ({ watchRecurring: vi.fn() }))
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

const internet: SavedRecurring = {
  id: 'internet',
  name: 'Internet',
  kind: 'expense',
  categoryId: 'internet',
  cents: 1_990_000,
  method: 'bank',
  every: 1,
  start: '2026-12',
  end: null,
  day: 15,
  order: 0,
  paused: false,
}
const pay: SavedRecurring = { ...internet, id: 'sueldo', name: 'Sueldo', kind: 'income', day: null }
const pending = (recurring: SavedRecurring): SavedMovement => ({
  ...lunch,
  id: `2026-12-${recurring.id}`,
  kind: recurring.kind,
  status: 'pending',
  cents: recurring.cents,
  date: '2026-12-15',
  note: recurring.name,
  recurringId: recurring.id,
})

function withData(recurring: SavedRecurring[], movements: SavedMovement[] = [], fromServer = true) {
  vi.mocked(watchRecurring).mockImplementation((_, onChange) => {
    onChange(recurring)
    return () => {}
  })
  vi.mocked(watchMonth).mockImplementation((_, __, onChange) => {
    onChange(movements, fromServer)
    return () => {}
  })
}

beforeEach(() => {
  withData([])
  vi.mocked(addMovements).mockClear()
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

describe('apertura del mes', () => {
  it('sin fijos, explica cómo agregarlos', () => {
    open()
    expect(screen.getByRole('link', { name: 'Agregá tus fijos' })).toBeDefined()
  })

  it.each([true, false])('copia los fijos que corresponden (con conexión: %s)', async (online) => {
    withData([pay, internet, { ...internet, id: 'c', start: '2027-01' }], [], online)
    open()
    expect(text()).toContain('Sueldo, Internet.')
    await userEvent.click(screen.getByRole('button', { name: 'Abrir diciembre' }))
    expect(addMovements).toHaveBeenCalledExactlyOnceWith(
      'ana',
      new Map([
        ['2026-12-sueldo', expect.objectContaining({ status: 'pending', date: '2026-12-01' })],
        ['2026-12-internet', expect.objectContaining({ note: 'Internet', date: '2026-12-15' })],
      ]),
    )
  })

  it('muestra los pendientes en el orden de los fijos y no los suma', () => {
    withData([pay, internet], [pending(internet), pending(pay)])
    open()
    const items = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(items.map((item) => item?.replace(/\u00a0/g, ' '))).toEqual([
      'Sueldo+$ 19.900',
      'Internet−$ 19.900 · día 15',
    ])
    expect(text()).toContain('Neto del mes$ 0')
    expect(screen.queryByRole('button', { name: /Abrir/ })).toBeNull()
  })

  it('si se agregó un fijo después de abrir, ofrece sumarlo', async () => {
    withData([pay, internet], [pending(pay)])
    open()
    expect(text()).toContain('Hay fijos que no están en este mes')
    await userEvent.click(screen.getByRole('button', { name: 'Agregar como pendientes' }))
    expect([...(vi.mocked(addMovements).mock.lastCall?.[1].keys() ?? [])]).toEqual([
      '2026-12-internet',
    ])
  })
})
