// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { forgetBalances } from '../control/Balances.tsx'
import type { Check, SavedClosing } from '../control/closing.ts'
import { watchCheck, watchClosings } from '../control/store.ts'
import { applyChanges } from '../data/changes.ts'
import {
  addMovements,
  findMovement,
  type SavedMovement,
  watchMonth,
  watchSince,
} from '../movements/store.ts'
import type { SavedDebt, SavedPerson } from '../people/debts.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { watchRecurring } from '../recurring/store.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { MonthPage } from './MonthPage.tsx'

vi.mock('../movements/store.ts', () => ({
  addMovements: vi.fn(() => Promise.resolve()),
  findMovement: vi.fn(() => Promise.resolve(undefined)),
  watchMonth: vi.fn(),
  watchSince: vi.fn(),
  watchPayments: vi.fn(() => () => {}),
  watchDollarMovements: vi.fn(() => () => {}),
  watchUnpaidCredit: vi.fn(() => () => {}),
}))
vi.mock('../plans/store.ts', () => ({ watchPlans: () => () => {}, watchDollars: () => () => {} }))
vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('../people/store.ts', () => ({
  watchDebts: (_: string, onChange: (debts: SavedDebt[]) => void) => {
    onChange(debts)
    return () => {}
  },
  watchPeople: (_: string, onChange: (people: SavedPerson[]) => void) => {
    onChange([
      { id: 'x', name: 'Ana' },
      { id: 'y', name: 'Beto' },
      { id: 'z', name: 'Carla' },
    ])
    return () => {}
  },
}))
vi.mock('../control/store.ts', () => ({
  watchCheck: vi.fn(),
  watchClosings: vi.fn(),
  watchMatched: () => () => {},
}))
vi.mock('../recurring/store.ts', () => ({
  watchRecurring: vi.fn(),
}))
vi.mock('../categories/store.ts', () => ({
  watchCategories: (_: string, onChange: (categories: unknown) => void) => {
    onChange(starterCategories)
    return () => {}
  },
}))

let debts: SavedDebt[] = []

const lunch: SavedMovement = {
  id: '1',
  kind: 'expense',
  status: 'confirmed',
  cents: 1_250_000,
  date: '2026-11-10',
  categoryId: 'salidas',
  note: '',
  method: 'bank',
  createdAt: 0,
  unsynced: false,
}

const internet: SavedRecurring = {
  id: 'internet',
  name: 'Internet',
  kind: 'expense',
  categoryId: 'internet',
  cents: 1_990_000,
  method: 'bank',
  every: 1,
  start: '2026-12',
  end: null,
  day: 15,
  order: 0,
  paused: false,
}
const pay: SavedRecurring = { ...internet, id: 'sueldo', name: 'Sueldo', kind: 'income', day: null }
const pending = (recurring: SavedRecurring): SavedMovement => ({
  ...lunch,
  id: `2026-12-${recurring.id}`,
  kind: recurring.kind,
  status: 'pending',
  cents: recurring.cents,
  date: '2026-12-15',
  note: recurring.name,
  recurringId: recurring.id,
})

function withData(recurring: SavedRecurring[], movements: SavedMovement[] = [], fromServer = true) {
  vi.mocked(watchRecurring).mockImplementation((_, onChange) => {
    onChange(recurring)
    return () => {}
  })
  vi.mocked(watchMonth).mockImplementation((_, __, onChange) => {
    onChange(movements, fromServer)
    return () => {}
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  forgetBalances()
  closeNotice()
  debts = []
  withData([])
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24) })
  vi.mocked(watchMonth).mockImplementation((_, month, onChange) => {
    onChange(month === '2026-11' ? [lunch] : [], true)
    return () => {}
  })
})
beforeEach(() => withControl([], []))
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const giving = (value: unknown) => (_: string, onChange: (value: never) => void) => {
  onChange(value as never)
  return () => {}
}
/** Los cierres, y los movimientos posteriores al último. */
function withControl(closings: SavedClosing[], since: SavedMovement[], check: Check | null = null) {
  vi.mocked(watchClosings).mockImplementation(giving(closings))
  vi.mocked(watchCheck).mockImplementation(giving(check))
  vi.mocked(watchSince).mockImplementation((_, __, onChange) => {
    onChange(since, true)
    return () => {}
  })
}

const open = (path = '/') =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Notice />
      <MonthPage userId="ana" />
    </MemoryRouter>,
  )
/** Lo que se mandó a guardar, en orden. */
const sent = () => vi.mocked(applyChanges).mock.calls.map(([, changes]) => changes)
const text = () => screen.getByRole('main').textContent?.replace(/\u00a0/g, ' ')

it('empieza en el mes actual y, si está vacío, invita a cargar', () => {
  open()
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Diciembre 2026')
  expect(screen.getByRole('link', { name: 'Cargar uno' }).getAttribute('href')).toBe('/nuevo')
})

it('permite ir a otro mes y ver sus totales', async () => {
  open()
  await userEvent.click(screen.getByRole('link', { name: 'Ir a Noviembre de 2026' }))
  expect(text()).toContain('Neto del mes-$ 12.500')
  expect(text()).toContain('Entró$ 0')
  expect(text()).toContain('Salidas$ 12.500')
})

it('cada grupo muestra cuánto pesa, y al abrirlo lleva a los gastos de cada categoría', async () => {
  const taxi = { ...lunch, id: '2', categoryId: 'uber', cents: 3_750_000 }
  withData([], [lunch, taxi, { ...taxi, id: '3', categoryId: 'moto-patente', cents: 1_000 }])
  open()
  expect(text()).toContain('TransporteUber, Patente moto$ 37.51075 %')
  expect(text()).toContain('OcioSalidas$ 12.50025 %')
  expect(screen.queryByRole('link', { name: /Uber/ })).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: /^Transporte/ }))
  expect(screen.getByRole('link', { name: /Uber/ }).textContent).toContain('37.500')
  await userEvent.click(screen.getByRole('button', { name: /^Transporte/ }))
  expect(screen.queryByRole('link', { name: /Uber/ })).toBeNull()
})

const Where = () => <p>{JSON.stringify(useLocation().state.filters)}</p>

it('Entró y Salió llevan a los movimientos que los suman', async () => {
  render(
    <MemoryRouter initialEntries={['/?mes=2026-11']}>
      <Routes>
        <Route path="/" element={<MonthPage userId="ana" />} />
        <Route path="/movimientos/buscar" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  )
  // Sin ingresos no hay nada para ver.
  expect(screen.queryByRole('link', { name: /^Entró/ })).toBeNull()
  await userEvent.click(screen.getByRole('link', { name: /^Salió \$/ }))
  expect(JSON.parse(document.body.textContent ?? '')).toMatchObject({
    kinds: ['expense'],
    status: 'confirmed',
    from: '2026-11-01',
    to: '2026-11-30',
  })
})

it('al cambiar de mes sigue mostrando el anterior, con su nombre, hasta tener el nuevo', async () => {
  open('/?mes=2026-11')
  let answer = () => {}
  vi.mocked(watchMonth).mockImplementation((_, __, onChange) => {
    answer = () => onChange([{ ...lunch, cents: 800_000 }], true)
    return () => {}
  })
  await userEvent.click(screen.getByRole('link', { name: 'Ir a Diciembre de 2026' }))
  expect(screen.getByRole('heading', { level: 2, name: / 2026$/ }).textContent).toBe(
    'Noviembre 2026',
  )
  expect(text()).toContain('Salidas$ 12.500')
  act(answer)
  expect(text()).toContain('Diciembre 2026')
  expect(text()).toContain('Salidas$ 8.000')
})

it('al cambiar de mes queda una sola tarjeta, la del mes elegido', async () => {
  vi.mocked(watchMonth).mockImplementation((_, month, onChange) => {
    onChange([{ ...lunch, date: `${month}-10`, cents: Number(month.slice(5)) * 100_000 }], true)
    return () => {}
  })
  open()
  for (const month of ['Noviembre', 'Octubre']) {
    await userEvent.click(screen.getByRole('link', { name: `Ir a ${month} de 2026` }))
  }
  expect(screen.getAllByText('Entró')).toHaveLength(1)
  expect(text()).toContain('Salió$ 10.000')
})

it('si el mes nuevo tarda, no deja los datos del anterior', async () => {
  open('/?mes=2026-11')
  vi.mocked(watchMonth).mockReturnValue(() => {})
  await userEvent.click(screen.getByRole('link', { name: 'Ir a Diciembre de 2026' }))
  await screen.findByText('Cargando…', {}, { timeout: 2000 })
  expect(text()).toContain('Diciembre 2026')
  expect(text()).not.toContain('Salidas')
})

it('ignora un mes mal escrito en la dirección', () => {
  open('/?mes=2026-99')
  expect(screen.getByRole('heading', { level: 2 }).textContent).toBe('Diciembre 2026')
})

it('sin conexión no afirma que el mes está vacío', () => {
  vi.mocked(watchMonth).mockImplementation((_, __, onChange) => {
    onChange([], false)
    return () => {}
  })
  open()
  expect(text()).toContain('Sin conexión no podemos saber')
  expect(text()).not.toContain('Todavía no hay movimientos')
})

it('avisa que está cargando si la respuesta tarda, sin decir que no hay nada', async () => {
  vi.mocked(watchMonth).mockReturnValue(() => {})
  open()
  expect(text()).not.toContain('Cargando')
  await screen.findByText('Cargando…', {}, { timeout: 2000 })
  expect(text()).not.toContain('Todavía no hay movimientos')
})

it('explica qué hacer si no se pueden leer los datos', () => {
  vi.mocked(watchMonth).mockImplementation((_, __, ___, onError) => {
    onError()
    return () => {}
  })
  open()
  expect(text()).toContain('No pudimos leer tus movimientos')
})

describe('apertura del mes', () => {
  it('sin fijos no ocupa lugar', () => {
    open()
    expect(text()).not.toContain('fijos')
  })
  it.each([true, false])('copia los fijos que corresponden (con conexión: %s)', async (online) => {
    withData([pay, internet, { ...internet, id: 'c', start: '2027-01' }], [], online)
    open()
    expect(text()).toContain('Sueldo, Internet.')
    await userEvent.click(screen.getByRole('button', { name: 'Abrir diciembre' }))
    expect(addMovements).toHaveBeenCalledExactlyOnceWith(
      'ana',
      new Map([
        ['2026-12-sueldo', expect.objectContaining({ status: 'pending', date: '2026-12-01' })],
        ['2026-12-internet', expect.objectContaining({ note: 'Internet', date: '2026-12-15' })],
      ]),
    )
  })

  it('muestra primero lo vencido, después el orden de los fijos, y no los suma', () => {
    const phone = { ...internet, id: 'celular', name: 'Celular', day: 28 }
    withData(
      [pay, phone, internet],
      [pending(internet), { ...pending(phone), date: '2026-12-28' }, pending(pay)],
    )
    open()
    const items = screen.getAllByRole('listitem').map((item) => item.textContent)
    expect(items.map((item) => item?.replace(/\u00a0/g, ' '))).toEqual([
      'Internetvenció el 15$ 19.900Pagar',
      'Sueldo+$ 19.900Cobrar',
      'Celularvence el 28$ 19.900Pagar',
    ])
    expect(text()).toContain('Neto del mes$ 0')
    expect(text()).toContain('Falta pagar $ 39.800')
    expect(text()).toContain('Falta cobrar$ 19.900')
    expect(screen.queryByRole('button', { name: /Abrir/ })).toBeNull()
  })

  it('si se agregó un fijo después de abrir, ofrece sumarlo', async () => {
    withData([pay, internet], [pending(pay)])
    open()
    expect(text()).toContain('Hay fijos que no están en este mes')
    await userEvent.click(screen.getByRole('button', { name: 'Agregar como pendientes' }))
    expect([...(vi.mocked(addMovements).mock.lastCall?.[1].keys() ?? [])]).toEqual([
      '2026-12-internet',
    ])
  })
})

describe('pendientes', () => {
  const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))
  const amount = () => screen.getByRole<HTMLInputElement>('textbox', { name: /monto real/ })

  it('confirma con la fecha de hoy y propone el nuevo monto para el próximo mes', async () => {
    withData([internet], [pending(internet)])
    open()
    await click('Pagar Internet')
    // El teclado se abre solo al tocar el monto.
    expect(screen.queryByRole('textbox', { name: /monto real/ })).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: /^Cambiar el monto/ }))
    expect(amount().value).toBe('19.900')
    // El monto queda seleccionado: lo que se escribe lo reemplaza.
    await userEvent.keyboard('21.500{Enter}')

    const paid = { status: 'confirmed', cents: 2_150_000, date: '2026-12-24' }
    // El fijo va aparte: si el servidor lo rechazara, el pago queda guardado igual.
    expect(sent()).toEqual([
      [{ in: 'movements', id: '2026-12-internet', fields: paid }],
      [{ in: 'recurring', id: 'internet', fields: { cents: 2_150_000 } }],
    ])

    // Deshacer vuelve todo a como estaba, también lo que se propone el próximo mes.
    await click('Deshacer')
    const before = { status: 'pending', cents: 1_990_000, date: '2026-12-15' }
    expect(sent().slice(2)).toEqual([
      [{ in: 'movements', id: '2026-12-internet', fields: before }],
      [{ in: 'recurring', id: 'internet', fields: { cents: 1_990_000 } }],
    ])
  })

  it('la fila se va de a poco, sin demorar el guardado, y no estorba si se deshace', async () => {
    const animations: { onfinish?: () => void; cancel: () => void }[] = []
    Element.prototype.animate = vi.fn(() => {
      const animation = { cancel: vi.fn() }
      animations.push(animation)
      return animation as unknown as Animation
    })
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: false }))
    // Como la base: avisa el cambio en el momento.
    let send = (_: SavedMovement[]) => {}
    withData([internet])
    vi.mocked(watchMonth).mockImplementation((_, __, onChange) => {
      send = (movements) => act(() => onChange(movements, true))
      onChange([pending(internet)], true)
      return () => {}
    })
    const leaving = () => document.querySelector('li[inert]')?.textContent
    open()

    await userEvent.click(screen.getByRole('button', { name: 'Pagar Internet' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    expect(applyChanges).toHaveBeenCalledOnce()
    send([{ ...pending(internet), status: 'confirmed' }])
    expect(leaving()).toContain('Internet')
    expect(text()).not.toContain('Todo al día')

    act(() => animations.at(-1)?.onfinish?.())
    expect(leaving()).toBeUndefined()
    expect(text()).toContain('Todo al día')

    vi.unstubAllGlobals()
    Reflect.deleteProperty(Element.prototype, 'animate')
  })

  it('si el monto no cambió, no toca el fijo', async () => {
    withData([pay], [pending(pay)])
    open()
    await click('Cobrar Sueldo')
    await click('Confirmar')
    expect(sent()).toMatchObject([[{ in: 'movements' }]])
  })

  it.each(['', '0', 'hola'])('no confirma con el monto "%s"', async (value) => {
    withData([internet], [pending(internet)])
    open()
    await click('Pagar Internet')
    await userEvent.click(screen.getByRole('button', { name: /^Cambiar el monto/ }))
    await userEvent.clear(amount())
    if (value) await userEvent.type(amount(), value)
    await click('Confirmar')
    expect(screen.getByRole('alert').textContent).toContain('Escribí un monto')
    expect(applyChanges).not.toHaveBeenCalled()
  })

  it('el estimado incluye lo que falta, y desaparece cuando no queda nada', () => {
    withData([internet], [{ ...lunch, kind: 'income', cents: 5_000_000 }, pending(internet)])
    open()
    expect(text()).toContain('Neto del mes$ 50.000')
    expect(text()).toContain('Entró$ 50.000Salió$ 0')
    expect(text()).toContain('Estimado a fin de mes$ 30.100')
    expect(text()).not.toContain('Falta cobrar')
    cleanup()
    withData([internet], [lunch])
    open()
    expect(text()).not.toContain('Estimado')
  })

  it('uno sin descripción se reconoce por su categoría', () => {
    withData([], [{ ...pending(internet), note: '' }])
    open()
    expect(screen.getByRole('button', { name: 'Pagar Salidas' })).toBeDefined()
  })

  it('permite omitirlo solo por este mes', async () => {
    withData([internet], [pending(internet)])
    open()
    await click('Pagar Internet')
    await click('Omitir este mes')
    const change = { in: 'movements', id: '2026-12-internet', fields: { status: 'skipped' } }
    expect(sent()).toEqual([[change]])
  })

  it('una compra con crédito dividida no se omite: lo que deben los demás es por toda la compra', async () => {
    const dinner = { ...lunch, note: 'Cena', status: 'pending' as const, others: 250_000 }
    withData([], [{ ...dinner, date: '2026-12-01', method: 'credit' }])
    open()
    await click('Pagar Cena')
    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Omitir este mes' })).toBeNull()
  })

  it('uno sin descripción se divide sin inventarle una', async () => {
    withData([internet], [{ ...pending(internet), note: '' }])
    open()
    await click('Pagar Salidas')
    await userEvent.click(screen.getByText('Dividir con alguien'))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ana' }))
    await click('Confirmar')
    // Quien debe sí lee la categoría en su lista.
    expect(sent()[0]).toMatchObject([{ data: { note: '' } }, { data: { note: 'Salidas' } }])
  })

  it('el resumen de la tarjeta se paga junto, con la parte de otros aparte', async () => {
    const shoes = { ...lunch, id: 'zapatillas', date: '2026-12-01', method: 'credit' as const }
    const credit = { ...shoes, status: 'pending' as const, installment: 2, installments: 6 }
    withData([], [credit, { ...credit, id: 'cena', note: 'Cena', others: 250_000 }])
    open()
    expect(text()).toContain('Resumen de la tarjeta$ 27.500, con $ 2.500 de otros')
    expect(text()).toContain('CenaCrédito · Cuota 2 de 6 · Dividido$ 12.500')
    await click('Pagar todo')
    const paid = { status: 'confirmed', date: '2026-12-24' }
    expect(sent()).toEqual([
      [
        { in: 'movements', id: 'zapatillas', fields: paid },
        { in: 'movements', id: 'cena', fields: paid },
      ],
    ])
  })

  it('muestra los que ya están listos y permite deshacer', async () => {
    withData(
      [internet, pay],
      [
        { ...pending(internet), status: 'confirmed', date: '2026-12-20' },
        { ...pending(pay), status: 'skipped' },
        { ...lunch, date: '2026-12-02' },
      ],
    )
    open()
    expect(text()).toContain('Listos (2)Internet−$ 19.900DeshacerSueldoOmitido en este mesDeshacer')
    await click('Deshacer Internet')
    const fields = { status: 'pending', date: '2026-12-15' }
    expect(sent()).toEqual([[{ in: 'movements', id: '2026-12-internet', fields }]])
  })

  it('al abrirse queda a la vista, y no detrás de la barra', async () => {
    // Como en Chrome, donde devuelve una promesa: React no la tiene que tomar como limpieza.
    const show = vi
      .spyOn(Element.prototype, 'scrollIntoView')
      .mockReturnValue(Promise.resolve() as never)
    withData([internet], [pending(internet)])
    open()
    await click('Pagar Internet')
    expect(show).toHaveBeenCalledExactlyOnceWith({ block: 'nearest' })
    expect(show.mock.contexts[0]).toBe(
      screen.getByRole('button', { name: 'Confirmar' }).closest('form'),
    )
    await click('Cancelar')
    expect(screen.getByRole('button', { name: 'Pagar Internet' })).toBeDefined()
    show.mockRestore()
  })

  it('se divide al pagarlo: la deuda aparece recién ahí, y el fijo recuerda el total', async () => {
    withData([internet], [{ ...pending(internet), cents: 4_000_000 }])
    open()
    await click('Pagar Internet')
    await userEvent.click(screen.getByText('Dividir con alguien'))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Ana' }))
    await click('Ana: 1 parte. Cambiar')
    await userEvent.click(screen.getByRole('checkbox', { name: 'Beto' }))
    expect(applyChanges).not.toHaveBeenCalled()
    await click('Confirmar')
    expect(sent()[0]).toMatchObject([
      {
        in: 'movements',
        id: '2026-12-internet',
        data: { status: 'confirmed', cents: 1_000_000, others: 3_000_000, date: '2026-12-24' },
      },
      { in: 'debts', data: { personId: 'x', cents: 2_000_000, note: 'Internet' } },
      { in: 'debts', data: { personId: 'y', cents: 1_000_000 } },
    ])
    expect(sent().slice(1)).toEqual([
      [{ in: 'recurring', id: 'internet', fields: { cents: 4_000_000, split: 'x=2,y=1' } }],
    ])
  })

  it('propone la división guardada en el fijo, sin quien ya no está en Personas', async () => {
    withData([{ ...internet, split: 'x=1,se-fue=1' }], [{ ...pending(internet), cents: 2_400_000 }])
    open()
    expect(text()).toContain('Con Ana')
    await click('Pagar Internet')
    await click('Confirmar')
    expect(sent()[0]).toMatchObject([
      { data: { cents: 1_200_000, others: 1_200_000 } },
      { data: { personId: 'x', cents: 1_200_000 } },
    ])
  })

  it('propone la división de la última vez, y se puede cambiar', async () => {
    const id = '2026-11-internet'
    const owed = { id: 'a', personId: 'x', date: '2026-11-05', note: 'Internet', movementId: id }
    debts = [
      { ...owed, cents: 1_000_000, closedOn: '2026-11-20' },
      { ...owed, id: 'b', personId: 'y', cents: 500_000 },
    ]
    const november = { ...pending(internet), id, cents: 500_000, others: 1_500_000 }
    vi.mocked(findMovement).mockResolvedValue({ ...november, status: 'confirmed' })
    withData([internet], [{ ...pending(internet), cents: 2_400_000 }])
    open()
    // Ana paga por dos: con otro total, la cuenta se ajusta.
    expect(await screen.findByText(/Con 2 personas/)).toBeDefined()
    await click('Pagar Internet')
    await vi.waitFor(() => expect(text()).toContain('Tu parte $ 6.000'))
    await userEvent.click(screen.getByText('Dividido con Ana y Beto'))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Carla' }))
    await userEvent.click(screen.getByRole('checkbox', { name: 'Beto' }))
    await click('Confirmar')
    expect(sent()[0]).toMatchObject([
      { data: { cents: 600_000, others: 1_800_000 } },
      { data: { personId: 'x', cents: 1_200_000 } },
      { data: { personId: 'z', cents: 600_000 } },
    ])
  })

  it('no confirma si las partes de la última vez ya no entran en el total', async () => {
    const id = '2026-11-internet'
    const owed = { id: 'a', personId: 'x', date: '2026-11-05', note: 'Internet', movementId: id }
    debts = [{ ...owed, cents: 1_900_000 }]
    withData([internet], [{ ...pending(internet), cents: 1_500_000 }])
    open()
    await click('Pagar Internet')
    await click('Confirmar')
    expect(screen.getByRole('alert').textContent).toContain('más que el total')
    expect(applyChanges).not.toHaveBeenCalled()
  })

  it('deshacer uno dividido vuelve con el total y sin deudas, salvo que alguien ya haya saldado', async () => {
    const paid = { ...pending(internet), status: 'confirmed' as const, date: '2026-12-20' }
    const owed = { id: 'd', personId: 'x', date: paid.date, note: 'Internet', movementId: paid.id }
    debts = [{ ...owed, cents: 995_000 }]
    withData([internet], [{ ...paid, cents: 995_000, others: 995_000 }])
    open()
    await click('Deshacer Internet')
    const back = { status: 'pending', cents: 1_990_000, date: '2026-12-15', method: 'bank' }
    expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toEqual([
      { in: 'movements', id: paid.id, data: expect.not.objectContaining({ others: 995_000 }) },
      { in: 'debts', id: 'd', data: null },
    ])
    expect(vi.mocked(applyChanges).mock.lastCall?.[1][0]?.data).toMatchObject(back)
    cleanup()

    // Si pagó otra persona no se sabe el total: vuelve con el del fijo.
    debts = [{ ...owed, cents: -500_000 }]
    withData([internet], [{ ...paid, cents: 500_000, method: 'other' }])
    open()
    await click('Deshacer Internet')
    expect(vi.mocked(applyChanges).mock.lastCall?.[1][0]?.data).toMatchObject(back)
    cleanup()

    debts = [{ ...owed, cents: 995_000, closedOn: '2026-12-22' }]
    withData([internet], [{ ...paid, cents: 995_000, others: 995_000 }])
    open()
    expect(screen.queryByRole('button', { name: 'Deshacer Internet' })).toBeNull()
    cleanup()

    // Tampoco con un pago parcial: quedaría suelto.
    const payment = { id: 'p', personId: 'x', cents: -100_000, date: '2026-12-22', note: 'Pago' }
    debts = [{ ...owed, cents: 995_000 }, payment]
    open()
    expect(screen.queryByRole('button', { name: 'Deshacer Internet' })).toBeNull()
  })
})

describe('la cuenta central', () => {
  const november: SavedClosing = {
    id: '2026-11',
    opening: 0,
    cash: 1_000_000,
    bank: 9_000_000,
    people: 0,
    card: 0,
    ahead: 0,
    imported: false,
  }
  const december = { ...lunch, date: '2026-12-02' }
  const january = { ...lunch, id: 'enero', date: '2027-01-02' }

  it('suma con cuánto empezó el mes, también en el estimado', () => {
    withData([internet], [december, pending(internet)])
    withControl([november], [december])
    open()
    expect(text()).toContain('Estimado a fin de mes$ 67.600')
    expect(text()).toContain('Deberías tener$ 87.500Anotá cuánto tenés')
    expect(text()).toContain('Empezaste el mes con $ 100.000')
  })

  it('con los saldos anotados, lo principal es cuánto hay, y un toque lleva al control', async () => {
    withControl([november], [december], {
      date: '2026-12-24',
      cash: 1_000_000,
      bank: 7_000_000,
      difference: 0,
    })
    withData([], [december])
    vi.stubGlobal('matchMedia', () => Object.assign(new EventTarget(), { matches: true }))
    open()
    expect(text()).toContain('Tenés$ 80.000')
    const compare = screen.getByRole('button', { name: /^Deberías tener/ })
    const show = vi.spyOn(Element.prototype, 'scrollIntoView')
    await userEvent.click(compare)
    expect(show).toHaveBeenCalledExactlyOnceWith({ block: 'center', behavior: 'instant' })
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Control' }))
    show.mockRestore()

    // Lo que se escribe ahí cambia el número a la vez.
    await userEvent.type(screen.getByLabelText('Efectivo'), '17.500')
    expect(text()).toContain('Tenés$ 87.500')
    expect(text()).toContain('Coincide')
    vi.unstubAllGlobals()
  })

  it('si los saldos son de otro día, lo dice junto al número', () => {
    withControl([november], [], {
      date: '2026-12-20',
      cash: 1_000_000,
      bank: 9_000_000,
      difference: 0,
    })
    open()
    expect(text()).toContain('Tenés, al 20/12$ 100.000')
  })

  it('si falta cerrar el mes anterior, avisa que el saldo es provisorio', () => {
    withData([], [january])
    withControl([november], [december, january])
    open('/?mes=2027-01')
    expect(text()).toContain('Empezó con$ 87.500')
    expect(text()).toContain('El saldo es provisorio hasta cerrar diciembre')
    expect(screen.queryByLabelText('Efectivo')).toBeNull()
  })

  it('ofrece cerrar el mes recién sobre el final', () => {
    withControl([november], [])
    open()
    // Aunque no tenga movimientos, se pueden escribir los saldos.
    expect(screen.getByLabelText('Efectivo')).toBeDefined()
    expect(screen.queryByRole('link', { name: 'Cerrar diciembre' })).toBeNull()
    cleanup()
    vi.setSystemTime(new Date(2026, 11, 25))
    open()
    expect(screen.getByRole('link', { name: 'Cerrar diciembre' })).toBeDefined()
  })

  it('un mes cerrado se bloquea, y se puede corregir o volver a abrir', async () => {
    const paid = { ...pending(internet), status: 'confirmed' as const, date: '2026-11-10' }
    withData([internet], [paid])
    withControl([november], [])
    open('/?mes=2026-11')
    expect(text()).toContain('Cerró con$ 100.000Empezó con$ 0')
    expect(text()).toContain('Sin identificar: Sobran $ 119.900')
    expect(screen.queryByRole('button', { name: 'Deshacer Internet' })).toBeNull()

    await userEvent.click(screen.getByRole('button', { name: 'Corregir' }))
    expect(screen.getByRole('button', { name: 'Deshacer Internet' })).toBeDefined()
    await userEvent.click(screen.getByRole('button', { name: 'Bloquear' }))

    await userEvent.click(screen.getByRole('button', { name: 'Volver a abrir' }))
    expect(applyChanges).toHaveBeenCalledExactlyOnceWith('ana', [
      { in: 'closings', id: '2026-11', data: null },
    ])
  })

  it('el mes del punto de partida dice con cuánto se empezó y lleva a corregirlo', () => {
    withData([])
    withControl([{ ...november, opening: 10_000_000 }], [])
    open('/?mes=2026-11')
    expect(text()).toContain('Cerró con$ 100.000')
    expect(text()).not.toContain('Todavía no hay movimientos')
    const link = screen.getByRole('link', { name: 'Corregir saldo inicial' })
    expect(link.getAttribute('href')).toBe('/ajustes/saldo-inicial')
    expect(screen.queryByRole('button', { name: 'Volver a abrir' })).toBeNull()
  })

  it('si no se puede leer la cuenta, igual muestra el mes', () => {
    withData([], [december])
    vi.mocked(watchClosings).mockImplementation((_, __, onError) => {
      onError()
      return () => {}
    })
    open()
    expect(text()).toContain('Neto del mes-$ 12.500')
  })
})
