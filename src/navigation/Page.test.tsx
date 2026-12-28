// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { Page } from './Page.tsx'

vi.mock('../shared/unsynced.ts', () => ({ useUnsynced: () => false }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('renueva el encabezado cuando el dispositivo cambia de modo, y no lo demás', () => {
  let isDark = false
  const listeners = new Set<() => void>()
  vi.stubGlobal('scrollTo', () => {})
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return isDark && query.includes('dark')
    },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }))
  render(
    <MemoryRouter>
      <Page title="Mes">
        <input aria-label="Monto" />
      </Page>
    </MemoryRouter>,
  )
  const header = screen.getByRole('heading').parentElement
  const field = screen.getByLabelText('Monto')
  act(() => {
    isDark = true
    for (const listener of listeners) listener()
  })
  expect(screen.getByRole('heading').parentElement).not.toBe(header)
  expect(screen.getByLabelText('Monto')).toBe(field)
})
