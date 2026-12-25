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
import { DollarsPage } from './DollarsPage.tsx'
import { PlanPage } from './PlanPage.tsx'
import { PlansPage } from './PlansPage.tsx'
import type { SavedDollarEntry, SavedPlan } from './plans.ts'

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
vi.mock('../market/useMarket.ts', () => ({
  useMarket: () => ({
    savedAt: 0,
    rates: [{ day: '2026-12-23', sell: 160_000, buy: 158_000 }],
    inflation: [],
  }),
}))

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
const savings: SavedDollarEntry = { id: 'antes', date: '2026-12-01', usd: 30_000, note: '' }

function open(path: string, changes: Partial<typeof data> = {}) {
  Object.assign(data, { plans: [bike], payments: [], trades: [], entries: [], unpaid: [] }, changes)
  render(
    <MemoryRouter initialEntries={[path]}>
      <Notice />
      <Routes>
        <Route path="/planes" element={<PlansPage userId="yo" />} />
        <Route path="/planes/dolares" element={<DollarsPage userId="yo" />} />
        <Route path="/planes/:id" element={<PlanPage userId="yo" />} />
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

it('un pago es un gasto en pesos, con los dólares que sugiere el blue', async () => {
  open('/planes/bici', { payments: [payment] })
  await click('Registrar pago')
  await type('Cuántos pesos te costó', '320000')
  await click(/Usar US\$\s200, según el blue/)
  expect(page()).toContain('Cada dólar a $ 1.600. El blue estaba a $ 1.600.')
  await click('Anotar pago')
  expect(lastChanges()).toMatchObject([
    {
      in: 'movements',
      data: {
        kind: 'expense',
        cents: 32_000_000,
        usd: 20_000,
        planId: 'bici',
        categoryId: 'deudas',
        note: 'Devolución bicicleta',
        date: '2026-12-24',
      },
    },
  ])
})

it('con dólares ahorrados no se crea otro gasto, y no se paga de más', async () => {
  open('/planes/bici', { entries: [savings] })
  await click('Registrar pago')
  await userEvent.click(screen.getByLabelText('De mis ahorros'))
  await type('Cuántos dólares entregaste', '600')
  await click('Anotar pago')
  expect(screen.getByText('Es más de lo que falta pagar')).toBeDefined()
  await userEvent.clear(screen.getByLabelText('Cuántos dólares entregaste'))
  await type('Cuántos dólares entregaste', '400')
  expect(screen.getByText('Es más de lo que tenés ahorrado')).toBeDefined()
  await userEvent.clear(screen.getByLabelText('Cuántos dólares entregaste'))
  await type('Cuántos dólares entregaste', '150')
  await click('Anotar pago')
  expect(lastChanges()).toMatchObject([{ in: 'dollars', data: { usd: -15_000, planId: 'bici' } }])
})

it('al borrar un plan se puede deshacer', async () => {
  open('/planes/bici')
  await click('Borrar plan')
  expect(lastChanges()).toEqual([{ in: 'plans', id: 'bici', data: null }])
  await click('Deshacer')
  const { id: _, ...saved } = bike
  expect(lastChanges()).toEqual([{ in: 'plans', id: 'bici', data: saved }])
})

it('muestra lo que falta de la tarjeta, con sus cuotas', () => {
  const credit = { ...payment, method: 'credit', status: 'pending', note: 'Auriculares' }
  const installments = { installments: 3, purchaseId: 'a' }
  open('/planes', {
    unpaid: [
      { ...credit, ...installments, id: 'c2', date: '2027-01-01', cents: 100_000 },
      { ...credit, ...installments, id: 'c3', date: '2027-02-01', cents: 100_000 },
    ],
  })
  expect(page()).toContain('Tarjeta: falta pagar $ 2.000')
  expect(page()).toContain('Quedan 2 cuotas de 3, hasta febrero de 2027')
})

it('empieza con los dólares que ya había, y después los vende', async () => {
  open('/planes/dolares')
  await click('Corregir total')
  await type('Cuántos dólares tenés ahorrados', '300')
  await click('Guardar')
  expect(lastChanges()).toMatchObject([
    { in: 'dollars', data: { usd: 30_000, note: 'Los que ya tenías' } },
  ])
  cleanup()

  open('/planes/dolares', { entries: [savings] })
  expect(page()).toContain('US$ 300Al blue de hoy, $ 474.000')
  await click('Vender')
  await type('Cuántos pesos recibiste', '158000')
  await type('Cuántos dólares vendiste', '500')
  await click('Guardar')
  expect(page()).toContain('Es más de lo que tenés')
  await userEvent.clear(screen.getByLabelText('Cuántos dólares vendiste'))
  await click(/Usar US\$\s100, según el blue/)
  await click('Guardar')
  expect(lastChanges()).toMatchObject([
    { in: 'categories', id: 'venta-dolares' },
    { in: 'movements', data: { kind: 'income', cents: 15_800_000, usd: 10_000 } },
  ])
})
