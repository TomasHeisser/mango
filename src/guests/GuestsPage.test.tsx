// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Notice } from '../shared/Notice.tsx'
import { closeNotice } from '../shared/notices.ts'
import { GuestsPage } from './GuestsPage.tsx'
import { inviteGuest, removeGuest } from './store.ts'

vi.mock('./store.ts', () => ({
  watchGuests: (onChange: (guests: unknown) => void) => {
    onChange([
      { email: 'ana@example.com', isAdmin: true },
      { email: 'beto@example.com', isAdmin: false },
    ])
    return () => {}
  },
  inviteGuest: vi.fn(() => Promise.resolve()),
  removeGuest: vi.fn(() => Promise.resolve()),
}))

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  vi.clearAllMocks()
  closeNotice()
  render(
    <MemoryRouter>
      <Notice />
      <GuestsPage />
    </MemoryRouter>,
  )
})
afterEach(cleanup)

it('invita con el email en minúsculas, y avisa si está mal escrito o ya entra', async () => {
  await click('Invitar a alguien')
  const email = screen.getByLabelText('Email de su cuenta de Google')
  await userEvent.type(email, 'carla{Enter}')
  expect(screen.getByText(/Escribí un email completo/)).toBeDefined()
  await userEvent.clear(email)
  await userEvent.type(email, 'BETO@example.com')
  expect(screen.getByText('Ya tiene acceso')).toBeDefined()
  expect(inviteGuest).not.toHaveBeenCalled()

  await userEvent.clear(email)
  await userEvent.type(email, ' Carla@Example.com {Enter}')
  expect(inviteGuest).toHaveBeenCalledExactlyOnceWith('carla@example.com')
  expect(screen.getByRole('status').textContent).toContain('carla@example.com ya puede entrar')
})

it('quita el acceso con opción de deshacer, salvo a quien administra', async () => {
  expect(screen.queryByRole('button', { name: /ana@example.com/ })).toBeNull()
  await click('Quitar el acceso de beto@example.com')
  expect(removeGuest).toHaveBeenCalledExactlyOnceWith('beto@example.com')
  await click('Deshacer')
  expect(inviteGuest).toHaveBeenCalledExactlyOnceWith('beto@example.com')
})
