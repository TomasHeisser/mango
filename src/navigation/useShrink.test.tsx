// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useShrink } from './useShrink.ts'

function Bar() {
  return (
    <>
      <output>{useShrink() ? 'achicada' : 'completa'}</output>
      <Link to="/otra">Otra</Link>
    </>
  )
}

function scroll(...positions: number[]) {
  for (const y of positions) {
    act(() => {
      vi.stubGlobal('scrollY', y)
      window.dispatchEvent(new Event('scroll'))
    })
  }
}

const bar = () => screen.getByRole('status').textContent

beforeEach(() => {
  vi.stubGlobal('scrollY', 0)
  vi.stubGlobal('innerHeight', 800)
  vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(2000)
  render(
    <MemoryRouter>
      <Bar />
    </MemoryRouter>,
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('se achica al bajar y vuelve al subir', () => {
  scroll(30, 60)
  expect(bar()).toBe('achicada')
  scroll(50, 40)
  expect(bar()).toBe('completa')
})

it('no se mueve con un recorrido mínimo', () => {
  scroll(100, 200, 195, 200, 194)
  expect(bar()).toBe('achicada')
})

it('vuelve al llegar arriba', () => {
  scroll(20, 40, 20)
  expect(bar()).toBe('completa')
})

it('no toma el rebote del final como una subida', () => {
  scroll(400, 800, 1200, 1260, 1230, 1200)
  expect(bar()).toBe('achicada')
})

it('queda completa al volver al lugar donde se estaba', () => {
  scroll(900)
  expect(bar()).toBe('completa')
})

it('vuelve al cambiar de pantalla', async () => {
  scroll(100, 200)
  await userEvent.click(screen.getByRole('link'))
  expect(bar()).toBe('completa')
})
