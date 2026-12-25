// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { SeveralMovements } from './SeveralMovements.tsx'
import { addMovements } from './store.ts'

/** Los meses cerrados. */
let closings: { id: string }[] = []
beforeEach(() => {
  closings = []
})

vi.mock('../control/useClosings.ts', () => ({ useClosings: () => closings }))
vi.mock('./store.ts', () => ({ addMovements: vi.fn(() => Promise.resolve()) }))
vi.mock('../categories/store.ts', () => ({
  watchCategories: (_: string, onChange: (categories: unknown) => void) => {
    onChange(starterCategories)
    return () => {}
  },
}))

let person = 0
function open(userId = `persona-${++person}`) {
  render(
    <MemoryRouter>
      <Notice />
      <SeveralMovements userId={userId} />
    </MemoryRouter>,
  )
  return userId
}

beforeEach(() => {
  vi.clearAllMocks()
  closeNotice()
})
afterEach(cleanup)

const { keyboard } = userEvent
const save = () => userEvent.click(screen.getByRole('button', { name: 'Guardar' }))
const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name)
const notice = () => screen.getByRole('status').textContent
const choose = (row: number, name: string) =>
  userEvent.selectOptions(field(`Categoría, fila ${row}`), name)

it('se completa con el teclado, y cada fila hereda la fecha de la anterior', async () => {
  open()
  await userEvent.clear(field('Fecha, fila 1'))
  await userEvent.type(field('Fecha, fila 1'), '2026-12-20')
  await userEvent.type(field('Monto, fila 1'), '5.400{Tab}')
  await choose(1, 'Kiosco')
  await keyboard('{Tab}Café{Enter}')
  expect(document.activeElement).toBe(field('Monto, fila 2'))
  expect(field('Fecha, fila 2').value).toBe('2026-12-20')

  await keyboard('950.000')
  await choose(2, 'Sueldo')
  await save()
  const saved = [...(vi.mocked(addMovements).mock.calls[0]?.[1].values() ?? [])]
  expect(saved).toMatchObject([
    { kind: 'expense', cents: 540_000, note: 'Café', date: '2026-12-20' },
    { kind: 'income', cents: 95_000_000, note: '', date: '2026-12-20' },
  ])
  expect(notice()).toBe('2 movimientos guardados')
  expect(field('Monto, fila 1').value).toBe('')
})

it('guarda las completas y deja la que tiene un error para corregir', async () => {
  open()
  await keyboard('9.800{Enter}32.000')
  await choose(2, 'Nafta')
  await save()
  expect(vi.mocked(addMovements).mock.calls[0]?.[1].size).toBe(1)
  expect(notice()).toBe('1 movimiento guardado · 1 fila para corregir')
  expect(field('Monto, fila 1').value).toBe('9.800')
  expect(screen.getByText('Elegí una categoría')).toBeDefined()
  await choose(1, 'Kiosco')
  expect(screen.queryByText('Elegí una categoría')).toBeNull()
})

it('sin nada escrito no guarda', async () => {
  open()
  await save()
  expect(addMovements).not.toHaveBeenCalled()
  expect(notice()).toBe('Completá al menos una fila.')
})

it('conserva lo escrito al salir y volver, solo para la misma persona', async () => {
  const userId = open()
  await keyboard('700')
  cleanup()
  open(userId)
  expect(field('Monto, fila 1').value).toBe('700')
  cleanup()
  open()
  expect(field('Monto, fila 1').value).toBe('')
})

it('si el servidor los rechaza, vuelven a la tabla', async () => {
  open()
  vi.mocked(addMovements).mockRejectedValueOnce(new Error('denied'))
  await keyboard('700')
  await choose(1, 'Kiosco')
  await save()
  expect(await screen.findByDisplayValue('700')).toBeDefined()
  expect(screen.getByText('No se pudieron guardar. Volvieron a la tabla.')).toBeDefined()
})
