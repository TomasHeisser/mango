// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { isSynced, whenSynced } from '../shared/sync.ts'
import { LeaveButton } from './LeaveButton.tsx'
import { leave } from './session.ts'

vi.mock('./session.ts', () => ({ leave: vi.fn() }))
vi.mock('../shared/sync.ts', () => ({ isSynced: vi.fn(), whenSynced: vi.fn() }))

beforeEach(() => {
  vi.mocked(leave).mockClear()
  vi.mocked(whenSynced).mockReturnValue(new Promise(() => {}))
  render(<LeaveButton />)
})
afterEach(cleanup)

const press = (name: string) => userEvent.click(screen.getByRole('button', { name }))

it('si está todo sincronizado, sale sin preguntar', async () => {
  vi.mocked(isSynced).mockResolvedValue(true)
  await press('Salir')
  expect(leave).toHaveBeenCalledOnce()
})

it('si hay cambios sin sincronizar, avisa que se pierden y permite quedarse', async () => {
  vi.mocked(isSynced).mockResolvedValue(false)
  await press('Salir')
  expect(screen.getByRole('alert').textContent).toContain('Si salís ahora, se pierden')
  expect(leave).not.toHaveBeenCalled()

  await press('Quedarme')
  expect(screen.queryByRole('alert')).toBeNull()
  expect(leave).not.toHaveBeenCalled()

  await press('Salir')
  await press('Salir y perderlos')
  expect(leave).toHaveBeenCalledOnce()
})

it('deja de preguntar si los cambios se sincronizan mientras tanto', async () => {
  let arrive = () => {}
  vi.mocked(isSynced).mockResolvedValue(false)
  vi.mocked(whenSynced).mockReturnValue(new Promise((resolve) => (arrive = resolve)))
  await press('Salir')
  expect(screen.getByRole('alert')).toBeDefined()

  await act(async () => arrive())
  expect(screen.getByRole('button', { name: 'Salir' })).toBeDefined()
  expect(leave).not.toHaveBeenCalled()
})
