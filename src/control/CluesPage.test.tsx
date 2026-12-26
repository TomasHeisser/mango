// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { applyChanges } from '../data/changes.ts'
import type { SavedMovement } from '../movements/store.ts'
import { forgetBalances } from './Balances.tsx'
import { CluesPage } from './CluesPage.tsx'
import type { Control } from './useControl.ts'

const mocks = vi.hoisted(() => ({
  control: undefined as unknown,
  history: [] as unknown[],
}))
vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('./useControl.ts', () => ({ useControl: () => mocks.control }))
vi.mock('../movements/useHistory.ts', () => ({ useHistory: () => mocks.history }))
vi.mock('../categories/useCategories.ts', () => ({ useCategories: () => starterCategories }))
vi.mock('../recurring/useRecurring.ts', () => ({ useRecurring: () => [] }))
vi.mock('../people/usePeople.ts', () => ({ usePeople: () => [{ id: 'beto', name: 'Beto' }] }))

const padel: SavedMovement = {
  id: 'a',
  kind: 'expense',
  status: 'confirmed',
  cents: 800_000,
  date: '2026-11-10',
  categoryId: 'padel',
  note: '',
  method: 'cash',
  createdAt: 0,
  unsynced: false,
}
const now = new Date(2026, 11, 24, 15)
const control: Control = {
  closings: [
    {
      id: '2026-11',
      opening: 0,
      cash: 6_000_000,
      bank: 40_000_000,
      people: 0,
      card: 0,
      ahead: 0,
      imported: false,
    },
  ],
  debts: [],
  movements: [],
  month: '2026-12',
  check: { date: '2026-12-24', cash: 20_200_000, bank: 25_000_000, difference: 0 },
  matched: {
    at: new Date(2026, 11, 22).getTime(),
    cash: 6_000_000,
    bank: 40_000_000,
    cashNoted: 0,
    since: '2026-11',
  },
}

const Where = () => <p>{JSON.stringify(useLocation().state)}</p>
function open(changes: Partial<Control> = {}) {
  mocks.control = { ...control, ...changes }
  render(
    <MemoryRouter initialEntries={['/diferencia']}>
      <Routes>
        <Route path="/diferencia" element={<CluesPage userId="ana" />} />
        <Route path="/nuevo" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )
}
const text = () => document.body.textContent?.replaceAll('\u00a0', ' ')

beforeEach(() => {
  vi.useFakeTimers({ now, toFake: ['Date'] })
  forgetBalances()
  mocks.history = ['2026-09', '2026-10', '2026-11'].map((month) => ({
    ...padel,
    id: month,
    date: `${month}-10`,
  }))
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('separa el pasaje de lo que falta, y lleva a anotarlo con todo elegido', async () => {
  open()
  expect(text()).toContain('Faltan $ 8.000')
  expect(text()).toContain('Coincidía el 22 dic 2026.')
  expect(text()).toContain('Parece que sacaste $ 150.000 del banco')
  expect(text()).toContain('Del efectivo, probablemente')
  expect(text()).toContain('Este mes no está · suele ser $ 8.000')

  await userEvent.click(screen.getByRole('link', { name: 'Anotar Pádel' }))
  expect(text()).toContain('"start":{"kind":"expense","categoryId":"padel","method":"cash"}')
})

it('si no fue un pasaje, muestra los dos cambios como están', async () => {
  open()
  await userEvent.click(screen.getByRole('button', { name: 'No fue así' }))
  expect(text()).not.toContain('sacaste')
  expect(text()).toContain('Sobran $ 142.000 en efectivo y faltan $ 150.000 en el banco')
})

it('sin una coincidencia anterior lo dice, y propone igual', () => {
  open({ matched: null })
  expect(text()).toContain('Todavía no se puede saber')
  expect(text()).toContain('Pádel')
})

it('cuando ya coincide no queda nada por buscar', () => {
  open({ movements: [{ ...padel, date: '2026-12-20' }] })
  expect(text()).toContain('Coincide')
  expect(text()).toContain('No queda nada por buscar')
})

it('si falta plata pregunta por lo que debo, y no por lo que me deben', () => {
  const debt = { id: 'd', personId: 'beto', date: '2026-12-20', note: '' }
  // Lo que debo ya está contado: con esto faltan 5.000 en lugar de 8.000.
  open({ debts: [{ ...debt, cents: -300_000 }] })
  expect(text()).toContain('Le debés a Beto $ 3.000')
  cleanup()
  open({ debts: [{ ...debt, cents: 300_000 }] })
  expect(text()).not.toContain('Beto')
})

it('si no se sabe qué es, la deja en cero como un gasto, o como un ingreso si sobra', async () => {
  open()
  expect(text()).toContain('Otros gastosPor $ 8.000')
  await userEvent.click(screen.getByRole('button', { name: 'Dejar en cero' }))
  const [change] = vi.mocked(applyChanges).mock.lastCall?.[1] ?? []
  expect(change).toMatchObject({
    in: 'movements',
    data: { kind: 'expense', cents: 800_000, date: '2026-12-24', method: 'cash' },
  })
  cleanup()

  // Con ese movimiento, la cuenta coincide.
  open({ movements: [{ ...padel, ...(change?.data as object) }] })
  expect(text()).toContain('No queda nada por buscar')
  cleanup()

  open({ check: { date: '2026-12-24', cash: 6_000_000, bank: 41_000_000, difference: 0 } })
  await userEvent.click(screen.getByRole('button', { name: 'Dejar en cero' }))
  expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toMatchObject([
    { data: { kind: 'income', cents: 1_000_000, categoryId: 'otros-ingresos', method: 'bank' } },
  ])
})
