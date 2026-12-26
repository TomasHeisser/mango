// @vitest-environment jsdom
import { deleteUser, signOut } from 'firebase/auth'
import { beforeEach, expect, it, vi } from 'vitest'
import { deleteEverything } from '../data/store.ts'
import { isSynced } from '../shared/sync.ts'
import { deleteAccount, isDeletingAccount, readFarewell } from './account.ts'

vi.mock('firebase/auth', () => ({
  deleteUser: vi.fn(() => Promise.resolve()),
  signOut: vi.fn(() => Promise.resolve()),
}))
vi.mock('../firebase.ts', () => ({ auth: { currentUser: { uid: 'ana' } } }))
vi.mock('../data/store.ts', () => ({ deleteEverything: vi.fn(() => Promise.resolve()) }))
vi.mock('../shared/sync.ts', () => ({ isSynced: vi.fn(() => Promise.resolve(true)) }))

const run = () => deleteAccount('ana', 'ana@example.com')

beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
})

it('sin conexión, o si falla el borrado de los datos, la cuenta sigue', async () => {
  vi.mocked(isSynced).mockResolvedValueOnce(false)
  await expect(run()).rejects.toThrow()
  expect(deleteEverything).not.toHaveBeenCalled()

  vi.mocked(deleteEverything).mockRejectedValueOnce(new Error('cortado'))
  await expect(run()).rejects.toThrow('cortado')
  expect(isDeletingAccount()).toBe(false)
  expect(deleteUser).not.toHaveBeenCalled()
  expect(readFarewell()).toBeNull()
})

it('borra la cuenta después de los datos, y si eso falla cierra la sesión y lo cuenta', async () => {
  await run()
  const order = (mock: unknown) => vi.mocked(mock as () => void).mock.invocationCallOrder[0] ?? 0
  expect(order(deleteEverything)).toBeLessThan(order(deleteUser))
  expect(readFarewell()).toBe('complete')

  vi.mocked(deleteUser).mockRejectedValueOnce(new Error())
  await run()
  expect(signOut).toHaveBeenCalledOnce()
  expect(readFarewell()).toBe('partial')
})
