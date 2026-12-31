// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation, useNavigationType } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { watchCategories } from '../categories/store.ts'
import { applyChanges } from '../data/changes.ts'
import { PaneContext } from '../navigation/pane.ts'
import type { SavedDebt } from '../people/debts.ts'
import { today } from '../shared/dates.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { emptyValues, forgetDraft, keepDraft } from './draft.ts'
import { NewMovement } from './NewMovement.tsx'
import { addMovement, countUses, downloadHistory, findMovement, readHistory } from './store.ts'

/** Los meses cerrados. */
let closings: { id: string; [name: string]: unknown }[] = []
let debts: SavedDebt[] = []
beforeEach(() => {
  closings = []
  debts = []
})

vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('../people/store.ts', () => ({
  watchDebts: (_: string, onChange: (debts: unknown) => void) => {
    onChange(debts)
    return () => {}
  },
  watchPeople: (_: string, onChange: (people: unknown) => void) => {
    onChange([
      { id: 'ana', name: 'Ana' },
      { id: 'beto', name: 'Beto' },
    ])
    return () => {}
  },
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
vi.mock('../control/useClosings.ts', () => ({ useClosings: () => closings }))
vi.mock('./store.ts', () => ({
  addMovement: vi.fn(() => Promise.resolve()),
  countUses: vi.fn(() => Promise.resolve(new Map([['kiosco', 3]]))),
  downloadHistory: vi.fn(() => Promise.resolve(false)),
  findMovement: vi.fn(() => Promise.resolve(undefined)),
  readHistory: vi.fn(() =>
    Promise.resolve([
      { kind: 'expense', categoryId: 'nafta', note: 'ypf ruta' },
      { kind: 'expense', categoryId: 'delivery', note: 'pizza con amigos' },
    ]),
  ),
}))
vi.mock('../market/useMarket.ts', () => ({ useMarket: () => undefined }))
vi.mock('../categories/store.ts', () => ({ watchCategories: vi.fn() }))

/** Dice a qué dirección se llegó, y si fue volviendo. */
function BackTo() {
  return `Volvió a ${useLocation().pathname} (${useNavigationType()})`
}

const open = async () => {
  render(
    <MemoryRouter initialEntries={['/nuevo']}>
      <Notice />
      <Routes>
        <Route path="/nuevo" element={<NewMovement userId="ana" />} />
        <Route path="/" element={<p>Pantalla del mes</p>} />
        <Route path="/personas/:id" element={<p>Pantalla de la persona</p>} />
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByRole('button', { name: 'Guardar' })
}

beforeEach(async () => {
  forgetDraft()
  vi.mocked(addMovement).mockClear()
  vi.mocked(applyChanges).mockClear()
  vi.mocked(watchCategories).mockImplementation((_, onChange) => {
    onChange(starterCategories)
    return () => {}
  })
  closeNotice()
  await open()
})
afterEach(cleanup)

/** Las categorías de la primera grilla. */
const radios = () =>
  within(screen.getByRole('group', { name: 'Categoría' })).getAllByRole<HTMLInputElement>('radio')
const nameOf = (radio: HTMLInputElement) => radio.parentElement?.textContent
const offered = () => radios().map(nameOf)
const checked = () =>
  radios()
    .filter(({ checked }) => checked)
    .map(nameOf)

/** Elige una categoría aunque no esté entre las primeras. */
const pick = async (name: string) => {
  if (!screen.queryByRole('radio', { name })) {
    await userEvent.click(screen.getByRole('button', { name: 'Todas' }))
  }
  await userEvent.click(screen.getByRole('radio', { name }))
}
const save = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
/** Toca una palabra de la frase, que pasa a decir lo otro. */
const turn = (label: string, now: string) =>
  userEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}: ${now}\\.`) }))

it('con monto y categoría alcanza: el resto ya viene elegido', async () => {
  // El monto tiene el foco al abrir, así que se escribe directo.
  await userEvent.keyboard('12.500')
  await userEvent.click(screen.getByRole('radio', { name: 'Kiosco' }))
  await save()

  expect(addMovement).toHaveBeenCalledExactlyOnceWith('ana', {
    kind: 'expense',
    status: 'confirmed',
    cents: 1_250_000,
    date: today(),
    categoryId: 'kiosco',
    note: '',
    method: 'bank',
  })
  expect(screen.getByRole('status').textContent).toBe('Gasto guardado')
  expect(screen.getByText('Pantalla del mes')).toBeDefined()
})

it('suma varios montos y guarda solo el total', async () => {
  await userEvent.keyboard('4500')
  await userEvent.click(screen.getByRole('button', { name: 'Sumar otro monto' }))
  // El cursor sigue en el monto, así no se cierra el teclado.
  await userEvent.keyboard('1200')
  expect(screen.getByLabelText<HTMLInputElement>('Monto').value).toBe('4.500+1.200')
  expect(screen.getByText(/^= \$.5\.700$/)).toBeDefined()
  await userEvent.click(screen.getByRole('radio', { name: 'Kiosco' }))
  await save()
  expect(addMovement).toHaveBeenCalledWith('ana', expect.objectContaining({ cents: 570_000 }))
})

it('muestra primero la categoría más usada de los últimos tres meses y agrupa las demás', async () => {
  expect(offered()).toHaveLength(7)
  expect(offered().slice(0, 2)).toEqual(['Kiosco', 'Supermercado'])
  await userEvent.click(screen.getByRole('button', { name: 'Todas' }))
  expect(screen.getByRole('group', { name: 'Casa' }).textContent).not.toContain('Alquiler')
  expect(countUses).toHaveBeenCalledWith('ana', expect.stringMatching(/^20\d\d-\d\d-01$/))
})

it('la elegida en Todas queda a la vista, en el último lugar, y las demás se guardan', async () => {
  const before = offered()
  await pick('Viajes')
  expect(offered()).toEqual([...before.slice(0, -1), 'Viajes'])
  expect(offered()).toHaveLength(7)
  expect(checked()).toEqual(['Viajes'])
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Viajes' }))
  // Una que ya estaba a la vista no cambia de lugar.
  await pick('Kiosco')
  await pick('Supermercado')
  expect(offered().slice(0, 2)).toEqual(['Kiosco', 'Supermercado'])

  // Con las flechas se pasa por varias: no se guardan en la primera.
  await userEvent.click(screen.getByRole('button', { name: 'Todas' }))
  screen.getByRole('radio', { name: 'Kiosco' }).focus()
  await userEvent.keyboard('{ArrowRight}')
  expect(checked()).toEqual(['Supermercado'])
  expect(screen.getByRole('button', { name: 'Menos' })).toBeDefined()
})

it('permite cambiar tipo, medio, fecha y descripción', async () => {
  await userEvent.click(screen.getByRole('radio', { name: 'Kiosco' }))
  await userEvent.click(screen.getByRole('radio', { name: 'Ingreso' }))
  expect(screen.queryByRole('radio', { name: 'Kiosco' })).toBeNull()

  await userEvent.type(screen.getByLabelText('Monto'), '800,50')
  await userEvent.click(screen.getByRole('radio', { name: 'Ventas' }))
  await userEvent.type(screen.getByLabelText('Descripción (opcional)'), '  Libros usados ')
  await userEvent.clear(screen.getByLabelText('Fecha'))
  await userEvent.type(screen.getByLabelText('Fecha'), '2026-11-30')
  await turn('Medio', 'banco')
  await save()

  expect(addMovement).toHaveBeenCalledExactlyOnceWith('ana', {
    kind: 'income',
    status: 'confirmed',
    cents: 80_050,
    date: '2026-11-30',
    categoryId: 'ventas',
    note: 'Libros usados',
    method: 'cash',
  })
})

it('dice en una frase lo que se va a guardar', async () => {
  const phrase = () => screen.getByRole('main').textContent
  expect(phrase()).toContain('en una categoría hoy, con ')
  await pick('Kiosco')
  await turn('Medio', 'banco')
  expect(phrase()).toContain('en Kiosco hoy, con efectivo')
  await userEvent.click(screen.getByRole('radio', { name: 'Ingreso' }))
  expect(phrase()).toContain('de una categoría hoy, en efectivo')
})

it('explica qué falta y no guarda', async () => {
  expect(screen.queryByText('Elegí una categoría')).toBeNull()
  await save()

  expect(screen.getByText('Escribí un monto, por ejemplo 12.500')).toBeDefined()
  expect(screen.getByText('Elegí una categoría')).toBeDefined()
  expect(document.activeElement).toBe(screen.getByLabelText('Monto'))
  expect(addMovement).not.toHaveBeenCalled()
})

it('si solo falta la categoría, lo dice junto al título y lleva ahí', async () => {
  await userEvent.keyboard('12.500')
  await save()
  const group = screen.getByRole('group', { name: 'Categoría' })
  // Antes de los botones, así no queda debajo de toda la lista.
  expect(group.textContent).toMatch(/^CategoríaElegí una categoría/)
  expect(group.contains(document.activeElement)).toBe(true)
})

it('avisa si el servidor lo rechaza, y el aviso no desaparece solo', async () => {
  vi.mocked(addMovement).mockRejectedValueOnce(new Error('permission-denied'))
  await userEvent.keyboard('100')
  await userEvent.click(screen.getByRole('radio', { name: 'Kiosco' }))
  await save()
  expect(await screen.findByText(/no se pudo guardar/)).toBeDefined()
})

it('conserva lo escrito al salir y volver, y deja empezar de nuevo', async () => {
  await userEvent.keyboard('12500')
  await userEvent.click(screen.getByRole('radio', { name: 'Kiosco' }))
  cleanup()
  await open()
  const amount = () => screen.getByLabelText<HTMLInputElement>('Monto').value
  expect(amount()).toBe('12.500')
  expect(checked()).toEqual(['Kiosco'])

  await userEvent.click(screen.getByRole('button', { name: 'Empezar de nuevo' }))
  expect(amount()).toBe('')
  cleanup()
  await open()
  expect(screen.queryByRole('button', { name: 'Empezar de nuevo' })).toBeNull()
})

it('después de guardar empieza vacío', async () => {
  await userEvent.keyboard('12500')
  await userEvent.click(screen.getByRole('radio', { name: 'Kiosco' }))
  await save()
  cleanup()
  await open()
  expect(screen.getByLabelText<HTMLInputElement>('Monto').value).toBe('')
})

const writeNote = (text: string) =>
  userEvent.type(screen.getByLabelText('Descripción (opcional)'), text)

it('sugiere la categoría según la descripción, y alcanza con guardar', async () => {
  await userEvent.keyboard('9000')
  await writeNote('pizza')
  expect(checked()).toEqual(['Delivery'])
  // También lo dice donde se está escribiendo.
  expect(screen.getByText('Categoría sugerida: Delivery')).toBeDefined()
  const options = [...document.querySelectorAll('datalist option')]
  expect(options.map((option) => option.getAttribute('value'))).toEqual(['pizza con amigos'])
  await save()
  expect(addMovement).toHaveBeenCalledWith(
    'ana',
    expect.objectContaining({ categoryId: 'delivery', note: 'pizza' }),
  )
})

it('nunca cambia una categoría ya elegida, tampoco si se tocó la sugerida', async () => {
  await userEvent.click(screen.getByRole('radio', { name: 'Kiosco' }))
  await writeNote('pizza')
  expect(checked()).toEqual(['Kiosco'])

  cleanup()
  forgetDraft()
  await open()
  await writeNote('pizza')
  await userEvent.click(screen.getByRole('radio', { name: 'Delivery' }))
  await userEvent.clear(screen.getByLabelText('Descripción (opcional)'))
  await writeNote('ypf')
  expect(checked()).toEqual(['Delivery'])
  expect(screen.queryByText(/sugerida/)).toBeNull()
})

it('en un dispositivo nuevo trae el último año y lo vuelve a leer', async () => {
  cleanup()
  vi.mocked(readHistory).mockClear().mockResolvedValueOnce([])
  vi.mocked(downloadHistory).mockResolvedValueOnce(true)
  await open()
  await vi.waitFor(() => expect(readHistory).toHaveBeenCalledTimes(2))
  await writeNote('ypf')
  expect(checked()).toEqual(['Nafta'])
})

it('con el mes ya cerrado propone el primer día abierto, y no acepta uno cerrado', async () => {
  cleanup()
  closings = [{ id: '2098-12' }]
  await open()
  const date = screen.getByLabelText<HTMLInputElement>('Fecha')
  expect(date.value).toBe('2099-01-01')
  await userEvent.clear(date)
  await userEvent.type(date, '2098-12-31')
  await save()
  expect(screen.getByText('Diciembre de 2098 está cerrado. En Mes lo podés corregir')).toBeDefined()
  expect(addMovement).not.toHaveBeenCalled()
})

describe('dividir y comprar con crédito', () => {
  const click = (role: string, name: string) => userEvent.click(screen.getByRole(role, { name }))
  const changes = () => vi.mocked(applyChanges).mock.lastCall?.[1]
  const text = () => screen.getByRole('main').textContent?.replaceAll('\u00a0', ' ')

  beforeEach(async () => {
    await userEvent.type(screen.getByLabelText('Monto'), '30.000')
    await pick('Salidas')
  })

  it('divide en partes iguales: solo la mía es un gasto', async () => {
    await userEvent.click(screen.getByText('Dividir con alguien'))
    await click('checkbox', 'Ana')
    await click('checkbox', 'Beto')
    expect(text()).toContain('Dividido con Ana y Beto')
    expect(text()).toContain('Tu parteCuenta como gasto$ 10.000')
    expect(screen.getByLabelText<HTMLInputElement>('Le toca a Ana').value).toBe('10.000')
    await save()
    expect(addMovement).not.toHaveBeenCalled()
    expect(changes()).toMatchObject([
      { in: 'movements', data: { cents: 1_000_000, others: 2_000_000, method: 'bank' } },
      { in: 'debts', data: { personId: 'ana', cents: 1_000_000 } },
      { in: 'debts', data: { personId: 'beto', cents: 1_000_000 } },
    ])
  })

  it('ofrece primero a las personas con las que más se anota, como en una deuda', async () => {
    cleanup()
    debts = [{ id: '1', personId: 'beto', cents: 1_000, date: today(), note: '' }]
    await open()
    await userEvent.click(screen.getByText('Dividir con alguien'))
    const names = screen
      .getAllByRole<HTMLInputElement>('checkbox')
      .map((box) => box.labels?.[0]?.textContent)
    expect(names).toEqual(['BBeto', 'AAna'])
  })

  it('quien paga por dos pone el doble, y se puede cambiar cualquier parte', async () => {
    const amount = (name: string) => screen.getByLabelText<HTMLInputElement>(`Le toca a ${name}`)
    await userEvent.click(screen.getByText('Dividir con alguien'))
    await click('checkbox', 'Ana')
    await click('button', 'Ana: 1 parte. Cambiar')
    expect(amount('Ana').value).toBe('20.000')
    await click('checkbox', 'Beto')
    expect([amount('Ana').value, amount('Beto').value]).toEqual(['15.000', '7.500'])

    // Lo que se le saca a alguien queda en mi parte: lo de los demás no cambia.
    await userEvent.clear(amount('Ana'))
    await userEvent.type(amount('Ana'), '12.000')
    expect(amount('Beto').value).toBe('7.500')
    expect(text()).toContain('Tu parteCuenta como gasto$ 10.500')
    await click('button', 'Volver a partes iguales')
    expect([amount('Ana').value, amount('Beto').value]).toEqual(['10.000', '10.000'])
  })

  it('repite el último grupo con un toque, también por cuántos paga cada persona', async () => {
    cleanup()
    const owed = { id: '1', date: '2026-12-20', note: 'Limpieza', movementId: 'limpieza' }
    debts = [
      { ...owed, personId: 'ana', cents: 2_000 },
      { ...owed, id: '2', personId: 'beto', cents: 1_000 },
    ]
    vi.mocked(findMovement).mockResolvedValueOnce({
      cents: 1_000,
      others: 3_000,
      id: 'limpieza',
    } as never)
    await open()
    await userEvent.click(screen.getByText('Dividir con alguien'))
    const again = await screen.findByRole('button', { name: /^Como la última vez/ })
    // Se va al elegir a alguien: arriba de los círculos los correría.
    const last = screen.getByRole('checkbox', { name: 'Beto' })
    expect(last.compareDocumentPosition(again)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    await userEvent.click(again)
    expect(screen.getByLabelText<HTMLInputElement>('Le toca a Ana').value).toBe('15.000')
    expect(screen.queryByRole('button', { name: /^Como la última vez/ })).toBeNull()
  })

  it('a mano y si pagó otra persona, y no deja guardar partes imposibles', async () => {
    await userEvent.click(screen.getByText('Dividir con alguien'))
    await click('checkbox', 'Ana')
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Quién pagó' })).getByRole('radio', { name: 'Ana' }),
    )
    await userEvent.clear(screen.getByLabelText('Le toca a Ana'))
    await userEvent.type(screen.getByLabelText('Le toca a Ana'), '40000')
    await save()
    expect(screen.getByText('Las partes suman más que el total')).toBeDefined()
    expect(applyChanges).not.toHaveBeenCalled()

    await userEvent.clear(screen.getByLabelText('Le toca a Ana'))
    await userEvent.type(screen.getByLabelText('Le toca a Ana'), '25000')
    await save()
    expect(changes()).toMatchObject([
      { in: 'movements', data: { cents: 500_000, method: 'other' } },
      { in: 'debts', data: { personId: 'ana', cents: -500_000 } },
    ])
  })

  it('agrega a alguien nuevo con Enter, sin guardar el gasto', async () => {
    await userEvent.click(screen.getByText('Dividir con alguien'))
    await userEvent.type(screen.getByLabelText('Otra persona'), 'Carla{Enter}')
    expect(changes()).toMatchObject([{ in: 'people', data: { name: 'Carla' } }])
    expect(screen.queryByText('Pantalla del mes')).toBeNull()
  })

  it('con crédito propone el mes siguiente y crea una cuota por mes', async () => {
    const date = screen.getByLabelText('Fecha')
    await userEvent.clear(date)
    await userEvent.type(date, '2098-11-20')
    await click('button', 'Con crédito')
    expect(text()).toContain('Cuenta como gasto en diciembre')
    await userEvent.selectOptions(screen.getByLabelText('Cuotas'), '3')
    expect(text()).toContain('3 cuotas de $ 10.000')
    await save()
    expect(changes()).toMatchObject([
      { data: { date: '2098-12-01', status: 'pending', installment: 1, cents: 1_000_000 } },
      { data: { date: '2099-01-01', purchasedOn: '2098-11-20', installment: 2 } },
      { data: { date: '2099-02-01', installments: 3 } },
    ])
  })
})

it('al comprar dólares se puede anotar cuántos, sin que sea obligatorio', async () => {
  await userEvent.keyboard('160000')
  expect(screen.queryByLabelText('Cuántos dólares (opcional)')).toBeNull()
  await pick('Dólares')
  await userEvent.type(screen.getByLabelText('Cuántos dólares (opcional)'), 'cien')
  await save()
  expect(addMovement).not.toHaveBeenCalled()
  await userEvent.clear(screen.getByLabelText('Cuántos dólares (opcional)'))
  await userEvent.type(screen.getByLabelText('Cuántos dólares (opcional)'), '100')
  await save()
  expect(addMovement).toHaveBeenCalledWith(
    'ana',
    expect.objectContaining({ categoryId: 'dolares', cents: 16_000_000, usd: 10_000 }),
  )
})

it('se etiqueta con una que ya existe o con una nueva, y las archivadas no se ofrecen', async () => {
  await userEvent.keyboard('12.500')
  await userEvent.click(screen.getByRole('radio', { name: 'Kiosco' }))
  await userEvent.click(screen.getByText('Etiquetar'))
  expect(screen.queryByRole('button', { name: 'Mudanza' })).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Viaje' }))
  const name = screen.getByLabelText('Nueva etiqueta')
  await userEvent.type(name, 'viaje{Enter}')
  expect(screen.getByText('Ya hay una etiqueta con ese nombre')).toBeDefined()
  await userEvent.clear(name)
  await userEvent.type(name, 'Cumpleaños{Enter}')

  const [, [created] = []] = vi.mocked(applyChanges).mock.lastCall ?? []
  expect(created).toMatchObject({ in: 'tags', data: { name: 'Cumpleaños', archived: false } })
  await save()
  expect(vi.mocked(addMovement).mock.lastCall?.[1].tagIds).toEqual(['viaje', created?.id])
})

describe('deuda', () => {
  const click = (name: string) => userEvent.click(screen.getByRole('radio', { name }))
  const pick = (name: string) => userEvent.click(screen.getByRole('checkbox', { name }))

  it('se anota sin pasar por la persona, con lo que ya se había escrito', async () => {
    await userEvent.keyboard('4500')
    await click('Deuda')
    const amount = screen.getByLabelText<HTMLInputElement>('Monto')
    expect(amount.value).toBe('4.500')
    // En el teléfono abriría el teclado.
    expect(document.activeElement).not.toBe(amount)
    await save()
    expect(screen.getByText('Elegí una persona')).toBeDefined()
    expect(applyChanges).not.toHaveBeenCalled()

    await userEvent.type(screen.getByLabelText('Descripción (opcional)'), 'Entradas')
    await pick('Beto')
    await turn('Quién debe', 'Me debe')
    expect(document.body.textContent).toContain('Le debo')
    await save()
    expect(applyChanges).toHaveBeenCalledExactlyOnceWith('ana', [
      expect.objectContaining({
        in: 'debts',
        data: { personId: 'beto', cents: -450_000, note: 'Entradas', date: today() },
      }),
    ])
    expect(screen.getByText('Pantalla de la persona')).toBeDefined()
  })

  const closed = {
    id: '2026-11',
    opening: 0,
    cash: 0,
    bank: 0,
    people: 0,
    card: 0,
    ahead: 0,
    imported: false,
  }

  const openFrom = async (state: object) => {
    cleanup()
    render(
      <MemoryRouter initialEntries={['/personas/ana', { pathname: '/nuevo', state }]}>
        <Notice />
        <Routes>
          <Route path="/nuevo" element={<NewMovement userId="ana" />} />
          <Route path="/personas/:id" element={<BackTo />} />
        </Routes>
      </MemoryRouter>,
    )
    await screen.findByRole('button', { name: 'Guardar' })
  }

  it('desde una persona ya viene elegida, al guardar vuelve a ella y se puede deshacer', async () => {
    closings = [closed]
    await openFrom({ cameFromApp: true, debt: { personId: 'ana' } })
    await userEvent.type(screen.getByLabelText('Monto'), '1000')
    const date = screen.getByLabelText('Fecha')
    await userEvent.clear(date)
    await userEvent.type(date, '2026-11-10')
    await save()
    // Es de antes de empezar: cambia el punto de partida, igual que desde Personas.
    expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toMatchObject([
      { in: 'debts', data: { personId: 'ana', cents: 100_000, date: '2026-11-10' } },
      { in: 'closings', id: '2026-11', data: { opening: 100_000, people: 100_000 } },
    ])
    expect(screen.getByText('Volvió a /personas/ana (POP)')).toBeDefined()
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toMatchObject([
      { in: 'debts', data: null },
      { in: 'closings', data: { people: 0 } },
    ])
  })

  it('se le anota a varias personas a la vez, y se deshace para todas', async () => {
    closings = [closed]
    await openFrom({ cameFromApp: true, debt: { personId: 'ana' } })
    await userEvent.type(screen.getByLabelText('Monto'), '1000')
    expect(screen.queryByText('El monto es')).toBeNull()
    await pick('Beto')
    expect(screen.getByRole('button', { name: /^Quién debe: Me deben/ })).toBeDefined()
    await click('Para cada una')
    expect(screen.getByText(/1\.000 cada una, .*2\.000 en total/)).toBeDefined()
    const date = screen.getByLabelText('Fecha')
    await userEvent.clear(date)
    await userEvent.type(date, '2026-11-10')
    await save()
    // El cierre se corrige una sola vez, por las dos.
    expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toMatchObject([
      { in: 'debts', data: { personId: 'ana', cents: 100_000 } },
      { in: 'debts', data: { personId: 'beto', cents: 100_000 } },
      { in: 'closings', id: '2026-11', data: { people: 200_000 } },
    ])
    expect(screen.getByText('Volvió a /personas/ana (POP)')).toBeDefined()
    expect(screen.getByText('2 deudas anotadas')).toBeDefined()
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toMatchObject([
      { in: 'debts', data: null },
      { in: 'debts', data: null },
      { in: 'closings', data: { people: 0 } },
    ])
  })

  const saved = () =>
    (vi.mocked(applyChanges).mock.lastCall?.[1] ?? []).map(({ data }) => (data as SavedDebt).cents)

  it('el monto se reparte entre todas por igual, y se puede ajustar el de cada una', async () => {
    await click('Deuda')
    await userEvent.type(screen.getByLabelText('Monto'), '1050')
    await pick('Ana')
    await pick('Beto')
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Entre todas' }).checked).toBe(true)
    expect(screen.getByText(/600 cada una, .*1\.200 en total/)).toBeDefined()

    await userEvent.click(screen.getByText('Ajustar el monto de cada una'))
    const own = screen.getByLabelText<HTMLInputElement>('Le toca a Beto')
    expect(own.value).toBe('600')
    await userEvent.clear(own)
    await save()
    expect(screen.getByText('Escribí cuánto le toca a cada persona')).toBeDefined()
    expect(applyChanges).not.toHaveBeenCalled()

    await userEvent.type(own, '450')
    expect(screen.getByText(/Ana .*600 y Beto .*450\. En total, .*1\.050/)).toBeDefined()
    await turn('Quién debe', 'Me deben')
    await save()
    expect(saved()).toEqual([-60_000, -45_000])
  })

  it('cambiar el monto o cómo se reparte descarta los ajustes', async () => {
    await click('Deuda')
    await userEvent.type(screen.getByLabelText('Monto'), '1000')
    await pick('Ana')
    await pick('Beto')
    const own = screen.getByLabelText<HTMLInputElement>('Le toca a Beto')
    await userEvent.clear(own)
    await userEvent.type(own, '200')
    await click('Para cada una')
    expect(own.value).toBe('1.000')
    await userEvent.clear(own)
    await userEvent.click(screen.getByRole('button', { name: 'Volver a montos iguales' }))
    await userEvent.type(screen.getByLabelText('Monto'), '0')
    await save()
    expect(saved()).toEqual([1_000_000, 1_000_000])
  })

  it('desde la cuenta de dos personas pregunta de cuál es, y vuelve a esa cuenta', async () => {
    await openFrom({ cameFromApp: true, debt: { personId: '', isTogether: true } })
    await userEvent.type(screen.getByLabelText('Monto'), '1000')
    await pick('Beto')
    await save()
    expect(screen.getByText('Volvió a /personas/ana (POP)')).toBeDefined()
  })

  it('avisa si recuperó algo, y deja empezar de nuevo con la misma persona', async () => {
    keepDraft('ana', { ...emptyValues, amount: '500', note: 'Entradas' })
    await openFrom({ cameFromApp: true, debt: { personId: 'ana' } })
    const written = (name: string) => screen.getByLabelText<HTMLInputElement>(name).value
    expect(written('Monto')).toBe('500')
    await userEvent.click(screen.getByRole('button', { name: 'Empezar de nuevo' }))
    expect(written('Monto')).toBe('')
    expect(written('Descripción (opcional)')).toBe('')
    expect(screen.getByRole<HTMLInputElement>('checkbox', { name: 'Ana' }).checked).toBe(true)
    expect(screen.queryByRole('button', { name: 'Empezar de nuevo' })).toBeNull()

    // Se pudo haber tocado sin querer.
    await userEvent.click(screen.getByRole('button', { name: 'Deshacer' }))
    expect(written('Monto')).toBe('500')
    expect(written('Descripción (opcional)')).toBe('Entradas')
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Deuda' }).checked).toBe(true)
  })

  it('conserva lo escrito al salir y volver, pero la persona que se mira va primero', async () => {
    await click('Deuda')
    await userEvent.type(screen.getByLabelText('Monto'), '700')
    await userEvent.type(screen.getByLabelText('Descripción (opcional)'), 'Entradas')
    await pick('Beto')
    await turn('Quién debe', 'Me debe')
    cleanup()
    await open()
    // El círculo también tiene la inicial.
    const isChosen = (name: string) =>
      screen.getByLabelText<HTMLInputElement>(new RegExp(`${name}$`)).checked
    expect(['Deuda', 'Beto'].map(isChosen)).toEqual([true, true])
    expect(screen.getByRole('button', { name: /^Quién debe: Le debo/ })).toBeDefined()
    expect(screen.getByLabelText<HTMLInputElement>('Monto').value).toBe('700')
    expect(screen.getByDisplayValue('Entradas')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Empezar de nuevo' })).toBeDefined()

    await openFrom({ cameFromApp: true, debt: { personId: 'ana' } })
    expect(['Ana', 'Beto'].map(isChosen)).toEqual([true, false])
    // Como gasto ya no es una deuda.
    await click('Gasto')
    cleanup()
    await open()
    expect(isChosen('Gasto')).toBe(true)
    expect(screen.getByLabelText<HTMLInputElement>('Monto').value).toBe('700')
  })

  it('al volver a Ingreso conserva el monto', async () => {
    await userEvent.keyboard('4500')
    await click('Deuda')
    await click('Ingreso')
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Ingreso' }).checked).toBe(true)
    expect(screen.getByLabelText<HTMLInputElement>('Monto').value).toBe('4.500')
    expect(screen.queryByRole('button', { name: 'Empezar de nuevo' })).toBeNull()
  })
})

describe('desde otra pantalla, con algo ya elegido', () => {
  const start = { kind: 'expense', categoryId: 'padel', method: 'cash' }
  const openWith = async () => {
    cleanup()
    render(
      <MemoryRouter
        initialEntries={[
          '/diferencia',
          { pathname: '/nuevo', state: { cameFromApp: true, start } },
        ]}
      >
        <Routes>
          <Route path="/nuevo" element={<NewMovement userId="ana" />} />
          <Route path="/diferencia" element={<p>Qué puede ser</p>} />
        </Routes>
      </MemoryRouter>,
    )
    await screen.findByRole('button', { name: 'Guardar' })
  }

  it('alcanza con el monto, y al guardar vuelve', async () => {
    await openWith()
    await userEvent.type(screen.getByLabelText('Monto'), '8000')
    await userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(vi.mocked(addMovement).mock.calls[0]?.[1]).toMatchObject({ ...start, cents: 800_000 })
    expect(screen.getByText('Qué puede ser')).toBeTruthy()
  })

  it('no pisa algo a medio cargar, y se puede descartar', async () => {
    keepDraft('ana', { ...emptyValues, amount: '500', categoryId: 'kiosco' })
    await openWith()
    expect(screen.getByLabelText<HTMLInputElement>('Monto').value).toBe('500')
    await userEvent.click(screen.getByRole('button', { name: 'Empezar de nuevo' }))
    expect(screen.getByLabelText<HTMLInputElement>('Monto').value).toBe('')
    expect(checked()).toEqual(['Pádel'])
  })
})

it('en la computadora, al guardar queda lista para el próximo', async () => {
  cleanup()
  render(
    <PaneContext value={{ place: 'detail' }}>
      <MemoryRouter>
        <NewMovement userId="ana" />
      </MemoryRouter>
    </PaneContext>,
  )
  await screen.findByRole('button', { name: 'Guardar' })
  await userEvent.keyboard('4500')
  await userEvent.click(screen.getByRole('radio', { name: 'Kiosco' }))
  await save()
  expect(addMovement).toHaveBeenCalledOnce()
  const amount = screen.getByLabelText<HTMLInputElement>('Monto')
  expect(amount.value).toBe('')
  expect(document.activeElement).toBe(amount)
  expect(checked()).toEqual([])
})
