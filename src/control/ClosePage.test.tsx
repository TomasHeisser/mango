// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { applyChanges } from '../data/changes.ts'
import type { SavedMovement } from '../movements/store.ts'
import { ClosePage } from './ClosePage.tsx'
import type { SavedClosing } from './closing.ts'
import { type Control, useControl } from './useControl.ts'

vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('../categories/useCategories.ts', () => ({ useCategories: () => starterCategories }))
vi.mock('./useControl.ts', () => ({ useControl: vi.fn() }))
vi.mock('./useClosings.ts', () => ({}))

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
const internet: SavedMovement = {
  id: '2026-12-internet',
  kind: 'expense',
  status: 'pending',
  cents: 2_000_000,
  date: '2026-12-10',
  categoryId: 'internet',
  note: 'Internet',
  method: 'bank',
  recurringId: 'internet',
  createdAt: 0,
  unsynced: false,
}

function open(control: Partial<Control> = {}) {
  vi.mocked(useControl).mockReturnValue({
    closings: [november],
    debts: [],
    movements: [internet, { ...internet, id: 'enero', date: '2027-01-10' }],
    month: '2026-12',
    check: { date: '2027-01-02', cash: 1_000_000, bank: 8_000_000, difference: -1_000_000 },
    ...control,
  })
  render(
    <MemoryRouter>
      <ClosePage userId="yo" />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 2) })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const text = () => screen.getByRole('main').textContent?.replaceAll('\u00a0', ' ')
const close = () => userEvent.click(screen.getByRole('button', { name: 'Cerrar diciembre' }))

it('usa el control de hoy, muestra con cuánto empieza el siguiente y cierra', async () => {
  open()
  expect(text()).toContain('Faltan $ 10.000')
  expect(text()).toContain('Enero empieza con $ 90.000')
  expect(text()).toContain('Queda en Otros gastos, con fecha 31/12/26.')
  // Solo lo pendiente de diciembre: lo de enero sigue como está.
  expect(screen.getAllByRole('radio', { name: 'Pasa a enero' })).toHaveLength(1)
  await userEvent.click(screen.getByRole('radio', { name: 'Se descarta' }))
  await close()
  expect(vi.mocked(applyChanges).mock.lastCall?.[1]).toMatchObject([
    { in: 'closings', id: '2026-12', data: { opening: 10_000_000, cash: 1_000_000, ahead: 0 } },
    {
      in: 'control',
      data: { date: '2027-01-02', cash: 1_000_000, bank: 8_000_000, difference: 0 },
    },
    { id: '2026-12-internet', data: { status: 'skipped' } },
    // Diciembre ya terminó: la diferencia queda en su último día, y no en enero.
    {
      in: 'movements',
      data: {
        kind: 'expense',
        status: 'confirmed',
        cents: 1_000_000,
        categoryId: 'otros-gastos',
        date: '2026-12-31',
      },
    },
  ])
})

it('la diferencia también puede quedar aparte, y si sobra es un ingreso con fecha de hoy', async () => {
  vi.setSystemTime(new Date(2026, 11, 30))
  open({ movements: [], check: { date: '2026-12-30', cash: 0, bank: 12_000_000, difference: 0 } })
  expect(text()).toContain('Queda en Otros ingresos, con fecha de hoy.')
  await close()
  expect(vi.mocked(applyChanges).mock.lastCall?.[1].at(-1)).toMatchObject({
    data: { kind: 'income', cents: 2_000_000, date: '2026-12-30', method: 'bank' },
  })
  cleanup()

  open({ movements: [], check: { date: '2026-12-30', cash: 0, bank: 12_000_000, difference: 0 } })
  await userEvent.click(screen.getByRole('radio', { name: 'Dejarla aparte' }))
  expect(text()).toContain('sin sumarse a los ingresos')
  await close()
  const changes = vi.mocked(applyChanges).mock.lastCall?.[1] ?? []
  expect(changes.filter((change) => change.in === 'movements')).toEqual([])
})

it('sin diferencia, o la primera vez, no pregunta nada', () => {
  open({ movements: [], check: { date: '2027-01-02', cash: 0, bank: 10_000_000, difference: 0 } })
  expect(text()).not.toContain('Qué hacer con la diferencia')
  cleanup()
  open({ closings: [] })
  expect(text()).not.toContain('Qué hacer con la diferencia')
})

it('no cierra sin saber cuánto hay', async () => {
  open({ check: null })
  await close()
  expect(screen.getAllByText('Escribí cuánto hay, o 0 si no hay nada')).toHaveLength(2)
  expect(applyChanges).not.toHaveBeenCalled()
})

it('no deja cerrar un mes que no empezó', () => {
  open({ month: '2027-02' })
  expect(text()).toContain('Febrero de 2027 todavía no empezó')
  expect(screen.queryByRole('button', { name: /^Cerrar/ })).toBeNull()
})

it('una compra con crédito dividida pasa al mes siguiente: descartarla dejaría lo que deben', async () => {
  const dinner = { ...internet, id: 'cena', note: 'Cena', others: 500_000 }
  open({ movements: [{ ...dinner, method: 'credit', recurringId: undefined } as never] })
  expect(text()).toContain('Cena · $ 20.000 pasa a enero')
  expect(screen.queryByRole('radio', { name: 'Se descarta' })).toBeNull()
})
