// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { Link, MemoryRouter, Route, useParams } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { fromHere } from './BackLink.tsx'
import { Page } from './Page.tsx'
import { Panes } from './Panes.tsx'
import { useRow } from './pane.ts'
import { setShortcuts, useShortcuts } from './shortcuts.ts'

vi.mock('../shared/unsynced.ts', () => ({ useUnsynced: () => false }))

let isWide = true
beforeEach(() => {
  isWide = true
  vi.stubGlobal('matchMedia', () => ({
    matches: isWide,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  vi.stubGlobal('scrollTo', () => {})
  Element.prototype.scrollIntoView = () => {}
})
afterEach(() => {
  cleanup()
  setShortcuts(true)
  vi.unstubAllGlobals()
})

function Row({ id }: { id: string }) {
  return (
    <Link {...useRow(`/movimientos/${id}`)} to={`/movimientos/${id}?mes=2026-12`} state={fromHere}>
      Fila {id}
    </Link>
  )
}

function List({ title }: { title: string }) {
  const [count, setCount] = useState(0)
  return (
    <Page title={title}>
      <button type="button" onClick={() => setCount(count + 1)}>
        Tocado {count}
      </button>
      {['a', 'b', 'c'].map((id) => (
        <Row key={id} id={id} />
      ))}
    </Page>
  )
}

function Detail() {
  const { id } = useParams()
  return (
    <Page title={`Detalle ${id}`} back="/movimientos">
      <input aria-label="Descripción" defaultValue={id} />
    </Page>
  )
}

function Screens() {
  useShortcuts()
  return (
    <Panes>
      <Route path="/" element={<Page title="Mes">Saldo</Page>} />
      <Route path="/movimientos" element={<List title="Movimientos" />} />
      <Route path="/movimientos/buscar" element={<List title="Buscar" />} />
      <Route path="/movimientos/:id" element={<Detail />} />
      <Route path="/personas/:id" element={<Page title="Bruno">Cuenta</Page>} />
      <Route path="/nuevo" element={<Page title="Nuevo">Carga</Page>} />
    </Panes>
  )
}

const open = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Screens />
    </MemoryRouter>,
  )
const titles = () =>
  screen.getAllByRole('heading', { level: 1 }).map(({ textContent }) => textContent)
const press = (keys: string) => userEvent.keyboard(keys)
const row = (id: string) => screen.getByRole('link', { name: `Fila ${id}` })

it('el detalle se abre al lado, y la lista queda como estaba', async () => {
  open('/movimientos')
  expect(screen.getByText(/^Elegí un movimiento/)).toBeDefined()
  await userEvent.click(screen.getByRole('button', { name: 'Tocado 0' }))
  await userEvent.click(row('b'))
  expect(titles()).toEqual(['Movimientos', 'Detalle b'])
  expect(screen.getByRole('button', { name: 'Tocado 1' })).toBeDefined()
  expect(row('b').getAttribute('aria-current')).toBe('true')
  expect(document.title).toBe('Detalle b · Mango')

  // Pasar a otra fila no suma un paso: Cerrar vuelve directo a la lista.
  await userEvent.click(row('c'))
  expect(screen.getByLabelText<HTMLInputElement>('Descripción').value).toBe('c')
  await userEvent.click(screen.getByRole('link', { name: 'Cerrar' }))
  expect(titles()).toEqual(['Movimientos'])
  expect(screen.getByRole('button', { name: 'Tocado 1' })).toBeDefined()
  expect(document.title).toBe('Movimientos · Mango')
})

it('desde Buscar, los resultados siguen al lado', async () => {
  open('/movimientos/buscar')
  await userEvent.click(row('a'))
  expect(titles()).toEqual(['Buscar', 'Detalle a'])
})

it('al abrir un detalle desde su dirección, trae la lista de su sección', () => {
  open('/movimientos/a?mes=2026-12')
  expect(titles()).toEqual(['Movimientos', 'Detalle a'])
})

it('en una pantalla angosta, el detalle reemplaza a la lista', async () => {
  isWide = false
  open('/movimientos')
  expect(screen.queryByText(/^Elegí un movimiento/)).toBeNull()
  await userEvent.click(row('a'))
  expect(titles()).toEqual(['Detalle a'])
  expect(screen.getByRole('link', { name: 'Volver' })).toBeDefined()
})

it('N carga con lo que se miraba al lado, y Esc lo cierra', async () => {
  open('/')
  await press('n')
  expect(titles()).toEqual(['Mes', 'Nuevo'])
  await press('{Escape}')
  expect(titles()).toEqual(['Mes'])
})

it('las flechas recorren la lista y abren donde se detienen', async () => {
  open('/movimientos')
  await press('{ArrowDown}{ArrowDown}{ArrowDown}{ArrowDown}{ArrowUp}')
  expect(document.activeElement).toBe(row('b'))
  await waitFor(() => expect(titles()).toEqual(['Movimientos', 'Detalle b']))
  // El foco se queda en la lista, y al cerrar también.
  expect(document.activeElement).toBe(row('b'))
  await press('{Escape}')
  expect(document.activeElement).toBe(row('b'))
})

it('mientras se escribe, las letras son letras y Esc solo sale del campo', async () => {
  open('/movimientos/a')
  await userEvent.type(screen.getByLabelText('Descripción'), 'n/')
  expect(screen.getByLabelText<HTMLInputElement>('Descripción').value).toBe('an/')
  await press('{Escape}')
  expect(titles()).toEqual(['Movimientos', 'Detalle a'])
  await press('{Escape}')
  expect(titles()).toEqual(['Movimientos'])
})

it('las letras se pueden apagar', async () => {
  setShortcuts(false)
  open('/')
  await press('n/')
  expect(titles()).toEqual(['Mes'])
  setShortcuts(true)
  await press('/')
  expect(titles()).toEqual(['Buscar'])
})
