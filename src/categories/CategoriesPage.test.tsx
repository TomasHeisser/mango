// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { CategoriesPage } from './CategoriesPage.tsx'
import { type Category, starterCategories } from './category.ts'
import * as store from './store.ts'

vi.mock('./store.ts', () => {
  const done = () => vi.fn(() => Promise.resolve())
  return {
    watchCategories: vi.fn(),
    addCategory: done(),
    updateCategory: done(),
  }
})

beforeEach(() => {
  vi.clearAllMocks()
  closeNotice()
})
afterEach(cleanup)

const old: Category = {
  id: 'vieja',
  name: 'Gas',
  kind: 'expense',
  group: 'otros',
  order: 99,
  archived: true,
}

async function open(categories = [...starterCategories, old]) {
  vi.mocked(store.watchCategories).mockImplementation((_, onChange) => {
    onChange(categories)
    return () => {}
  })
  render(
    <MemoryRouter>
      <Notice />
      <CategoriesPage userId="ana" />
    </MemoryRouter>,
  )
  await screen.findByRole('button', { name: 'Reactivar Gas' })
}

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const notice = () => screen.getByRole('status').textContent

async function rename(name: string) {
  await userEvent.clear(screen.getByLabelText('Nombre'))
  await userEvent.type(screen.getByLabelText('Nombre'), name)
  await click('Guardar')
}

it('agrega una y saca el tipo de su grupo', async () => {
  await open()
  await click('Agregar categoría')
  await click('Guardar')
  expect(screen.getByText('Escribí un nombre')).toBeDefined()
  await userEvent.selectOptions(screen.getByLabelText('Grupo'), 'Ingresos')
  await rename(' Intereses ')
  expect(store.addCategory).toHaveBeenCalledExactlyOnceWith('ana', {
    name: 'Intereses',
    kind: 'income',
    group: 'ingresos',
    order: 100,
    archived: false,
  })
})

it('renombra, sin repetir un nombre ni pasar un gasto a ingreso', async () => {
  await open()
  await click('Cambiar Kiosco')
  expect(within(screen.getByLabelText('Grupo')).queryByText('Ingresos')).toBeNull()
  await rename('delivery')
  expect(screen.getByText('Ya hay una categoría con ese nombre')).toBeDefined()
  await rename('Almacén')
  expect(store.updateCategory).toHaveBeenCalledExactlyOnceWith('ana', 'kiosco', {
    name: 'Almacén',
    group: 'comida',
  })
  expect(notice()).toContain('también en lo que ya cargaste')
})

it('archiva una usada, y se puede deshacer', async () => {
  await open()
  await click('Archivar Kiosco')
  expect(store.updateCategory).toHaveBeenLastCalledWith('ana', 'kiosco', { archived: true })
  await click('Deshacer')
  expect(store.updateCategory).toHaveBeenLastCalledWith('ana', 'kiosco', { archived: false })
})

it('no reactiva una si otra activa ya tiene su nombre', async () => {
  await open()
  await click('Reactivar Gas')
  expect(store.updateCategory).not.toHaveBeenCalled()
  expect(notice()).toContain('Ya hay una categoría con ese nombre')
})
