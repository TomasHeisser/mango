// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { type SavedClosing, startingPoint } from '../control/closing.ts'
import * as control from '../control/store.ts'
import { applyChanges } from '../data/changes.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import type { SavedDebt, SavedPerson } from './debts.ts'
import { PeoplePage } from './PeoplePage.tsx'
import { PersonPage } from './PersonPage.tsx'
import * as store from './store.ts'

vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('./store.ts', () => ({ watchPeople: vi.fn(), watchDebts: vi.fn() }))
vi.mock('../control/store.ts', () => ({ watchClosings: vi.fn() }))
vi.mock('../categories/store.ts', () => ({
  watchCategories: (_: string, onChange: (categories: unknown) => void) => {
    onChange(starterCategories)
    return () => {}
  },
}))

const pizza: SavedDebt = {
  id: 'pizza',
  personId: 'ana',
  cents: 500_000,
  date: '2026-12-20',
  note: 'Pizza',
}
const people: SavedPerson[] = [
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
        <Route path="/personas" element={<PeoplePage userId="yo" />} />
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
const text = (element: HTMLElement) => element.textContent?.replaceAll('\u00a0', ' ')

it('muestra el total y separa a quienes están al día', () => {
  open('/personas', [
    pizza,
    { ...pizza, id: 'entrada', personId: 'beto', cents: -100_000 },
    { ...pizza, id: 'vieja', personId: 'carla', closedOn: '2026-12-01' },
  ])
  expect(text(screen.getByRole('main'))).toContain('En total te deben$ 4.000')
  const [pending, settled] = screen.getAllByRole('list')
  const names = (list?: HTMLElement) =>
    within(list as HTMLElement)
      .getAllByRole('link')
      .map(text)
  // La primera letra es la del círculo.
  expect(names(pending)).toEqual(['AAnaTe debe$ 5.000', 'BBetoLe debés$ 1.000'])
  expect(names(settled)).toEqual(['CCarla'])
})

it('al editar no pone el cursor en ningún campo, así no se abre el teclado', async () => {
  open('/personas/ana', [pizza])
  await click('Editar nombre y WhatsApp')
  expect(document.activeElement?.tagName).not.toBe('INPUT')
  await click('Cancelar')
  await click(/^Pizza/)
  expect(document.activeElement?.tagName).not.toBe('INPUT')
  await click('Cancelar')
  // En una nueva sí: hay que escribir el monto.
  await click('Deuda')
  expect(document.activeElement).toBe(screen.getByLabelText('Monto'))
})

it('agrega a alguien con su número y su primera deuda', async () => {
  open('/personas')
  await click('Agregar persona')
  await userEvent.type(screen.getByLabelText('Nombre'), 'ána')
  await click('Guardar')
  expect(screen.getByText('Ya hay una persona con ese nombre')).toBeTruthy()

  await userEvent.clear(screen.getByLabelText('Nombre'))
  await userEvent.type(screen.getByLabelText('Nombre'), 'Dani')
  await userEvent.click(screen.getByLabelText('Le debo'))
  await userEvent.type(screen.getByLabelText('Monto'), '2500')
  await userEvent.type(screen.getByLabelText('Descripción (opcional)'), 'Entradas')
  await userEvent.type(screen.getByLabelText(/^WhatsApp/), '5555')
  await click('Guardar')
  expect(screen.getByText(/con el código de área/)).toBeTruthy()
  await userEvent.clear(screen.getByLabelText(/^WhatsApp/))
  await userEvent.type(screen.getByLabelText(/^WhatsApp/), '11 5555-1234')
  await click('Guardar')
  expect(lastChanges()).toMatchObject([
    { in: 'people', data: { name: 'Dani', phone: '5491155551234' } },
    { in: 'debts', data: { cents: -250_000, date: '2026-12-24', note: 'Entradas' } },
  ])
})

it('si recién se empieza, lo que ya debían es parte del punto de partida', async () => {
  open('/personas', [], [{ ...startingPoint(0, 500_000), id: '2026-11' }])
  await click('Agregar persona')
  await userEvent.type(screen.getByLabelText('Nombre'), 'Dani')
  await userEvent.type(screen.getByLabelText('Monto'), '1000')
  await click('Guardar')
  expect(lastChanges()?.slice(1)).toMatchObject([
    { in: 'debts', data: { cents: 100_000, date: '2026-11-30' } },
    { in: 'closings', id: '2026-11', data: { opening: 600_000, bank: 500_000, people: 100_000 } },
  ])
})

it('propone el pago total, que cierra la lista y se puede deshacer', async () => {
  open('/personas/ana', [pizza])
  await click('Pago')
  expect(screen.getByLabelText<HTMLInputElement>('Cuánto te pagó').value).toBe('5.000')
  await userEvent.click(screen.getByLabelText('Efectivo'))
  await click('Anotar pago')
  expect(lastChanges()).toMatchObject([
    { data: { cents: -500_000, method: 'cash', closedOn: '2026-12-24' } },
    { id: 'pizza', data: { closedOn: '2026-12-24' } },
  ])
  await click('Deshacer')
  const { id: _, ...before } = pizza
  expect(lastChanges()).toMatchObject([{ data: null }, { id: 'pizza', data: before }])
  expect(lastChanges()?.[1]?.data).not.toHaveProperty('closedOn')
})

it('quedar a mano crea el movimiento y cierra la lista', async () => {
  open('/personas/ana', [pizza])
  await click('Quedar a mano')
  expect(lastChanges()?.map((change) => change.in)).toEqual([
    'categories',
    'movements',
    'debts',
    'debts',
  ])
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
  await click('Deuda')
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
  // Lleva al gasto: acá quedaría distinta de su división.
  expect(screen.queryByRole('button', { name: /Bar/ })).toBeNull()
  expect(screen.getByRole('link', { name: /Bar/ }).getAttribute('href')).toBe(
    '/movimientos/x?mes=2026-12',
  )
  await click(/Pizza/)
  await click('Borrar')
  expect(lastChanges()).toEqual([{ in: 'debts', id: 'pizza', data: null }])
})

it('copia la lista, o la abre en el chat de la persona', async () => {
  people[1] = { id: 'ana', name: 'Ana', phone: '5491155551234' }
  open('/personas/ana', [pizza, { ...pizza, id: 'pago', cents: -100_000, note: 'peluche' }])
  const message = 'Ana:\n20/12 5.000 Pizza\n20/12 -1.000 peluche\nTotal: 4.000'
  const link = new URL(screen.getByRole<HTMLAnchorElement>('link', { name: 'WhatsApp' }).href)
  expect(link.origin + link.pathname).toBe('https://wa.me/5491155551234')
  expect(link.searchParams.get('text')).toBe(message)

  const writeText = vi.fn(() => Promise.resolve())
  vi.stubGlobal('navigator', { ...navigator, clipboard: { writeText } })
  await click('Copiar')
  expect(writeText).toHaveBeenCalledWith(message)
  expect(screen.getByRole('status').textContent).toContain('Lista copiada')
  people[1] = { id: 'ana', name: 'Ana' }
})

it('cambia el nombre y el número', async () => {
  open('/personas/ana', [pizza])
  await click('Editar nombre y WhatsApp')
  await userEvent.type(screen.getByLabelText('Nombre'), ' B')
  await click('Guardar')
  expect(lastChanges()).toEqual([{ in: 'people', id: 'ana', data: { name: 'Ana B' } }])
  expect(screen.queryByLabelText('Nombre')).toBeNull()
})

it('solo se puede borrar a quien nunca tuvo anotaciones', async () => {
  open('/personas/ana', [{ ...pizza, closedOn: '2026-12-01' }])
  await click('Editar nombre y WhatsApp')
  expect(screen.queryByRole('button', { name: 'Borrar persona' })).toBeNull()
  expect(screen.getByText('Cerrada el 1 dic 2026')).toBeTruthy()
  cleanup()
  open('/personas/carla')
  await click('Editar nombre y WhatsApp')
  await click('Borrar persona')
  expect(lastChanges()).toEqual([{ in: 'people', id: 'carla', data: null }])
})
