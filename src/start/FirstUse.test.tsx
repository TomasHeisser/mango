// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { updateCategory } from '../categories/store.ts'
import { startingPoint } from '../control/closing.ts'
import { saveClosing } from '../control/store.ts'
import { FirstUse } from './FirstUse.tsx'

vi.mock('../control/store.ts', () => ({ saveClosing: vi.fn(() => Promise.resolve()) }))
vi.mock('../categories/store.ts', () => ({
  updateCategory: vi.fn(() => Promise.resolve()),
  watchCategories: (_: string, onChange: (categories: unknown) => void) => {
    onChange(starterCategories)
    return () => {}
  },
}))

const finish = vi.fn()
const Where = () => <output>{useLocation().pathname}</output>
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const heading = () => screen.getByRole('heading', { level: 1 }).textContent

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal('scrollTo', vi.fn())
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 14) })
  render(
    <MemoryRouter initialEntries={['/movimientos']}>
      <FirstUse userId="ana" onFinish={finish} />
      <Where />
    </MemoryRouter>,
  )
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('antes de cargar nada dice qué se guarda y quién puede verlo', () => {
  expect(screen.getByText('Qué se guarda')).toBeDefined()
  expect(screen.getByText(/técnicamente puede llegar a ellos/)).toBeDefined()
})

it('lo que se tiene hoy es con lo que cerró el mes anterior, y lo demás se puede saltear', async () => {
  await click('Empezar de cero')
  await click('Seguir')
  expect(screen.getAllByText('Escribí cuánto hay, o 0 si no hay nada')).toHaveLength(2)
  expect(saveClosing).not.toHaveBeenCalled()

  await userEvent.type(screen.getByLabelText('Efectivo'), '0')
  await userEvent.type(screen.getByLabelText('Banco y billeteras'), '150.000')
  await click('Seguir')
  expect(saveClosing).toHaveBeenCalledExactlyOnceWith(
    'ana',
    '2026-12',
    startingPoint(0, 15_000_000),
  )

  await click('Uber')
  expect(updateCategory).toHaveBeenCalledExactlyOnceWith('ana', 'uber', { archived: true })
  await click('Seguir')
  expect(heading()).toBe('¿Qué pagás todos los meses?')
  expect(finish).not.toHaveBeenCalled()
  await click('Ahora no')
  expect(finish).toHaveBeenCalledOnce()
  expect(screen.getByRole('status').textContent).toBe('/')
})

it('con un archivo va directo a importarlo, sin guardar un saldo', async () => {
  await click('Tengo un archivo para importar')
  expect(finish).toHaveBeenCalledOnce()
  expect(screen.getByRole('status').textContent).toBe('/ajustes/datos')
  expect(saveClosing).not.toHaveBeenCalled()
})
