// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { findPending, updateMovement } from '../movements/store.ts'
import { forgetDrafts } from '../shared/drafts.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { EditRecurring } from './EditRecurring.tsx'
import { RecurringPage } from './RecurringPage.tsx'
import { type SavedRecurring, toPending } from './recurring.ts'
import * as store from './store.ts'

vi.mock('./store.ts', () => {
  const done = () => vi.fn(() => Promise.resolve())
  return {
    watchRecurring: vi.fn(),
    addRecurring: done(),
    updateRecurring: done(),
    deleteRecurring: done(),
    restoreRecurring: done(),
    swapRecurring: done(),
  }
})
vi.mock('../movements/store.ts', () => ({
  countUses: () => Promise.resolve(new Map([['nafta', 3]])),
  findPending: vi.fn(() => Promise.resolve([])),
  updateMovement: vi.fn(() => Promise.resolve()),
}))
vi.mock('../categories/store.ts', () => ({
  watchCategories: (_: string, onChange: (categories: unknown) => void) => {
    onChange(starterCategories)
    return () => {}
  },
}))

const internet: SavedRecurring = {
  id: 'a',
  name: 'Internet',
  kind: 'expense',
  categoryId: 'internet',
  cents: 1_990_000,
  method: 'bank',
  every: 1,
  start: '2026-10',
  end: null,
  day: 15,
  order: 4,
  paused: false,
}
const light: SavedRecurring = { ...internet, id: 'b', name: 'Luz', order: 7, paused: true }

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24) })
  vi.clearAllMocks()
  forgetDrafts()
  closeNotice()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

async function open(path: string, saved: SavedRecurring[]) {
  vi.mocked(store.watchRecurring).mockImplementation((_, onChange) => {
    onChange(saved)
    return () => {}
  })
  render(
    <MemoryRouter initialEntries={[path]}>
      <Notice />
      <Routes>
        <Route path="/ajustes/fijos" element={<RecurringPage userId="ana" />} />
        <Route path="/ajustes/fijos/nuevo" element={<EditRecurring userId="ana" />} />
        <Route path="/ajustes/fijos/:id" element={<EditRecurring userId="ana" />} />
      </Routes>
    </MemoryRouter>,
  )
  // Primero averigua cuáles son las categorías habituales.
  await act(async () => {})
}
const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))

it('sin fijos, explica para qué sirven', async () => {
  await open('/ajustes/fijos', [])
  expect(screen.getByText(/como el alquiler o el sueldo/)).toBeDefined()
  expect(screen.getByRole('link', { name: 'Agregar fijo' })).toBeDefined()
})

it('los muestra en orden, y cada uno se abre con todas sus acciones', async () => {
  await open('/ajustes/fijos', [internet, light])
  const items = screen.getAllByRole('listitem').map((item) => item.textContent)
  expect(items[0]).toMatch(/^Internet.*19\.900 · Mensual · día 15/)
  expect(items[1]).toMatch(/^LuzEn pausa/)
  expect(within(screen.getByRole('list')).queryByRole('button')).toBeNull()
})

it('ordenar es un modo aparte, y se puede seguir moviendo el mismo', async () => {
  await open('/ajustes/fijos', [internet, light])
  await click('Ordenar')
  const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name })
  expect(button('Subir Internet').disabled).toBe(true)
  expect(button('Bajar Luz').disabled).toBe(true)

  await click('Subir Luz')
  expect(store.swapRecurring).toHaveBeenLastCalledWith('ana', light, internet)
  const onChange = vi.mocked(store.watchRecurring).mock.calls[0]?.[1]
  act(() => onChange?.([light, internet]))
  expect(screen.getByText('Luz, 1 de 2')).toBeDefined()
  // Ya no puede subir más: el foco pasa al otro botón de la misma fila.
  expect(document.activeElement).toBe(button('Bajar Luz'))

  await click('Listo')
  expect(screen.getByRole('link', { name: 'Agregar fijo' })).toBeDefined()
})

it('pausa y reanuda uno, y permite deshacerlo', async () => {
  await open('/ajustes/fijos/a', [internet])
  await click('Pausar')
  expect(store.updateRecurring).toHaveBeenLastCalledWith('ana', 'a', { paused: true })
  await click('Deshacer')
  expect(store.updateRecurring).toHaveBeenLastCalledWith('ana', 'a', { paused: false })
  cleanup()

  await open('/ajustes/fijos/b', [light])
  await click('Reanudar')
  expect(store.updateRecurring).toHaveBeenLastCalledWith('ana', 'b', { paused: false })
})

it('agrega uno al final con los valores habituales', async () => {
  await open('/ajustes/fijos/nuevo', [internet, light])
  await userEvent.type(screen.getByLabelText('Nombre'), ' Gimnasio ')
  await userEvent.type(screen.getByLabelText('Monto'), '27.000')
  await userEvent.click(screen.getByRole('button', { name: 'Todas' }))
  await userEvent.click(screen.getByRole('radio', { name: 'Gimnasio' }))
  await click('Guardar')

  expect(store.addRecurring).toHaveBeenCalledExactlyOnceWith('ana', {
    name: 'Gimnasio',
    kind: 'expense',
    categoryId: 'gimnasio',
    cents: 2_700_000,
    method: 'bank',
    every: 1,
    start: '2026-12',
    end: null,
    day: null,
    order: 8,
    paused: false,
  })
  expect(screen.getByRole('status').textContent).toBe('Fijo guardado')
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Fijos')
})

it('explica qué falta y no guarda', async () => {
  await open('/ajustes/fijos/nuevo', [])
  await userEvent.type(screen.getByLabelText('Día del mes (opcional)'), '40')
  // Las categorías habituales van primero, igual que al cargar un movimiento.
  expect(screen.getAllByRole('radio', { name: /Nafta|Super/ })[0]).toBe(
    screen.getByRole('radio', { name: 'Nafta' }),
  )
  await click('Guardar')
  expect(screen.getByText('Escribí un nombre, por ejemplo Internet')).toBeDefined()
  expect(screen.getByText('Escribí un día entre 1 y 31, o dejalo vacío')).toBeDefined()
  expect(document.activeElement).toBe(screen.getByLabelText('Nombre'))
  expect(store.addRecurring).not.toHaveBeenCalled()
})

it('cambia la frecuencia y el fin de uno, y conserva el resto', async () => {
  await open('/ajustes/fijos/a', [internet])
  const select = (name: string) => screen.getByRole('combobox', { name })
  await userEvent.selectOptions(select('Se repite'), 'Bimestral')
  await userEvent.selectOptions(select('Último mes'), 'Abril de 2027')
  expect(within(select('Primer mes')).getByRole('option', { selected: true }).textContent).toBe(
    'Octubre de 2026',
  )
  await click('Guardar')

  const { id, ...rest } = internet
  expect(store.updateRecurring).toHaveBeenCalledExactlyOnceWith('ana', id, {
    ...rest,
    every: 2,
    end: '2027-04',
  })
})

it('si ya está pendiente en un mes, pregunta si también lo cambia ahí', async () => {
  const saved = { createdAt: 0, unsynced: false }
  const january = { ...toPending(internet, '2027-01'), ...saved, id: '2027-01-a' }
  vi.mocked(findPending).mockResolvedValueOnce([january])
  await open('/ajustes/fijos/a', [internet])
  await userEvent.clear(screen.getByLabelText('Monto'))
  await userEvent.type(screen.getByLabelText('Monto'), '25.000')
  await click('Guardar')

  expect(await screen.findByText(/también el pendiente de enero de 2027/)).toBeDefined()
  expect(updateMovement).not.toHaveBeenCalled()
  await click('Cambiar')
  expect(updateMovement).toHaveBeenCalledExactlyOnceWith('ana', '2027-01-a', {
    ...toPending(internet, '2027-01'),
    cents: 2_500_000,
  })
})

it('no pregunta si el cambio no afecta al pendiente', async () => {
  const saved = { createdAt: 0, unsynced: false }
  const january = { ...toPending(internet, '2027-01'), ...saved, id: '2027-01-a' }
  vi.mocked(findPending).mockResolvedValueOnce([january])
  await open('/ajustes/fijos/a', [internet])
  await userEvent.selectOptions(screen.getByLabelText('Se repite'), 'Anual')
  await click('Guardar')
  expect(findPending).toHaveBeenCalledWith('ana', 'a')
  expect(screen.queryByRole('button', { name: 'Cambiar' })).toBeNull()
})

it('da de baja uno y permite deshacerlo', async () => {
  await open('/ajustes/fijos/a', [internet])
  await click('Dar de baja')
  expect(store.deleteRecurring).toHaveBeenCalledWith('ana', 'a')
  await click('Deshacer')
  expect(store.restoreRecurring).toHaveBeenCalledWith('ana', internet)
})

it('avisa si el fijo ya no existe', async () => {
  await open('/ajustes/fijos/otro', [internet])
  expect(screen.getByRole('link', { name: 'Ver los fijos' })).toBeDefined()
})

it('conserva lo escrito al salir sin guardar, en uno nuevo y al corregir', async () => {
  const name = () => screen.getByLabelText<HTMLInputElement>('Nombre')
  await open('/ajustes/fijos/nuevo', [internet])
  await userEvent.type(name(), 'Gimnasio')
  cleanup()
  await open('/ajustes/fijos/a', [internet])
  expect(name().value).toBe('Internet')
  await userEvent.type(name(), ' y cable')
  cleanup()

  await open('/ajustes/fijos/nuevo', [internet])
  expect(name().value).toBe('Gimnasio')
  expect(screen.getByText('Esto todavía no se guardó.')).toBeDefined()
  cleanup()

  // Pausarlo no es un cambio en lo que se está corrigiendo.
  await open('/ajustes/fijos/a', [{ ...internet, paused: true }])
  expect(name().value).toBe('Internet y cable')
  expect(screen.queryByRole('alert')).toBeNull()
  await click('Guardar')
  expect(vi.mocked(store.updateRecurring).mock.lastCall?.[2]).toMatchObject({
    name: 'Internet y cable',
    paused: true,
  })
})
