// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { applyChanges } from '../data/changes.ts'
import type { SavedMovement } from '../movements/store.ts'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { PlansPage } from './PlansPage.tsx'
import type { SavedPlan } from './plans.ts'

const data = vi.hoisted(() => ({
  plans: [] as unknown[],
  payments: [] as unknown[],
  trades: [] as unknown[],
  entries: [] as unknown[],
  unpaid: [] as unknown[],
}))
const giving = vi.hoisted(
  () => (read: () => unknown) => (_: string, onChange: (value: never) => void) => {
    onChange(read() as never)
    return () => {}
  },
)
vi.mock('../data/changes.ts', () => ({ applyChanges: vi.fn(() => Promise.resolve()) }))
vi.mock('./store.ts', () => ({
  watchPlans: giving(() => data.plans),
  watchDollars: giving(() => data.entries),
}))
vi.mock('../movements/store.ts', () => ({
  watchPayments: giving(() => data.payments),
  watchDollarMovements: giving(() => data.trades),
  watchUnpaidCredit: giving(() => data.unpaid),
}))
vi.mock('../control/store.ts', () => ({ watchClosings: giving(() => []) }))
vi.mock('../categories/store.ts', () => ({ watchCategories: giving(() => starterCategories) }))

const bike: SavedPlan = {
  id: 'bici',
  name: 'Devolución bicicleta',
  total: 50_000,
  currency: 'USD',
  categoryId: 'deudas',
}
const payment = {
  id: 'pago',
  kind: 'expense',
  status: 'confirmed',
  cents: 17_000_000,
  usd: 10_000,
  planId: 'bici',
  date: '2026-12-10',
  categoryId: 'deudas',
  note: '',
  method: 'bank',
} as SavedMovement

function open(path: string, changes: Partial<typeof data> = {}) {
  Object.assign(data, { plans: [bike], payments: [], trades: [], entries: [], unpaid: [] }, changes)
  render(
    <MemoryRouter initialEntries={[path]}>
      <Notice />
      <Routes>
        <Route path="/planes" element={<PlansPage userId="yo" />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  closeNotice()
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24) })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const click = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }))
const type = (label: string, value: string) => userEvent.type(screen.getByLabelText(label), value)
const lastChanges = () => vi.mocked(applyChanges).mock.lastCall?.[1]
const page = () => screen.getByRole('main').textContent?.replaceAll('\u00a0', ' ')

it('muestra lo que falta, y aparta los planes terminados', () => {
  open('/planes', {
    plans: [bike, { ...bike, id: 'tele', name: 'Tele', total: 10_000 }],
    payments: [payment, { ...payment, id: 'otro', planId: 'tele' }],
  })
  expect(page()).toContain('Devolución bicicletaFalta US$ 400Pagaste US$ 100 de US$ 500')
  expect(page()).toContain('TerminadosTelePagaste US$ 100 de US$ 100')
})

it('agrega un plan', async () => {
  open('/planes', { plans: [] })
  await click('Agregar plan')
  await click('Guardar')
  expect(screen.getByText('Escribí un nombre')).toBeDefined()
  await type('Nombre', 'Notebook')
  await userEvent.click(screen.getByLabelText('Pesos'))
  await type('Cuánto debés hoy', '900000')
  await click('Guardar')
  expect(lastChanges()).toMatchObject([
    {
      in: 'plans',
      data: { name: 'Notebook', total: 90_000_000, currency: 'ARS', categoryId: 'deudas' },
    },
  ])
})
