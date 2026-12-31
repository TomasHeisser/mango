// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { applyChanges } from '../data/changes.ts'
import type { Movement } from '../movements/movement.ts'
import { forgetDrafts } from '../shared/drafts.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { expectedIn, type SavedClosing, startingPoint } from './closing.ts'
import { StartPage } from './StartPage.tsx'

let closings: SavedClosing[] = []
vi.mock('./useClosings.ts', () => ({ useClosings: () => closings }))
vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))

const start: SavedClosing = { ...startingPoint(0, 500_000_000), id: '2026-11' }
const open = (saved: SavedClosing[]) => {
  closings = saved
  render(
    <MemoryRouter initialEntries={['/ajustes/saldo-inicial']}>
      <Notice />
      <Routes>
        <Route path="/ajustes/saldo-inicial" element={<StartPage userId="ana" />} />
        <Route path="/ajustes" element={<p>Ajustes</p>} />
      </Routes>
    </MemoryRouter>,
  )
}
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
const sent = () => vi.mocked(applyChanges).mock.lastCall?.[1]

beforeEach(() => {
  vi.clearAllMocks()
  closeNotice()
  forgetDrafts()
})
afterEach(cleanup)

it('corrige solo ese cierre, conserva las deudas de antes y se puede deshacer', async () => {
  const withDebt = { ...start, people: 20_000_000, opening: 520_000_000 }
  open([withDebt])
  const bank = screen.getByLabelText<HTMLInputElement>('Banco y billeteras')
  expect(bank.value).toBe('5.000.000')
  await userEvent.clear(bank)
  await click('Guardar')
  expect(screen.getByText('Escribí cuánto hay, o 0 si no hay nada')).toBeDefined()
  expect(applyChanges).not.toHaveBeenCalled()

  await userEvent.type(bank, '500.000')
  await click('Guardar')
  const { id, ...before } = withDebt
  const data = { ...before, bank: 50_000_000, opening: 70_000_000 }
  expect(sent()).toEqual([{ in: 'closings', id, data }])
  expect(screen.getByText('Ajustes')).toBeDefined()

  // Lo que debería haber sale de ese cierre: un gasto de 1.000 ya anotado se sigue restando.
  const lunch = { kind: 'expense', status: 'confirmed', cents: 100_000, date: '2026-12-02' }
  expect(expectedIn('2026-12', [{ ...data, id }], [lunch as Movement])).toBe(69_900_000)

  await click('Deshacer')
  expect(sent()).toEqual([{ in: 'closings', id, data: before }])
})

it('con otro mes ya cerrado no toca nada', () => {
  open([start, { ...start, id: '2026-12' }])
  expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull()
  expect(screen.getByText(/mientras no haya otro mes cerrado/)).toBeDefined()
})
