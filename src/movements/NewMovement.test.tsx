// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { watchCategories } from '../categories/store.ts'
import { today } from '../shared/dates.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { forgetDraft } from './draft.ts'
import { NewMovement } from './NewMovement.tsx'
import { addMovement, countUses, downloadHistory, readHistory } from './store.ts'

/** Los meses cerrados. */
let closings: { id: string }[] = []
beforeEach(() => {
  closings = []
})

vi.mock('../control/useClosings.ts', () => ({ useClosings: () => closings }))
vi.mock('./store.ts', () => ({
  addMovement: vi.fn(() => Promise.resolve()),
  countUses: vi.fn(() => Promise.resolve(new Map([['kiosco', 3]]))),
  downloadHistory: vi.fn(() => Promise.resolve(false)),
  readHistory: vi.fn(() =>
    Promise.resolve([
      { kind: 'expense', categoryId: 'nafta', note: 'ypf ruta' },
      { kind: 'expense', categoryId: 'delivery', note: 'pizza con amigos' },
    ]),
  ),
}))
vi.mock('../categories/store.ts', () => ({ watchCategories: vi.fn() }))

const open = async () => {
  render(
    <MemoryRouter initialEntries={['/nuevo']}>
      <Notice />
      <Routes>
        <Route path="/nuevo" element={<NewMovement userId="ana" />} />
        <Route path="/" element={<p>Pantalla del mes</p>} />
      </Routes>
    </MemoryRouter>,
  )
  await screen.findByRole('button', { name: 'Guardar' })
}

beforeEach(async () => {
  forgetDraft()
  vi.mocked(addMovement).mockClear()
  vi.mocked(watchCategories).mockImplementation((_, onChange) => {
    onChange(starterCategories)
    return () => {}
  })
  closeNotice()
  await open()
})
afterEach(cleanup)

const save = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))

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

it('muestra primero la categoría más usada de los últimos tres meses y agrupa las demás', () => {
  const names = screen.getAllByRole('radio').map((radio) => radio.parentElement?.textContent)
  // Los dos primeros son Gasto e Ingreso.
  expect(names.slice(2, 4)).toEqual(['Kiosco', 'Supermercado'])
  expect(screen.getByRole('group', { name: 'Comida' }).textContent).not.toContain('Kiosco')
  expect(countUses).toHaveBeenCalledWith('ana', expect.stringMatching(/^20\d\d-\d\d-01$/))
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
  await userEvent.click(screen.getByRole('radio', { name: 'Efectivo' }))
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
  expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Kiosco' }).checked).toBe(true)

  await userEvent.click(screen.getByRole('button', { name: 'Empezar de nuevo' }))
  expect(amount()).toBe('')
  cleanup()
  await open()
  expect(screen.queryByText(/Recuperamos/)).toBeNull()
})

it('después de guardar empieza vacío', async () => {
  await userEvent.keyboard('12500')
  await userEvent.click(screen.getByRole('radio', { name: 'Kiosco' }))
  await save()
  cleanup()
  await open()
  expect(screen.getByLabelText<HTMLInputElement>('Monto').value).toBe('')
})

const checked = () =>
  screen
    .getAllByRole<HTMLInputElement>('radio')
    // Sin Tipo ni Medio.
    .slice(2, -2)
    .filter((radio) => radio.checked)
    .map((radio) => radio.parentElement?.textContent)
const describe = (text: string) =>
  userEvent.type(screen.getByLabelText('Descripción (opcional)'), text)

it('sugiere la categoría según la descripción, y alcanza con guardar', async () => {
  await userEvent.keyboard('9000')
  await describe('pizza')
  expect(checked()).toEqual(['Delivery'])
  expect(screen.getByRole('group', { name: 'Categoría · sugerida' })).toBeDefined()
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
  await describe('pizza')
  expect(checked()).toEqual(['Kiosco'])

  cleanup()
  forgetDraft()
  await open()
  await describe('pizza')
  await userEvent.click(screen.getByRole('radio', { name: 'Delivery' }))
  await userEvent.clear(screen.getByLabelText('Descripción (opcional)'))
  await describe('ypf')
  expect(checked()).toEqual(['Delivery'])
  expect(screen.queryByText(/sugerida/)).toBeNull()
})

it('en un dispositivo nuevo trae el último año y lo vuelve a leer', async () => {
  cleanup()
  vi.mocked(readHistory).mockClear().mockResolvedValueOnce([])
  vi.mocked(downloadHistory).mockResolvedValueOnce(true)
  await open()
  await vi.waitFor(() => expect(readHistory).toHaveBeenCalledTimes(2))
  await describe('ypf')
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
