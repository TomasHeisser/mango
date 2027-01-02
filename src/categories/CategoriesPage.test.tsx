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
    findUsedCategories: vi.fn(() => Promise.resolve(new Set(['kiosco']))),
    usesOfCategory: vi.fn(() => Promise.resolve([])),
    addCategory: done(),
    updateCategory: done(),
    deleteCategory: done(),
    restoreCategory: done(),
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
  await screen.findByRole('button', { name: 'Agregar categoría' })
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
  await click('Kiosco')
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
  await click('Kiosco')
  await click('Archivar')
  expect(store.updateCategory).toHaveBeenLastCalledWith('ana', 'kiosco', { archived: true })
  await click('Deshacer')
  expect(store.updateCategory).toHaveBeenLastCalledWith('ana', 'kiosco', { archived: false })
})

it('no reactiva una si otra activa ya tiene su nombre', async () => {
  await open()
  await click('Gas (archivada)')
  await click('Reactivar')
  expect(store.updateCategory).not.toHaveBeenCalled()
  expect(notice()).toContain('Ya hay una categoría con ese nombre')
})

it('borra una sin uso, y se puede deshacer', async () => {
  await open()
  await click('Viajes')
  await click('Borrar')
  expect(screen.queryByLabelText('Nombre')).toBeNull()
  expect(store.deleteCategory).toHaveBeenCalledExactlyOnceWith('ana', 'viajes')
  await click('Deshacer')
  expect(vi.mocked(store.restoreCategory).mock.calls[0]?.[1]).toMatchObject({ name: 'Viajes' })
})

it('no borra si el servidor sabe que se usa, ni si no se pudo confirmar', async () => {
  await open()
  await click('Viajes')
  vi.mocked(store.usesOfCategory).mockRejectedValueOnce(new Error('offline'))
  await click('Borrar')
  expect(notice()).toContain('hace falta conexión')
  vi.mocked(store.usesOfCategory).mockResolvedValueOnce(['movimientos', 'planes'])
  await click('Borrar')
  expect(notice()).toContain('Viajes se usa en movimientos y planes: solo se puede archivar')
  expect(store.deleteCategory).not.toHaveBeenCalled()
  expect(screen.getByRole('button', { name: 'Archivar' })).toBeDefined()
})

it('al cancelar, el foco vuelve a la categoría', async () => {
  await open()
  await click('Kiosco')
  await click('Cancelar')
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Kiosco' }))
})
