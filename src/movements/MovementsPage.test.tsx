// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { setLocked } from '../control/locks.ts'
import { applyChanges } from '../data/changes.ts'
import type { SavedDebt } from '../people/debts.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { draftOf, forgetDrafts } from '../shared/drafts.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { EditMovement } from './EditMovement.tsx'
import { MovementsPage } from './MovementsPage.tsx'
import { findInstallments, findMovement, type SavedMovement, watchMonth } from './store.ts'

/** Los meses cerrados. */
let closings: { id: string }[] = []
let debts: SavedDebt[] = []
const recurring = [{ id: 'internet', cents: 1_990_000, method: 'bank' }] as SavedRecurring[]
beforeEach(() => {
  debts = []
  closings = []
})

vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('../people/usePeople.ts', () => ({
  useDebts: () => debts,
  usePeople: () => [
    { id: 'x', name: 'Beto' },
    { id: 'y', name: 'Carla' },
  ],
}))
vi.mock('../tags/store.ts', () => ({
  watchTags: (_: string, onChange: (tags: unknown) => void) => {
    onChange([
      { id: 'viaje', name: 'Viaje', archived: false },
      { id: 'mudanza', name: 'Mudanza', archived: true },
    ])
    return () => {}
  },
}))
vi.mock('../recurring/useRecurring.ts', () => ({ useRecurring: () => recurring }))
vi.mock('../control/useClosings.ts', () => ({ useClosings: () => closings }))
vi.mock('./store.ts', () => ({
  countUses: () => Promise.resolve(new Map([['nafta', 3]])),
  watchMonth: vi.fn(),
  findInstallments: vi.fn(),
  findMovement: vi.fn(() => Promise.resolve(undefined)),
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

async function open(path: string, movements = [pizza, salary]) {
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
  // Primero averigua cuáles son las categorías habituales.
  await act(async () => {})
}

const rows = () =>
  screen.getAllByRole('listitem').map((row) => row.textContent?.replace(/\u00a0/g, ' '))

beforeEach(() => {
  vi.clearAllMocks()
  forgetDrafts()
  closeNotice()
})
afterEach(cleanup)

it('agrupa por día y muestra signo, categoría, medio y si falta sincronizar', async () => {
  await open('/movimientos?mes=2026-12')
  expect(screen.getAllByRole('heading', { level: 3 }).map((day) => day.textContent)).toEqual([
    'Domingo 20',
    'Martes 1',
  ])
  expect(rows()).toEqual([
    'Pizza−$ 18.750,50Salidas · Efectivo · Sin sincronizar',
    'Sueldo+$ 900.000',
  ])
})

it('suma los gastos de cada día, sin contar ingresos ni pendientes, y pliega lo que falta', async () => {
  const total = () =>
    screen.getByText(/^Gastos del día/).parentElement?.textContent?.replace(/\u00a0/g, ' ')
  const others = [
    { ...pizza, id: 'a', cents: 100_000 },
    { ...pizza, id: 'b', cents: 5_000_000, status: 'pending' as const, note: 'Luz' },
    { ...pizza, id: 'c', cents: 9_000_000, kind: 'income' as const },
  ]
  await open('/movimientos?mes=2026-12', [pizza, salary, ...others])
  expect(total()).toBe('Gastos del día −$ 19.750,50')
  expect(screen.getByText(/^Salió/).textContent?.replace(/\u00a0/g, ' ')).toBe('Salió $ 19.750,50')
  const upcoming = screen.getByText('Lo que viene (1)').closest('details')
  expect(upcoming?.open).toBe(false)
  expect(upcoming?.textContent).toContain('Luz')
})

it('al tocar uno se corrige, y lo que no se cambió queda igual', async () => {
  await open('/movimientos?mes=2026-12')
  await userEvent.click(screen.getByRole('link', { name: /Pizza/ }))

  const amount = screen.getByLabelText<HTMLInputElement>('Monto')
  expect(amount.value).toBe('18.750,50')
  await userEvent.clear(amount)
  await userEvent.type(amount, '20.000')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

  const fields = {
    kind: 'expense',
    status: 'confirmed',
    cents: 2_000_000,
    date: '2026-12-20',
    categoryId: 'salidas',
    note: 'Pizza',
    method: 'cash',
  }
  const { calls } = vi.mocked(applyChanges).mock
  expect(calls).toEqual([['ana', [{ in: 'movements', id: 'pizza', fields }]]])
  expect(screen.getByRole('status').textContent).toContain('Cambios guardados')

  await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(calls[1]).toEqual([
    'ana',
    [{ in: 'movements', id: 'pizza', fields: { ...fields, cents: pizza.cents } }],
  ])
})

it('al corregir, las categorías habituales van primero, igual que al cargar', async () => {
  await open('/movimientos/pizza?mes=2026-12')
  const group = within(screen.getByRole('group', { name: 'Categoría' }))
  const offered = group.getAllByRole<HTMLInputElement>('radio')
  expect(offered[0]?.labels?.[0]?.textContent).toBe('Nafta')
})

it('al borrar ofrece deshacer', async () => {
  await open('/movimientos/pizza?mes=2026-12')
  await userEvent.click(screen.getByRole('button', { name: 'Borrar' }))
  const { calls } = vi.mocked(applyChanges).mock
  expect(calls).toEqual([['ana', [{ in: 'movements', id: 'pizza', data: null }]]])

  await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
  // Con todo lo que tenía, también cuándo se cargó.
  const { id, unsynced: _, ...data } = pizza
  expect(calls[1]).toEqual(['ana', [{ in: 'movements', id, data }]])
  expect(screen.queryByRole('button', { name: 'Deshacer' })).toBeNull()
})

it('un fijo se omite en lugar de borrarse, y deja de verse en la lista', async () => {
  const internet: SavedMovement = { ...pizza, id: 'internet', note: 'Internet', recurringId: 'a' }
  await open('/movimientos/internet?mes=2026-12', [internet, { ...salary, status: 'skipped' }])
  await userEvent.click(screen.getByRole('button', { name: 'Omitir este mes' }))
  const { calls } = vi.mocked(applyChanges).mock
  const change = { in: 'movements', id: 'internet' }
  expect(calls).toEqual([['ana', [{ ...change, fields: { status: 'skipped' } }]]])
  expect(rows()).toHaveLength(1)

  await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(calls[1]).toEqual(['ana', [{ ...change, fields: { status: 'confirmed' } }]])
})

it('avisa si el movimiento ya no está, por ejemplo porque se borró en otro dispositivo', async () => {
  await open('/movimientos/otro?mes=2026-12')
  expect(await screen.findByText(/ya no está/)).toBeDefined()
})

it('si es de otro mes, lo encuentra igual', async () => {
  vi.mocked(findMovement).mockResolvedValueOnce({ ...pizza, date: '2027-01-01' })
  await open('/movimientos/pizza?mes=2026-11', [])
  await vi.waitFor(() => expect(vi.mocked(watchMonth).mock.lastCall?.[1]).toBe('2027-01'))
})

it('en un mes cerrado pide confirmar antes de corregir', async () => {
  closings = [{ id: '2026-12' }]
  await open('/movimientos/pizza?mes=2026-12')
  expect(screen.queryByRole('button', { name: 'Guardar' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Corregir igual' }))
  expect(screen.getByRole('button', { name: 'Guardar' })).toBeDefined()
  setLocked('2026-12', true)
})

const owed = {
  id: 'd',
  personId: 'x',
  cents: 500_000,
  date: pizza.date,
  note: 'Pizza',
  movementId: 'pizza',
}
const sent = () => vi.mocked(applyChanges).mock.lastCall?.[1]

it('un gasto ya cargado se puede dividir, y se puede deshacer', async () => {
  await open('/movimientos/pizza?mes=2026-12', [{ ...pizza, cents: 1_800_000 }])
  await userEvent.click(screen.getByRole('checkbox', { name: 'Beto' }))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(sent()).toMatchObject([
    { in: 'movements', id: 'pizza', data: { cents: 900_000, others: 900_000, createdAt: 2 } },
    { in: 'debts', data: { personId: 'x', cents: 900_000, note: 'Pizza', movementId: 'pizza' } },
  ])
  await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
  expect(sent()).toMatchObject([
    { in: 'movements', id: 'pizza', data: { cents: 1_800_000 } },
    { in: 'debts', data: null },
  ])
})

it('en uno dividido se ve el total, y se cambian el monto y con quién', async () => {
  debts = [owed]
  await open('/movimientos/pizza?mes=2026-12', [{ ...pizza, cents: 700_000, others: 500_000 }])
  expect(screen.getByLabelText<HTMLInputElement>('Monto').value).toBe('12.000')
  // Las partes no eran iguales: se muestran como estaban.
  expect(screen.getByLabelText<HTMLInputElement>('Le toca a Beto').value).toBe('5.000')
  await userEvent.click(screen.getByRole('button', { name: 'Volver a partes iguales' }))
  await userEvent.click(screen.getByRole('checkbox', { name: 'Carla' }))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(sent()).toMatchObject([
    { in: 'movements', id: 'pizza', data: { cents: 400_000, others: 800_000 } },
    { in: 'debts', id: 'd', data: { personId: 'x', cents: 400_000 } },
    { in: 'debts', data: { personId: 'y', cents: 400_000 } },
  ])
})

it('si pagó otra persona, se corrige mi parte y lo que le debo', async () => {
  debts = [{ ...owed, cents: -700_000 }]
  await open('/movimientos/pizza?mes=2026-12', [{ ...pizza, cents: 700_000, method: 'other' }])
  expect(screen.getByText(/Pagó Beto/)).toBeDefined()
  expect(screen.queryByRole('radio', { name: 'Efectivo' })).toBeNull()
  const amount = screen.getByLabelText('Monto')
  await userEvent.clear(amount)
  await userEvent.type(amount, '8.000')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(sent()).toMatchObject([
    { in: 'movements', id: 'pizza', data: { cents: 800_000, method: 'other' } },
    { in: 'debts', id: 'd', data: { cents: -800_000 } },
  ])
})

it('si alguien ya saldó no se cambia el monto, y borrarlo borra lo que deben', async () => {
  const shared = { ...pizza, others: 500_000 }
  debts = [{ ...owed, closedOn: '2026-12-21' }]
  await open('/movimientos/pizza?mes=2026-12', [shared])
  expect(screen.queryByLabelText('Monto')).toBeNull()
  await userEvent.type(screen.getByLabelText('Descripción (opcional)'), ' grande')
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toMatchObject([
    { in: 'movements', id: 'pizza', data: { note: 'Pizza grande', others: 500_000 } },
    { in: 'debts', id: 'd', data: { note: 'Pizza grande' } },
  ])
  cleanup()
  debts = [owed]
  await open('/movimientos/pizza?mes=2026-12', [shared])
  await userEvent.click(screen.getByRole('button', { name: 'Borrar' }))
  await vi.waitFor(() =>
    expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toEqual([
      { in: 'movements', id: 'pizza', data: null },
      { in: 'debts', id: 'd', data: null },
    ]),
  )
})

it('de una compra en cuotas borra las que faltan pagar', async () => {
  const second: SavedMovement = {
    ...pizza,
    status: 'pending',
    method: 'credit',
    purchasedOn: '2026-10-05',
    installment: 2,
    installments: 3,
    purchaseId: 'primera',
  }
  vi.mocked(findInstallments).mockResolvedValue([
    { ...second, id: 'primera', status: 'confirmed' },
    second,
    { ...second, id: 'tercera' },
  ])
  await open('/movimientos/pizza?mes=2026-12', [second])
  expect(screen.getByText('Compra del 5 oct 2026 · Cuota 2 de 3')).toBeDefined()
  await userEvent.click(screen.getByRole('button', { name: 'Borrar las cuotas sin pagar' }))
  expect(await screen.findByText('Cuotas sin pagar borradas')).toBeDefined()
  expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toEqual([
    { in: 'movements', id: 'pizza', data: null },
    { in: 'movements', id: 'tercera', data: null },
  ])
})

describe('omitir un fijo que se pagó dividido', () => {
  const internet: SavedMovement = {
    ...pizza,
    id: 'internet',
    note: 'Internet',
    cents: 995_000,
    others: 995_000,
    recurringId: 'internet',
    unsynced: false,
  }
  const debt = { ...owed, cents: 995_000, note: 'Internet', movementId: 'internet' }
  const skip = () => screen.queryByRole('button', { name: 'Omitir este mes' })
  const show = () => open('/movimientos/internet?mes=2026-12', [internet])

  it('borra también lo que debían los demás, y se puede deshacer', async () => {
    debts = [debt]
    await show()
    await userEvent.click(skip() as HTMLElement)
    const { others: _, id: __, unsynced: ___, ...data } = internet
    expect(sent()).toEqual([
      { in: 'movements', id: 'internet', data: { ...data, cents: 1_990_000, status: 'skipped' } },
      { in: 'debts', id: 'd', data: null },
    ])

    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(sent()).toMatchObject([
      { id: 'internet', data: { ...data, others: 995_000 } },
      { id: 'd', data: { cents: 995_000 } },
    ])
  })

  it('si pagó otra persona, vuelve a ser como el fijo y ya no le debo', async () => {
    debts = [{ ...debt, cents: -995_000 }]
    const { others: _, ...mine } = internet
    await open('/movimientos/internet?mes=2026-12', [{ ...mine, method: 'other' }])
    await userEvent.click(skip() as HTMLElement)
    expect(sent()).toMatchObject([
      { data: { status: 'skipped', cents: 1_990_000, method: 'bank' } },
      { id: 'd', data: null },
    ])
  })

  it('si alguien ya pagó, avisa y no lo permite', async () => {
    debts = [debt, { id: 'p', personId: 'x', cents: -100_000, date: '2026-12-22', note: 'Pago' }]
    await show()
    expect(skip()).toBeNull()
    expect(screen.getByText(/^Hay un pago con Beto/)).toBeDefined()
    cleanup()

    debts = [{ ...debt, closedOn: '2026-12-22' }]
    await show()
    expect(skip()).toBeNull()
    expect(
      screen.getByText(/^La cuenta con Beto ya se saldó.*Si esa plata se devolvió/),
    ).toBeDefined()
  })
})

it('al quitar una etiqueta se borra, también en algo dividido', async () => {
  await open('/movimientos/pizza?mes=2026-12', [{ ...pizza, tagIds: ['mudanza'] }])
  // Está archivada, pero como ya la tenía se puede ver y quitar.
  expect(screen.getByText('Etiquetas: Mudanza')).toBeDefined()
  await userEvent.click(screen.getByRole('button', { name: 'Mudanza' }))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  const change = vi.mocked(applyChanges).mock.lastCall?.[1][0]?.fields ?? {}
  // Presente y sin valor: así se borra el dato guardado.
  expect('tagIds' in change && change.tagIds === undefined).toBe(true)
  cleanup()

  await open('/movimientos/pizza?mes=2026-12', [{ ...pizza, others: 100, tagIds: ['viaje'] }])
  await userEvent.click(screen.getByRole('button', { name: 'Viaje' }))
  await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
  expect(vi.mocked(applyChanges).mock.lastCall?.[1][0]?.data).not.toHaveProperty('tagIds')
})

describe('lo escrito al editar', () => {
  const note = () => screen.getByLabelText<HTMLInputElement>('Descripción (opcional)')
  const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
  const path = '/movimientos/pizza?mes=2026-12'
  /** Lo escribe, y se va a otra pantalla sin guardar. */
  const leaveHalfway = async (saved?: SavedMovement[]) => {
    await open(path, saved)
    await userEvent.type(note(), ' con amigos')
    cleanup()
  }
  /** Llega un cambio de otro dispositivo con la pantalla abierta. */
  const receive = (movements: SavedMovement[]) =>
    act(() => vi.mocked(watchMonth).mock.lastCall?.[2](movements, true))

  it('se conserva al ir a mirar otra cosa, se nota y se guarda', async () => {
    await leaveHalfway()
    await open(path)
    expect(note().value).toBe('Pizza con amigos')
    expect(screen.getByText('Tenés cambios sin guardar.')).toBeDefined()
    await click('Guardar')
    expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toMatchObject([
      { id: 'pizza', fields: { note: 'Pizza con amigos' } },
    ])
    cleanup()
    await open(path)
    expect(screen.queryByText('Tenés cambios sin guardar.')).toBeNull()
  })

  it('es de ese movimiento y de esa persona', async () => {
    await leaveHalfway()
    await open('/movimientos/sueldo?mes=2026-12')
    expect(note().value).toBe('')
    expect(draftOf('otra', 'movimiento/pizza')).toBeUndefined()
  })

  it('se puede descartar, y deshacer', async () => {
    await leaveHalfway()
    await open(path)
    await click('Descartar')
    expect(note().value).toBe('Pizza')
    await click('Deshacer')
    expect(note().value).toBe('Pizza con amigos')
  })

  it('si quedó como estaba, no hay nada sin guardar', async () => {
    await open(path)
    await userEvent.type(note(), 's{Backspace}')
    cleanup()
    await open(path)
    expect(screen.queryByText('Tenés cambios sin guardar.')).toBeNull()
  })

  it('si el original cambió, no lo pisa sin elegir', async () => {
    await leaveHalfway()
    await open(path, [{ ...pizza, cents: 100_000 }])
    expect(screen.getByRole('alert').textContent).toContain('Esto cambió mientras lo corregías')
    await click('Guardar')
    expect(applyChanges).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(screen.getByRole('alert'))

    await click('Seguir con lo mío')
    expect(note().value).toBe('Pizza con amigos')
    await click('Guardar')
    expect(applyChanges).toHaveBeenCalledOnce()
  })

  it('avisa también si cambia con la pantalla abierta, y se puede ver lo nuevo', async () => {
    await open(path)
    await userEvent.type(note(), ' con amigos')
    receive([{ ...pizza, note: 'Empanadas' }])
    expect(note().value).toBe('Pizza con amigos')
    await click('Ver lo nuevo')
    expect(note().value).toBe('Empanadas')
  })

  it('sin nada escrito, muestra lo nuevo', async () => {
    await open(path)
    receive([{ ...pizza, note: 'Empanadas' }])
    expect(note().value).toBe('Empanadas')
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('terminar de sincronizar no es un cambio', async () => {
    await leaveHalfway()
    await open(path, [{ ...pizza, unsynced: false }])
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('si alguien saldó mientras tanto, el monto escrito no reemplaza a mi parte', async () => {
    const shared = { ...pizza, cents: 700_000, others: 500_000 }
    debts = [owed]
    await leaveHalfway([shared])
    debts = [{ ...owed, closedOn: '2026-12-21' }]
    await open(path, [shared])
    await click('Seguir con lo mío')
    await click('Guardar')
    expect(sent()?.[0]).toMatchObject({ data: { cents: 700_000, note: 'Pizza con amigos' } })
  })

  it('si se borró, dice que lo escrito no se guardó', async () => {
    await leaveHalfway()
    await open(path, [])
    expect(await screen.findByText(/Lo que habías cambiado no se guardó/)).toBeDefined()
  })
})
