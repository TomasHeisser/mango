// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { starterCategories } from '../categories/category.ts'
import { Navigation } from '../navigation/Navigation.tsx'
import { toggleHiddenAmounts } from '../shared/hiddenAmounts.ts'
import { forgetAll } from '../shared/remembered.ts'
import { AnalysisPage } from './AnalysisPage.tsx'
import { roughly, scaleOf } from './LineChart.tsx'
import { defaultSettings } from './salary.ts'
import { saveSalary } from './store.ts'

const data = vi.hoisted(() => ({
  movements: [] as unknown[],
  closings: [] as unknown[],
  market: undefined as unknown,
}))
const giving = vi.hoisted(
  () => (read: () => unknown) => (_: string, onChange: (value: never) => void) => {
    onChange(read() as never)
    return () => {}
  },
)
vi.mock('../movements/store.ts', () => ({ watchAll: giving(() => data.movements) }))
vi.mock('../control/store.ts', () => ({ watchClosings: giving(() => data.closings) }))
vi.mock('../categories/store.ts', () => ({ watchCategories: giving(() => starterCategories) }))
vi.mock('../recurring/store.ts', () => ({ watchRecurring: giving(() => []) }))
vi.mock('../market/useMarket.ts', () => ({ useMarket: () => data.market }))
vi.mock('./store.ts', () => ({
  watchSalary: giving(() => defaultSettings),
  saveSalary: vi.fn(() => Promise.resolve()),
}))

const movement = (date: string, pesos: number, changes = {}) => ({
  id: `${date}-${pesos}`,
  kind: 'expense',
  status: 'confirmed',
  cents: pesos * 100,
  date,
  categoryId: 'super',
  note: '',
  method: 'bank',
  ...changes,
})
const closing = (id: string, pesos: number) => ({
  id,
  opening: 0,
  cash: 0,
  bank: pesos * 100,
  people: 0,
  card: 0,
  ahead: 0,
  imported: false,
})
const market = {
  savedAt: 0,
  rates: [{ day: '2026-01-01', sell: 200_000, buy: 199_000 }],
  inflation: [
    ['2026-09', 0],
    ['2026-10', 40],
    ['2026-11', 0],
  ],
}

function open(path: string, changes: Partial<typeof data> = {}) {
  Object.assign(data, { movements: [], closings: [], market }, changes)
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/analisis" element={<AnalysisPage userId="yo" />} />
        <Route path="*" element={<main>Otra pantalla</main>} />
      </Routes>
      <Navigation />
    </MemoryRouter>,
  )
}
const page = () => screen.getByRole('main').textContent?.replaceAll('\u00a0', ' ')

beforeEach(() => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24) }))
afterEach(() => {
  cleanup()
  forgetAll()
  vi.useRealTimers()
})

const spent = [
  movement('2026-10-05', 1_000),
  movement('2026-11-05', 3_000),
  movement('2026-12-05', 4_000),
]

it('compara el mes con el anterior y con el promedio', async () => {
  open('/analisis', { movements: spent })
  expect(page()).toContain('Gastaste hasta el 24$ 4.000En el día a día$ 4.000')
  expect(page()).toContain('Noviembre$ 3.000 al día 24$ 1.000 más')
  expect(page()).toContain('Promedio de 2 meses$ 2.000 al día 24$ 2.000 más')
  expect(page()).toContain('Diciembre de 2026, hasta hoy$ 4.000')
  expect(page()).toContain('Al 24 de noviembre $ 3.000 Promedio $ 2.000')
  expect(screen.queryByText('Contar las compras con crédito')).toBeNull()

  await userEvent.click(screen.getByRole('button', { name: /Octubre de 2026/ }))
  expect(screen.getByRole('heading', { name: 'Octubre 2026' })).toBeDefined()
  expect(page()).not.toContain('más que')
})

it('muestra los montos en dólares, y los conserva al cambiar de mes', async () => {
  open('/analisis', { movements: spent })
  expect(screen.queryByLabelText('Dólares')).toBeNull()
  await userEvent.click(screen.getByRole('button', { name: 'Cómo mostrar los montos' }))
  await userEvent.click(screen.getByLabelText('Dólares'))
  expect(page()).toContain('Gastaste hasta el 24US$ 2')
  await userEvent.click(screen.getByRole('link', { name: 'Ir a Noviembre de 2026' }))
  expect(screen.getByLabelText<HTMLInputElement>('Dólares').checked).toBe(true)
})

it('al volver desde otra sección, sigue como se lo dejó', async () => {
  open('/analisis', {
    movements: spent,
    closings: [closing('2026-10', 50_000), closing('2026-11', 80_000)],
  })
  await userEvent.click(screen.getByRole('link', { name: 'Evolución' }))
  await userEvent.click(screen.getByText('Ver todos los meses'))
  fireEvent.change(screen.getByRole('slider', { name: 'Mes' }), { target: { value: '0' } })

  await userEvent.click(screen.getByRole('link', { name: 'Personas' }))
  expect(page()).toBe('Otra pantalla')
  await userEvent.click(screen.getByRole('link', { name: 'Análisis' }))
  expect(page()).toContain('Octubre de 2026$ 50.000Tu primer cierre')
  expect(screen.getByText('Ver todos los meses').closest('details')?.open).toBe(true)
})

it('avisa si todavía no están los datos para convertir', async () => {
  open('/analisis?en=real', { movements: spent, market: undefined })
  expect(page()).toContain('Todavía no pudimos traer estos datos')
})

it('recorre los cierres, del último para atrás', () => {
  open('/analisis?vista=evolucion', {
    closings: [closing('2026-10', 50_000), closing('2026-11', 80_000)],
  })
  expect(page()).toContain('Noviembre de 2026$ 80.000$ 30.000 más que en octubre')
  fireEvent.change(screen.getByRole('slider', { name: 'Mes' }), { target: { value: '0' } })
  expect(page()).toContain('Octubre de 2026$ 50.000Tu primer cierre')
})

it('con los montos ocultos, tampoco los dice en voz alta', () => {
  toggleHiddenAmounts()
  open('/analisis?vista=evolucion', {
    closings: [closing('2026-10', 50_000), closing('2026-11', 80_000)],
  })
  expect(screen.getByRole('slider', { name: 'Mes' }).getAttribute('aria-valuetext')).toBe(
    'Noviembre de 2026: monto oculto',
  )
  expect(page()).not.toContain('80.000')
  toggleHiddenAmounts()
})

it('dice cuánto le ganó el sueldo a los precios, y deja afuera lo extraordinario', async () => {
  const salary = { kind: 'income', categoryId: 'sueldo' }
  open('/analisis?vista=evolucion', {
    movements: [movement('2026-09-05', 100_000, salary), movement('2026-11-05', 150_000, salary)],
  })
  expect(page()).toContain('Ganó 7,1')
  expect(page()).toContain('septiembre de 2026 hacían falta $ 140.000')
  const settings = within(screen.getByRole('group', { name: /extraordinarios/, hidden: true }))
  fireEvent.click(settings.getAllByRole('checkbox', { hidden: true })[0] as HTMLElement)
  expect(saveSalary).toHaveBeenCalledWith('yo', {
    ...defaultSettings,
    excluded: ['2026-11-05-150000'],
  })
})

it('explica qué hace falta cuando todavía no hay datos', () => {
  open('/analisis?vista=evolucion')
  expect(page()).toContain('por lo menos dos meses cerrados')
  expect(page()).toContain('al menos dos meses con sueldo')
})

it('resume el año, y lo compara con los mismos meses del anterior', async () => {
  open('/analisis?vista=anual', {
    movements: [
      movement('2025-11-05', 500, { categoryId: 'ropa' }),
      movement('2026-10-01', 9_000, { kind: 'income', categoryId: 'sueldo' }),
      ...spent,
    ],
  })
  expect(page()).toContain('Te quedó$ 1.000El año todavía no terminó')
  expect(page()).toContain('Gastos$ 667 por mes, en promedio$ 8.000')
  expect(page()).toContain('Gastos$ 6.500 más')
  expect(page()).toContain('Compara solo noviembre y diciembre de cada año')
  expect(page()).toContain('Octubre de 2026El mejor+$ 8.000')
  expect(page()).toContain('Septiembre de 2026$ 0')
  expect(page()).toContain('Supermercado100 % de los gastos$ 8.000')
  expect(page()).toContain('Lo que más bajóRopaDe $ 500 a $ 0−$ 500')

  await userEvent.click(screen.getByRole('link', { name: 'Ir a 2025' }))
  expect(page()).toContain('Con datos de noviembre y diciembre')
  expect(screen.queryByRole('link', { name: 'Ir a 2024' })).toBeNull()
  expect(screen.getByRole('link', { name: 'Año' }).getAttribute('aria-current')).toBe('page')
})

it('el eje incluye el cero y usa números redondos', () => {
  expect(scaleOf([3_000_000, 8_000_000])).toEqual({
    low: 0,
    high: 10_000_000,
    ticks: [0, 5_000_000, 10_000_000],
  })
  expect(scaleOf([-1_000_000, 2_000_000]).low).toBe(-1_000_000)
  expect(scaleOf([]).high).toBeGreaterThan(0)
})

it('abrevia las marcas del eje', () => {
  expect([0, 1_000, 500_000, 1_500_000, -20_000].map(roughly)).toEqual([
    '0',
    '1.000',
    '500 mil',
    '1,5 M',
    '-20 mil',
  ])
})
