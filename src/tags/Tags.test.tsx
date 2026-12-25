// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { applyChanges } from '../data/changes.ts'
import type { SavedMovement } from '../movements/store.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { TagPage } from './TagPage.tsx'
import { TagsPage } from './TagsPage.tsx'

const data = vi.hoisted(() => ({ movements: [] as unknown[], fromServer: true }))
vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('./store.ts', () => ({
  watchTags: (_: string, onChange: (tags: unknown) => void) => {
    onChange([
      { id: 'costa', name: 'Viaje a la costa', archived: false },
      { id: 'mudanza', name: 'Mudanza', archived: true },
    ])
    return () => {}
  },
}))
vi.mock('../movements/store.ts', () => ({
  watchTagged: (
    _: string,
    __: string,
    onChange: (movements: unknown, fromServer: boolean) => void,
  ) => {
    onChange(data.movements, data.fromServer)
    return () => {}
  },
}))
vi.mock('../categories/store.ts', () => ({
  watchCategories: (_: string, onChange: (categories: unknown) => void) => {
    onChange(starterCategories)
    return () => {}
  },
}))

const fuel = {
  id: 'nafta',
  kind: 'expense',
  status: 'confirmed',
  cents: 4_000_000,
  date: '2027-01-12',
  categoryId: 'nafta',
  note: '',
  method: 'bank',
  tagIds: ['costa'],
} as SavedMovement

function open(path: string, movements: SavedMovement[] = [], fromServer = true) {
  Object.assign(data, { movements, fromServer })
  render(
    <MemoryRouter initialEntries={[path]}>
      <Notice />
      <Routes>
        <Route path="/ajustes/etiquetas" element={<TagsPage userId="yo" />} />
        <Route path="/ajustes/etiquetas/:id" element={<TagPage userId="yo" />} />
      </Routes>
    </MemoryRouter>,
  )
}
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const text = () => document.body.textContent?.replace(/\u00a0/g, ' ')
const lastChange = () => vi.mocked(applyChanges).mock.lastCall?.[1][0]

beforeEach(() => {
  vi.clearAllMocks()
  closeNotice()
})
afterEach(cleanup)

it('agrega una etiqueta, y separa las archivadas', async () => {
  open('/ajustes/etiquetas')
  expect(screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)).toEqual([
    'En uso',
    'Archivadas',
  ])
  await click('Agregar etiqueta')
  await userEvent.type(screen.getByLabelText('Nombre'), 'mudanza{Enter}')
  expect(text()).toContain('Hay una archivada con ese nombre')
  await userEvent.type(screen.getByLabelText('Nombre'), ' 2027{Enter}')
  expect(lastChange()).toMatchObject({
    in: 'tags',
    data: { name: 'mudanza 2027', archived: false },
  })
})

it('muestra su total, sus categorías y las fechas que abarca', () => {
  open('/ajustes/etiquetas/costa', [
    fuel,
    { ...fuel, id: 'b', categoryId: 'salidas', cents: 6_000_000, date: '2027-01-08' },
    { ...fuel, id: 'c', status: 'pending', cents: 1_000_000, date: '2027-01-03' },
    { ...fuel, id: 'd', status: 'skipped' },
  ])
  expect(text()).toContain('Gastos$ 100.000Falta pagar $ 10.000')
  expect(text()).toContain('3 movimientos · del 3 ene 2027 al 12 ene 2027')
  expect(text()).toContain('En quéSalidas$ 60.000Nafta$ 40.000')
})

it('se renombra y se archiva sin tocar los movimientos', async () => {
  open('/ajustes/etiquetas/costa', [fuel])
  expect(screen.queryByRole('button', { name: 'Borrar etiqueta' })).toBeNull()
  await click('Cambiar nombre')
  await userEvent.clear(screen.getByLabelText('Nombre'))
  await userEvent.type(screen.getByLabelText('Nombre'), 'Costa{Enter}')
  expect(lastChange()).toEqual({
    in: 'tags',
    id: 'costa',
    data: { name: 'Costa', archived: false },
  })
  await click('Archivar')
  expect(lastChange()?.data).toMatchObject({ archived: true })
  await click('Deshacer')
  expect(lastChange()?.data).toEqual({ name: 'Viaje a la costa', archived: false })
})

it('se borra solo si el servidor confirma que nadie la usa', async () => {
  open('/ajustes/etiquetas/costa', [], false)
  expect(screen.queryByRole('button', { name: 'Borrar etiqueta' })).toBeNull()
  cleanup()
  open('/ajustes/etiquetas/costa')
  await click('Borrar etiqueta')
  expect(lastChange()).toEqual({ in: 'tags', id: 'costa', data: null })
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Etiquetas')
})
