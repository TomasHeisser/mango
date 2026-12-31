// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { type SavedClosing, startingPoint } from '../control/closing.ts'
import * as control from '../control/store.ts'
import { applyChanges } from '../data/changes.ts'
import { forgetDrafts } from '../shared/drafts.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import type { SavedDebt, SavedPerson } from './debts.ts'
import { PeoplePage } from './PeoplePage.tsx'
import { PersonPage } from './PersonPage.tsx'
import * as store from './store.ts'

vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('./store.ts', () => ({
  watchPeople: vi.fn(),
  watchDebts: vi.fn(),
  watchConfirmed: vi.fn(),
}))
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
const everyone: SavedPerson[] = [
  { id: 'beto', name: 'Beto' },
  { id: 'ana', name: 'Ana' },
  { id: 'carla', name: 'Carla' },
]

/** Si el servidor confirmó que la lista es esa. */
let isConfirmed = true
let people = everyone

function open(path: string, debts: SavedDebt[] = [], closings: SavedClosing[] = []) {
  const giving = (value: unknown) => (_: string, onChange: (value: never) => void) => {
    onChange(value as never)
    return () => {}
  }
  vi.mocked(store.watchPeople).mockImplementation(giving(people))
  vi.mocked(store.watchDebts).mockImplementation(giving(debts))
  vi.mocked(store.watchConfirmed).mockImplementation(giving(isConfirmed))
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
  isConfirmed = true
  people = everyone
  forgetDrafts()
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
  const [owed, owing, settled] = screen.getAllByRole('list')
  const names = (list?: HTMLElement) =>
    within(list as HTMLElement)
      .getAllByRole('link')
      .map(text)
  // La primera letra es la del círculo.
  expect(names(owed)).toEqual(['AAna$ 5.000'])
  expect(names(owing)).toEqual(['BBeto$ 1.000'])
  expect(names(settled)).toEqual(['CCarla'])
})

it('un nombre que empieza con un emoji lo muestra completo', () => {
  people = [{ id: 'tia', name: '👩🏽‍🚀 Tía' }]
  open('/personas')
  expect(screen.getByRole('link').textContent).toBe('👩🏽‍🚀👩🏽‍🚀 Tía')
})

it('invita a empezar solo si es seguro que no hay nadie', () => {
  people = []
  open('/personas')
  expect(screen.getByText(/Empezá agregando a cada persona/)).toBeDefined()
  cleanup()
  isConfirmed = false
  open('/personas')
  expect(screen.queryByText(/Empezá agregando/)).toBeNull()
  expect(screen.getByText(/^Sin conexión no podemos saber/)).toBeDefined()
})

it('al editar no pone el cursor en ningún campo, así no se abre el teclado', async () => {
  open('/personas/ana', [pizza])
  await click('Editar persona')
  expect(document.activeElement?.tagName).not.toBe('INPUT')
  await click('Cancelar')
  await click(/^Pizza/)
  expect(document.activeElement?.tagName).not.toBe('INPUT')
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

it('solo ofrece lo que se puede hacer con lo pendiente: una deuda se anota con el + de la barra', () => {
  open('/personas/ana', [{ ...pizza, closedOn: '2026-12-01' }])
  expect(screen.getByText('No hay nada pendiente entre ustedes.')).toBeTruthy()
  for (const name of ['Deuda', 'Pago', 'Copiar']) {
    expect(screen.queryByRole('button', { name })).toBeNull()
  }
  cleanup()
  open('/personas/ana', [pizza])
  expect(screen.getByRole('button', { name: 'Pago' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Deuda' })).toBeNull()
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

it('corregir o borrar una de un mes cerrado cambia lo mismo en los cierres', async () => {
  const closing = { ...startingPoint(0, 1_000_000), opening: 1_400_000, people: 500_000 }
  const closings = [
    { ...closing, id: '2026-11' },
    { ...closing, id: '2026-12', opening: 1_500_000 },
  ]
  open('/personas/ana', [{ ...pizza, date: '2026-11-20' }], closings)
  await click(/Pizza/)
  await userEvent.clear(screen.getByLabelText('Monto'))
  await userEvent.type(screen.getByLabelText('Monto'), '6000')
  await click('Guardar')
  expect(lastChanges()).toMatchObject([
    { in: 'debts', id: 'pizza', data: { cents: 600_000 } },
    { id: '2026-11', data: { opening: 1_400_000, people: 600_000 } },
    { id: '2026-12', data: { opening: 1_600_000, people: 600_000 } },
  ])
  await click('Deshacer')
  expect(lastChanges()).toMatchObject([
    { data: { cents: 500_000 } },
    { data: { opening: 1_400_000, people: 500_000 } },
    { data: { opening: 1_500_000, people: 500_000 } },
  ])

  await click(/Pizza/)
  await click('Borrar')
  expect(lastChanges()).toMatchObject([
    { in: 'debts', data: null },
    { id: '2026-11', data: { opening: 1_400_000, people: 0 } },
    { id: '2026-12', data: { opening: 1_000_000, people: 0 } },
  ])
})

it('una de antes de empezar se borra sin dejar una diferencia', async () => {
  const start = { ...startingPoint(0, 500_000), id: '2026-11' }
  const closing = { ...start, opening: 1_000_000, people: 500_000 }
  open('/personas/ana', [{ ...pizza, date: '2026-11-30' }], [closing])
  await click(/Pizza/)
  await click('Borrar')
  expect(lastChanges()).toMatchObject([
    { in: 'debts', data: null },
    { data: startingPoint(0, 500_000) },
  ])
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

describe('dos que pagan juntas', () => {
  const alone = [...people]
  beforeEach(() => {
    people[0] = { id: 'beto', name: 'Beto', partnerId: 'ana' }
    people[1] = { id: 'ana', name: 'Ana', partnerId: 'beto' }
  })
  afterEach(() => {
    people.splice(0, people.length, ...alone)
  })
  const shared = { ...pizza, note: 'Internet', movementId: 'x', cents: 340_000 }
  const debts = [
    shared,
    { ...shared, id: 'otra', personId: 'beto' },
    { ...pizza, id: 'bebidas', note: 'Bebidas', cents: 200_000 },
  ]

  it('son una sola fila, que abre la cuenta de las dos', async () => {
    open('/personas', debts)
    const row = screen.getByRole('link', { name: /Ana y Beto/ })
    expect(text(row)).toContain('Ana y Beto$ 8.800')
    expect(text(row.closest('section') as HTMLElement)).toMatch(/^Te deben/)
    await userEvent.click(row)
    expect(screen.getByRole('heading', { name: 'Ana y Beto' })).toBeTruthy()
    // Lo compartido va una sola vez, y lo propio dice de quién es.
    const rows = within(screen.getAllByRole('list')[0] as HTMLElement).getAllByRole('listitem')
    expect(rows.map(text)).toEqual([
      'Bebidas20 dic 2026 · Ana+$ 2.000',
      'Internet20 dic 2026 · De un gasto · $ 3.400 cada uno+$ 6.800',
    ])

    await userEvent.click(screen.getByRole('radio', { name: 'Beto' }))
    expect(screen.getByRole('heading', { name: 'Beto' })).toBeTruthy()
    expect(text(screen.getByRole('main'))).toContain('Te debe$ 3.400')
  })

  it('un pago por el total cierra las dos listas', async () => {
    open('/personas/ana?ver=juntos', debts)
    await click('Pago')
    expect(screen.getByLabelText<HTMLInputElement>('Cuánto te pagaron').value).toBe('8.800')
    await click('Anotar pago')
    const changes = lastChanges() ?? []
    expect(changes).toHaveLength(5)
    expect(changes.every(({ data }) => data && 'closedOn' in data)).toBe(true)
  })

  it('uno por menos pregunta de quién se descuenta', async () => {
    open('/personas/ana?ver=juntos', debts)
    await click('Pago')
    const amount = screen.getByLabelText('Cuánto te pagaron')
    await userEvent.clear(amount)
    await userEvent.type(amount, '3400')
    await click('Anotar pago')
    expect(screen.getByText('Elegí una persona')).toBeTruthy()
    expect(applyChanges).not.toHaveBeenCalled()
    const whose = screen.getByRole('group', { name: 'De quién se descuenta' })
    await userEvent.click(within(whose).getByLabelText('Beto'))
    await click('Anotar pago')
    // Beto queda a mano, y la lista de Ana sigue abierta.
    expect(lastChanges()).toMatchObject([
      { data: { personId: 'beto', cents: -340_000, closedOn: '2026-12-24' } },
      { id: 'otra', data: { closedOn: '2026-12-24' } },
    ])
  })

  it('corregir algo de una no la pasa a la otra', async () => {
    open('/personas/beto?ver=juntos', debts)
    await click(/^Bebidas/)
    await click('Guardar')
    expect(lastChanges()).toMatchObject([
      { in: 'debts', id: 'bebidas', data: { personId: 'ana', cents: 200_000 } },
    ])
    expect(lastChanges()?.[0]?.data).not.toHaveProperty('who')
  })

  it('se eligen y se separan al editar a una', async () => {
    open('/personas/ana', debts)
    await click('Editar persona')
    await userEvent.selectOptions(screen.getByLabelText(/^Paga junto con/), 'Nadie')
    await click('Guardar')
    expect(lastChanges()).toEqual([
      { in: 'people', id: 'ana', data: { name: 'Ana' } },
      { in: 'people', id: 'beto', data: { name: 'Beto' } },
    ])
  })
})

it('cambia el nombre y el número', async () => {
  open('/personas/ana', [pizza])
  await click('Editar persona')
  await userEvent.type(screen.getByLabelText('Nombre'), ' B')
  await click('Guardar')
  expect(lastChanges()).toEqual([{ in: 'people', id: 'ana', data: { name: 'Ana B' } }])
  expect(screen.queryByLabelText('Nombre')).toBeNull()
})

it('solo se puede borrar a quien nunca tuvo anotaciones', async () => {
  open('/personas/ana', [{ ...pizza, closedOn: '2026-12-01' }])
  await click('Editar persona')
  expect(screen.queryByRole('button', { name: 'Borrar persona' })).toBeNull()
  expect(screen.getByText('Cerrada el 1 dic 2026')).toBeTruthy()
  cleanup()
  open('/personas/carla')
  await click('Editar persona')
  await click('Borrar persona')
  expect(lastChanges()).toEqual([{ in: 'people', id: 'carla', data: null }])
})

it('conserva lo escrito de una persona al salir sin guardar, y Cancelar lo descarta', async () => {
  const name = () => screen.queryByLabelText<HTMLInputElement>('Nombre')
  open('/personas')
  await click('Agregar persona')
  await userEvent.type(screen.getByLabelText('Nombre'), 'Dani')
  cleanup()
  open('/personas/ana')
  expect(name()).toBeNull()
  await click('Editar persona')
  await userEvent.type(screen.getByLabelText('Nombre'), ' María')
  cleanup()

  open('/personas')
  expect(name()?.value).toBe('Dani')
  // El teclado taparía lo que se acaba de recuperar.
  expect(document.activeElement).not.toBe(name())
  await click('Cancelar')
  cleanup()
  open('/personas')
  expect(name()).toBeNull()
  cleanup()

  open('/personas/ana')
  expect(name()?.value).toBe('Ana María')
  await click('Guardar')
  expect(lastChanges()).toMatchObject([{ in: 'people', id: 'ana', data: { name: 'Ana María' } }])
})
