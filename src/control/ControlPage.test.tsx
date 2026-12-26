// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { applyChanges } from '../data/changes.ts'
import { type SavedMovement, watchSince } from '../movements/store.ts'
import { watchDebts } from '../people/store.ts'
import { forgetBalances } from './Balances.tsx'
import { ControlPage } from './ControlPage.tsx'
import type { Check, SavedClosing } from './closing.ts'
import { watchCheck, watchClosings } from './store.ts'

vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('../movements/store.ts', () => ({ watchSince: vi.fn() }))
vi.mock('../people/store.ts', () => ({ watchDebts: vi.fn() }))
vi.mock('./store.ts', () => ({ watchCheck: vi.fn(), watchClosings: vi.fn() }))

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
const debt = { id: 'd', personId: 'x', cents: 2_000_000, date: '2026-12-03', note: '' }

function open(closings = [november], movements = [lunch], check: Check | null = null) {
  const giving = (value: unknown) => (_: string, onChange: (value: never) => void) => {
    onChange(value as never)
    return () => {}
  }
  vi.mocked(watchClosings).mockImplementation(giving(closings))
  vi.mocked(watchDebts).mockImplementation(giving([debt]))
  vi.mocked(watchCheck).mockImplementation(giving(check))
  vi.mocked(watchSince).mockImplementation((_, __, onChange) => {
    onChange(movements, true)
    return () => {}
  })
  render(
    <MemoryRouter>
      <ControlPage userId="yo" />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  forgetBalances()
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24) })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const text = () => screen.getByRole('main').textContent?.replaceAll('\u00a0', ' ')
const save = () => userEvent.click(screen.getByRole('button', { name: 'Guardar control' }))

it('compara mientras se escribe, con las personas ya sumadas, y guarda el control', async () => {
  open()
  await userEvent.type(screen.getByLabelText('Efectivo'), '5000')
  expect(text()).toContain('Completá los dos')
  await userEvent.type(screen.getByLabelText('Banco y billeteras'), '64000')
  // Hay 5.000 + 64.000 + 20.000 que le deben, y empezó con 100.000 y gastó 10.000.
  expect(text()).toContain('Tenés$ 89.000Deberías tener$ 90.000Faltan $ 1.000')
  await save()
  expect(applyChanges).toHaveBeenCalledExactlyOnceWith('yo', [
    {
      in: 'control',
      id: 'last',
      data: { date: '2026-12-24', cash: 500_000, bank: 6_400_000, difference: -100_000 },
    },
  ])
})

it('descuenta lo de otros que todavía no se pagó con la tarjeta', async () => {
  open([november], [lunch, { ...lunch, status: 'pending', method: 'credit', others: 2_000_000 }])
  await userEvent.type(screen.getByLabelText('Efectivo'), '0')
  await userEvent.type(screen.getByLabelText('Banco y billeteras'), '90000')
  expect(text()).toContain('Tarjeta, parte de otros-$ 20.000')
  expect(text()).toContain('Coincide')
})

it('la primera vez no hay con qué comparar', async () => {
  open([])
  await userEvent.type(screen.getByLabelText('Efectivo'), '0')
  await userEvent.type(screen.getByLabelText('Banco y billeteras'), '64000')
  expect(text()).toContain('Es tu primer control')
  expect(text()).not.toContain('Deberías tener')
  await save()
  expect(vi.mocked(applyChanges).mock.lastCall?.[1][0]?.data).toMatchObject({ difference: null })
})

it('no guarda si falta un dato', async () => {
  open()
  await userEvent.type(screen.getByLabelText('Efectivo'), '5000')
  await save()
  expect(screen.getByText('Escribí cuánto hay, o 0 si no hay nada')).toBeDefined()
  expect(applyChanges).not.toHaveBeenCalled()
})

it('recuerda lo escrito hoy, pero no lo de otro día', () => {
  const check = { date: '2026-12-24', cash: 500_000, bank: 0, difference: 0 }
  open([november], [lunch], check)
  expect(screen.getByLabelText<HTMLInputElement>('Efectivo').value).toBe('5.000')
  cleanup()
  open([november], [lunch], { ...check, date: '2026-12-23' })
  expect(screen.getByLabelText<HTMLInputElement>('Efectivo').value).toBe('')
})

it('conserva lo escrito al ir a mirar Personas, hasta guardar', async () => {
  const cash = () => screen.getByLabelText<HTMLInputElement>('Efectivo').value
  open()
  await userEvent.type(screen.getByLabelText('Efectivo'), '5000')
  cleanup()
  open()
  expect(cash()).toBe('5.000')
  await userEvent.type(screen.getByLabelText('Banco y billeteras'), '64000')
  await save()
  cleanup()
  open()
  expect(cash()).toBe('')
})
