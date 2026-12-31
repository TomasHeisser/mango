// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Loading } from './Loading.tsx'

const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms))
const text = () => screen.getByRole('status').textContent

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.advanceTimersByTime(1000)
  vi.useRealTimers()
})

it('aparece solo si tarda más de un segundo', () => {
  render(<Loading />)
  pass(999)
  expect(text()).toBe('')
  pass(1)
  expect(text()).toBe('Cargando…')
})

it('dos esperas seguidas cuentan como una, y otra más tarde empieza de cero', () => {
  const { rerender } = render(<Loading key="sesión" />)
  pass(700)
  rerender(<Loading key="datos" />)
  pass(300)
  expect(text()).toBe('Cargando…')
  // Ya se estaba viendo: no se va y vuelve.
  rerender(<Loading key="más datos" />)
  expect(text()).toBe('Cargando…')

  rerender(<p>Listo</p>)
  pass(5000)
  rerender(<Loading key="otra pantalla" />)
  pass(900)
  expect(text()).toBe('')
})
