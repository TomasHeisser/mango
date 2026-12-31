// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import html from '../../index.html?raw'
import { type SavedClosing, startingPoint } from '../control/closing.ts'
import { setTheme } from '../shared/theme.ts'
import { setUnsynced } from '../shared/unsynced.ts'
import { SettingsPage } from './SettingsPage.tsx'

let closings: SavedClosing[] = []
vi.mock('../control/useClosings.ts', () => ({ useClosings: () => closings }))
vi.mock('../auth/session.ts', () => ({ leave: vi.fn() }))
vi.mock('../shared/sync.ts', () => ({ isSynced: () => Promise.resolve(true) }))

const media = (mode: string) =>
  document.querySelector(`meta[data-mode="${mode}"]`)?.getAttribute('media')

beforeEach(() => {
  document.head.innerHTML = new DOMParser().parseFromString(html, 'text/html').head.innerHTML
  render(
    <MemoryRouter>
      <SettingsPage session={{ userId: 'ana', email: 'ana@example.com' }} isAdmin={false} />
    </MemoryRouter>,
  )
})
afterEach(() => {
  cleanup()
  setTheme('auto')
  setUnsynced(false)
})

it('el tema se elige, se recuerda en el dispositivo y vuelve a automático', async () => {
  expect(screen.getByLabelText<HTMLInputElement>('Automático').checked).toBe(true)
  expect(media('dark')).toBe('(prefers-color-scheme: dark)')

  await userEvent.click(screen.getByLabelText('Oscuro'))
  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(localStorage.getItem('mango:tema')).toBe('dark')
  expect([media('light'), media('dark')]).toEqual(['not all', 'all'])

  await userEvent.click(screen.getByLabelText('Automático'))
  expect(document.documentElement.dataset.theme).toBeUndefined()
  expect(localStorage.getItem('mango:tema')).toBeNull()
  expect(media('dark')).toBe('(prefers-color-scheme: dark)')
})

it('dice si todo está en la nube', () => {
  expect(screen.getByText(/Todo lo que cargaste está en la nube/)).toBeTruthy()
  cleanup()
  setUnsynced(true)
  render(
    <MemoryRouter>
      <SettingsPage session={{ userId: 'ana', email: 'ana@example.com' }} isAdmin={false} />
    </MemoryRouter>,
  )
  expect(screen.queryByText(/está en la nube/)).toBeNull()
  expect(screen.getByText(/Hay cambios sin sincronizar/)).toBeTruthy()
})

it('ofrece corregir el saldo inicial hasta que se cierra otro mes', () => {
  const open = (saved: SavedClosing[]) => {
    cleanup()
    closings = saved
    render(
      <MemoryRouter>
        <SettingsPage session={{ userId: 'ana', email: 'ana@example.com' }} isAdmin={false} />
      </MemoryRouter>,
    )
    return screen.queryByRole('link', { name: /^Saldo inicial/ })
  }
  const start = { ...startingPoint(100, 900), id: '2026-11' }
  expect(open([])).toBeNull()
  expect(open([start])).not.toBeNull()
  expect(open([start, { ...start, id: '2026-12' }])).toBeNull()
})
