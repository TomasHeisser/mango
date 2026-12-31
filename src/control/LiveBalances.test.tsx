// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { applyChanges } from '../data/changes.ts'
import type { SavedMovement } from '../movements/store.ts'
import { toggleHiddenAmounts } from '../shared/hiddenAmounts.ts'
import { forgetBalances } from './Balances.tsx'
import type { SavedClosing } from './closing.ts'
import { LiveBalances } from './LiveBalances.tsx'
import type { Control } from './useControl.ts'

vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))

const november: SavedClosing = {
  id: '2026-11',
  opening: 0,
  cash: 0,
  bank: 10_000_000,
  people: 0,
  card: 0,
  ahead: 0,
  imported: false,
}
const lunch: SavedMovement = {
  id: 'a',
  kind: 'expense',
  cents: 1_000_000,
  categoryId: 'salidas',
  date: '2026-12-02',
  method: 'bank',
  note: '',
  status: 'confirmed',
  createdAt: 0,
  unsynced: false,
}
const base: Control = {
  closings: [november],
  debts: [{ id: 'd', personId: 'x', cents: 2_000_000, date: '2026-12-03', note: '' }],
  movements: [lunch],
  month: '2026-12',
  check: null,
}
const today = { date: '2026-12-24', cash: 500_000, bank: 6_400_000, difference: -100_000 }

const view = (changes: Partial<Control> = {}) => (
  <MemoryRouter>
    <LiveBalances userId="yo" control={{ ...base, ...changes }} />
  </MemoryRouter>
)

beforeEach(() => {
  forgetBalances()
  vi.clearAllMocks()
  vi.useFakeTimers({ now: new Date(2026, 11, 24) })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const text = () => document.body.textContent?.replaceAll('\u00a0', ' ')
const input = (name: string) => screen.getByLabelText<HTMLInputElement>(name)
function write(name: string, value: string) {
  fireEvent.focus(input(name))
  fireEvent.change(input(name), { target: { value } })
}

it('compara mientras se escribe, con las personas ya sumadas, y se guarda solo', () => {
  render(view())
  write('Efectivo', '5000')
  act(() => vi.advanceTimersByTime(1000))
  // Con uno solo todavía no se puede comparar.
  expect(text()).not.toMatch(/Falta|Sobra|Coincide/)
  expect(applyChanges).not.toHaveBeenCalled()

  write('Banco', '64000')
  // Hay 5.000 + 64.000 + 20.000 que le deben, y empezó con 100.000 y gastó 10.000.
  expect(text()).toContain('Faltan $ 1.000')
  expect(text()).toContain('Personas20.000a tu favor')
  act(() => vi.advanceTimersByTime(1000))
  expect(applyChanges).toHaveBeenCalledExactlyOnceWith('yo', [
    { in: 'control', id: 'last', data: today },
  ])
})

it('la diferencia se recalcula al anotar lo que faltaba', () => {
  const { rerender } = render(view({ check: today }))
  expect(text()).toContain('Faltan $ 1.000')
  rerender(view({ check: today, movements: [lunch, { ...lunch, id: 'b', cents: 100_000 }] }))
  expect(text()).toContain('La cuenta coincide')
  act(() => vi.advanceTimersByTime(1000))
  expect(applyChanges).not.toHaveBeenCalled()
})

it('recuerda la última vez que coincidió, una sola vez y no mientras se escribe', () => {
  const missing = { ...lunch, id: 'b', cents: 100_000, method: 'cash' as const }
  const { rerender } = render(view({ check: today, matched: null }))
  expect(applyChanges).not.toHaveBeenCalled()

  rerender(view({ check: today, matched: null, movements: [lunch, missing] }))
  const data = {
    at: Date.now(),
    cash: 500_000,
    bank: 6_400_000,
    cashNoted: -100_000,
    since: '2026-11',
  }
  expect(applyChanges).toHaveBeenCalledExactlyOnceWith('yo', [
    { in: 'control', id: 'matched', data },
  ])

  const matched = { ...data, at: 1 }
  rerender(view({ check: today, matched, movements: [lunch, missing] }))
  expect(applyChanges).toHaveBeenCalledOnce()

  // Con 1.000 menos en el banco y sin ese gasto también daría justo, pero falta terminar de escribir.
  rerender(view({ check: today, matched, movements: [lunch] }))
  write('Efectivo', '6000')
  expect(text()).toContain('La cuenta coincide')
  expect(applyChanges).toHaveBeenCalledOnce()
})

it('muestra los saldos de otro día diciendo de cuándo son', () => {
  render(view({ check: { ...today, date: '2026-12-22' } }))
  expect(input('Efectivo').value).toBe('5.000')
  expect(text()).toContain('Con lo que tenías el 22 dic 2026')
})

it('al irse enseguida a otra pantalla también guarda, pero no si falta uno', () => {
  // En el iPhone, tocar un enlace no siempre saca antes el foco del campo.
  render(view())
  write('Efectivo', '5000')
  cleanup()
  expect(applyChanges).not.toHaveBeenCalled()

  render(view())
  write('Banco', '64000 +')
  cleanup()
  expect(applyChanges).not.toHaveBeenCalled()

  render(view())
  write('Banco', '64000')
  cleanup()
  expect(applyChanges).toHaveBeenCalledExactlyOnceWith('yo', [
    { in: 'control', id: 'last', data: today },
  ])
})

it('al irse sin cambiar nada, o con lo escrito ya guardado, no vuelve a guardar', () => {
  render(view({ check: { ...today, date: '2026-12-22' } }))
  cleanup()
  expect(applyChanges).not.toHaveBeenCalled()

  const { rerender } = render(view())
  write('Efectivo', '5000')
  write('Banco', '64000')
  act(() => vi.advanceTimersByTime(1000))
  rerender(view({ check: today }))
  cleanup()
  expect(applyChanges).toHaveBeenCalledOnce()
})

it('al salir del campo guarda, y después sigue lo que haya en la nube', () => {
  const { rerender } = render(view({ check: { ...today, date: '2026-12-22' } }))
  write('Efectivo', '4000')
  fireEvent.blur(input('Efectivo'))
  expect(applyChanges).toHaveBeenCalledOnce()
  rerender(view({ check: { ...today, cash: 400_000 } }))
  rerender(view({ check: { ...today, cash: 900_000 } }))
  expect(input('Efectivo').value).toBe('9.000')
})

it('la primera vez no hay con qué comparar', () => {
  render(view({ closings: [], check: today }))
  expect(text()).toContain('punto de partida')
  expect(text()).not.toContain('Faltan')
})

it('avisa si hay plata de otros en la tarjeta', () => {
  const dinner = { ...lunch, status: 'pending' as const, method: 'credit' as const, others: 50_000 }
  render(view({ check: today, movements: [lunch, dinner] }))
  expect(text()).toContain('Sin contar $ 500 de otros en la tarjeta')
})

it('con los saldos ocultos no muestra ni los campos ni la diferencia', () => {
  toggleHiddenAmounts()
  render(view({ check: today }))
  expect(screen.queryByLabelText('Efectivo')).toBeNull()
  expect(text()).not.toContain('Faltan')
  toggleHiddenAmounts()
})
