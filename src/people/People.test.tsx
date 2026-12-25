// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SavedClosing } from '../control/closing.ts'
import * as control from '../control/store.ts'
import { applyChanges } from '../data/changes.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import type { SavedDebt } from './debts.ts'
import { PersonPage } from './PersonPage.tsx'
import * as store from './store.ts'

vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('./store.ts', () => ({ watchPeople: vi.fn(), watchDebts: vi.fn() }))
vi.mock('../control/store.ts', () => ({ watchClosings: vi.fn() }))

const pizza: SavedDebt = {
  id: 'pizza',
  personId: 'ana',
  cents: 500_000,
  date: '2026-12-20',
  note: 'Pizza',
}
const people = [
  { id: 'beto', name: 'Beto' },
  { id: 'ana', name: 'Ana' },
  { id: 'carla', name: 'Carla' },
]

function open(path: string, debts: SavedDebt[] = [], closings: SavedClosing[] = []) {
  const giving = (value: unknown) => (_: string, onChange: (value: never) => void) => {
    onChange(value as never)
    return () => {}
  }
  vi.mocked(store.watchPeople).mockImplementation(giving(people))
  vi.mocked(store.watchDebts).mockImplementation(giving(debts))
  vi.mocked(control.watchClosings).mockImplementation(giving(closings))
  render(
    <MemoryRouter initialEntries={[path]}>
      <Notice />
      <Routes>
        <Route path="/personas" />
        <Route path="/personas/:id" element={<PersonPage userId="yo" />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  closeNotice()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24) })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const lastChanges = () => vi.mocked(applyChanges).mock.lastCall?.[1]

it('propone el pago total, que cierra la lista y se puede deshacer', async () => {
  open('/personas/ana', [pizza])
  await click('Registrar pago')
  expect(screen.getByLabelText<HTMLInputElement>('Cuánto te pagó').value).toBe('5.000')
  await click('Anotar pago')
  expect(lastChanges()).toMatchObject([
    { data: { cents: -500_000, closedOn: '2026-12-24' } },
    { id: 'pizza', data: { closedOn: '2026-12-24' } },
  ])
  await click('Deshacer')
  const { id: _, ...before } = pizza
  expect(lastChanges()).toMatchObject([{ data: null }, { id: 'pizza', data: before }])
  expect(lastChanges()?.[1]?.data).not.toHaveProperty('closedOn')
})

it('una deuda con fecha de un mes cerrado también corrige el cierre', async () => {
  const november: SavedClosing = {
    id: '2026-11',
    opening: 0,
    cash: 0,
    bank: 0,
    people: 0,
    card: 0,
    ahead: 0,
    imported: false,
  }
  open('/personas/ana', [], [november])
  await click('Anotar deuda')
  await userEvent.type(screen.getByLabelText('Monto'), '1000')
  const date = screen.getByLabelText('Fecha')
  await userEvent.clear(date)
  await userEvent.type(date, '2026-11-10')
  await click('Guardar')
  expect(lastChanges()).toMatchObject([
    { in: 'debts', data: { cents: 100_000, date: '2026-11-10' } },
    { in: 'closings', id: '2026-11', data: { people: 100_000 } },
  ])
  await click('Deshacer')
  expect(lastChanges()).toMatchObject([{ data: null }, { in: 'closings', data: { people: 0 } }])
})

it('corrige y borra una anotación, pero no la que salió de un gasto', async () => {
  open('/personas/ana', [pizza, { ...pizza, id: 'bar', note: 'Bar', movementId: 'x' }])
  expect(screen.queryByRole('button', { name: /Bar/ })).toBeNull()
  await click(/Pizza/)
  await click('Borrar')
  expect(lastChanges()).toEqual([{ in: 'debts', id: 'pizza', data: null }])
})

it('solo se puede borrar a quien nunca tuvo anotaciones', async () => {
  open('/personas/ana', [{ ...pizza, closedOn: '2026-12-01' }])
  expect(screen.queryByRole('button', { name: 'Borrar persona' })).toBeNull()
  expect(screen.getByText('Cerrada el 1 dic 2026')).toBeTruthy()
  cleanup()
  open('/personas/carla')
  await click('Borrar persona')
  expect(lastChanges()).toEqual([{ in: 'people', id: 'carla', data: null }])
})
