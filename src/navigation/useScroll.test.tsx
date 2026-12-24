// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { BackLink, fromHere } from './BackLink.tsx'
import { useScroll } from './useScroll.ts'

/** Hasta dónde deja bajar el contenido: la lista tarda en tener sus datos. */
let height = 0
let grow = () => {}

beforeEach(() => {
  height = 1000
  vi.stubGlobal('scrollY', 0)
  vi.stubGlobal('scrollTo', (_: number, y: number) => {
    vi.stubGlobal('scrollY', Math.min(y, height))
    window.dispatchEvent(new Event('scroll'))
  })
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(onResize: () => void) {
        grow = onResize
      }
      observe() {}
      disconnect() {
        grow = () => {}
      }
    },
  )
  render(
    <MemoryRouter>
      <Routes>
        <Route path="/" element={<List />} />
        <Route path="/detalle" element={<Detail />} />
      </Routes>
    </MemoryRouter>,
  )
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function List() {
  useScroll()
  return (
    <Link to="/detalle" state={fromHere}>
      Abrir
    </Link>
  )
}

function Detail() {
  useScroll()
  return <BackLink to="/" />
}

async function goAndReturn() {
  window.scrollTo(0, 400)
  await userEvent.click(screen.getByRole('link', { name: 'Abrir' }))
  expect(window.scrollY).toBe(0)
  height = 0
  await userEvent.click(screen.getByRole('link', { name: 'Volver' }))
  expect(window.scrollY).toBe(0)
}

it('una pantalla nueva empieza arriba, y al volver espera los datos para bajar', async () => {
  await goAndReturn()
  height = 1000
  grow()
  expect(window.scrollY).toBe(400)
})

it('si ya se empezó a usar la pantalla, no la mueve', async () => {
  await goAndReturn()
  await userEvent.keyboard('a')
  height = 1000
  grow()
  expect(window.scrollY).toBe(0)
})
