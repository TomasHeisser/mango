// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { confirmIdentity, deleteAccount } from './account.ts'
import { DeleteAccountPage } from './DeleteAccountPage.tsx'

vi.mock('./account.ts', () => ({
  confirmIdentity: vi.fn(() => Promise.resolve()),
  deleteAccount: vi.fn(() => Promise.resolve()),
}))
vi.mock('../data/download.ts', () => ({ downloadBackup: vi.fn() }))

const session = { userId: 'ana', email: 'ana@example.com' }
const open = (isAdmin = false) =>
  render(
    <MemoryRouter>
      <DeleteAccountPage session={session} isAdmin={isAdmin} />
    </MemoryRouter>,
  )
const write = (word: string) => userEvent.type(screen.getByRole('textbox'), word)
const confirm = () => userEvent.click(screen.getByRole('button', { name: 'Eliminar mi cuenta' }))

beforeEach(() => vi.clearAllMocks())
afterEach(cleanup)

it('no hace nada sin la palabra, y ofrece descargar todo', async () => {
  open()
  expect(screen.getByRole('button', { name: 'Descargar en Excel' })).toBeDefined()
  await write('elimin')
  await confirm()
  expect(screen.getByText('Escribí ELIMINAR')).toBeDefined()
  expect(confirmIdentity).not.toHaveBeenCalled()
})

it('borra recién cuando Google confirma que es la misma persona', async () => {
  const mismatch = Object.assign(new Error(), { code: 'auth/user-mismatch' })
  vi.mocked(confirmIdentity).mockRejectedValueOnce(mismatch)
  open()
  await write('eliminar')
  await confirm()
  expect(screen.getByRole('alert').textContent).toContain('Elegiste otra cuenta')
  expect(deleteAccount).not.toHaveBeenCalled()

  await confirm()
  expect(deleteAccount).toHaveBeenCalledExactlyOnceWith('ana', 'ana@example.com')
})

it('si no se terminó de borrar, lo dice y se puede repetir', async () => {
  vi.mocked(deleteAccount).mockRejectedValueOnce(new Error())
  open()
  await write('ELIMINAR')
  await confirm()
  expect(screen.getByRole('alert').textContent).toContain('No se terminó de eliminar')
  await confirm()
  expect(deleteAccount).toHaveBeenCalledTimes(2)
})

it('quien administra no puede dejar a Mango sin nadie a cargo', () => {
  open(true)
  expect(screen.getByText(/Primero dale el rol a otra persona/)).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Eliminar mi cuenta' })).toBeNull()
})
