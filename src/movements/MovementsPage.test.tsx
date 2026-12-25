// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { setLocked } from '../control/locks.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { EditMovement } from './EditMovement.tsx'
import { MovementsPage } from './MovementsPage.tsx'
import {
  deleteMovement,
  restoreMovement,
  type SavedMovement,
  updateMovement,
  watchMonth,
} from './store.ts'

/** Los meses cerrados. */
let closings: { id: string }[] = []
beforeEach(() => {
  closings = []
})

vi.mock('../control/useClosings.ts', () => ({ useClosings: () => closings }))
vi.mock('./store.ts', () => ({
  watchMonth: vi.fn(),
  updateMovement: vi.fn(() => Promise.resolve()),
  deleteMovement: vi.fn(() => Promise.resolve()),
  restoreMovement: vi.fn(() => Promise.resolve()),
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
  cents: 1_875_050,
  date: '2026-12-20',
  categoryId: 'salidas',
  note: 'Pizza',
  method: 'cash',
  createdAt: 2,
  unsynced: true,
}
const salary: SavedMovement = {
  ...pizza,
  id: 'sueldo',
  kind: 'income',
  cents: 90_000_000,
  date: '2026-12-01',
  categoryId: 'sueldo',
  note: '',
  method: 'bank',
  unsynced: false,
}

function open(path: string, movements = [pizza, salary]) {
  vi.mocked(watchMonth).mockImplementation((_, __, onChange) => {
    onChange(movements, true)
    return () => {}
  })
  render(
    <MemoryRouter initialEntries={[path]}>
      <Notice />
      <Routes>
        <Route path="/movimientos" element={<MovementsPage userId="ana" />} />
        <Route path="/movimientos/:id" element={<EditMovement userId="ana" />} />
      </Routes>
    </MemoryRouter>,
  )
}

const rows = () =>
  screen.getAllByRole('listitem').map((row) => row.textContent?.replace(/\u00a0/g, ' '))

beforeEach(() => {
  vi.clearAllMocks()
  closeNotice()
})
afterEach(cleanup)

it('agrupa por día y muestra signo, categoría, medio y si falta sincronizar', () => {
  open('/movimientos?mes=2026-12')
  expect(screen.getAllByRole('heading', { level: 3 }).map((day) => day.textContent)).toEqual([
    'Domingo, 20 de diciembre',
    'Martes, 1 de diciembre',
  ])
  expect(rows()).toEqual([
    'Pizza−$ 18.750,50Salidas · Efectivo · Sin sincronizar',
    'Sueldo+$ 900.000',
  ])
})

it('al tocar uno se corrige, y lo que no se cambió queda igual', async () => {
  open('/movimientos?mes=2026-12')
  await userEvent.click(screen.getByRole('link', { name: /Pizza/ }))

  const amount = screen.getByLabelText<HTMLInputElement>('Monto')
  expect(amount.value).toBe('18.750,50')
  await userEvent.clear(amount)
  await userEvent.type(amount, '20.000')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

  expect(updateMovement).toHaveBeenCalledExactlyOnceWith('ana', 'pizza', {
    kind: 'expense',
    status: 'confirmed',
    cents: 2_000_000,
    date: '2026-12-20',
    categoryId: 'salidas',
    note: 'Pizza',
    method: 'cash',
  })
  expect(screen.getByRole('status').textContent).toBe('Cambios guardados')
})

it('al borrar ofrece deshacer', async () => {
  open('/movimientos/pizza?mes=2026-12')
  await userEvent.click(screen.getByRole('button', { name: 'Borrar' }))
  expect(deleteMovement).toHaveBeenCalledExactlyOnceWith('ana', 'pizza')

  await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(restoreMovement).toHaveBeenCalledExactlyOnceWith('ana', pizza)
  expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull()
})

it('un fijo se omite en lugar de borrarse, y deja de verse en la lista', async () => {
  const internet: SavedMovement = { ...pizza, id: 'internet', note: 'Internet', recurringId: 'a' }
  open('/movimientos/internet?mes=2026-12', [internet, { ...salary, status: 'skipped' }])
  await userEvent.click(screen.getByRole('button', { name: 'Omitir este mes' }))
  expect(updateMovement).toHaveBeenCalledWith('ana', 'internet', { status: 'skipped' })
  expect(deleteMovement).not.toHaveBeenCalled()
  expect(rows()).toHaveLength(1)

  await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(updateMovement).toHaveBeenLastCalledWith('ana', 'internet', { status: 'confirmed' })
})

it('avisa si el movimiento ya no está, por ejemplo porque se borró en otro dispositivo', () => {
  open('/movimientos/otro?mes=2026-12')
  expect(screen.getByText(/ya no está/)).toBeDefined()
})

it('en un mes cerrado pide confirmar antes de corregir', async () => {
  closings = [{ id: '2026-12' }]
  open('/movimientos/pizza?mes=2026-12')
  expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Corregir igual' }))
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeDefined()
  setLocked('2026-12', true)
})
