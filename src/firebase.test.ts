import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { emptyValues, keepDraft, readDraft } from './movements/draft.ts'
import { hasDraft, putDraft } from './shared/drafts.ts'

vi.mock('firebase/app', () => ({ initializeApp: vi.fn() }))
vi.mock('firebase/auth', () => ({
  initializeAuth: () => ({}),
  browserPopupRedirectResolver: {},
  indexedDBLocalPersistence: {},
}))
vi.mock('firebase/firestore', () => ({
  initializeFirestore: vi.fn(),
  persistentLocalCache: vi.fn(),
  persistentMultipleTabManager: vi.fn(),
  terminate: vi.fn(),
  clearIndexedDbPersistence: vi.fn(),
}))

beforeAll(() => {
  for (const name of ['API_KEY', 'AUTH_DOMAIN', 'PROJECT_ID', 'APP_ID']) {
    vi.stubEnv(`VITE_FIREBASE_${name}`, 'inventado')
  }
  vi.stubGlobal('localStorage', { removeItem: vi.fn() })
})
afterAll(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

it('al borrar los datos del dispositivo olvida todo lo que quedó escrito', async () => {
  const { clearLocalData } = await import('./firebase.ts')
  keepDraft('ana', { ...emptyValues, amount: '1.000' })
  putDraft('ana', 'movimiento/pizza', { values: {}, base: '' })

  await clearLocalData()
  expect(readDraft('ana')).toBeUndefined()
  expect(hasDraft('ana', 'movimiento/pizza')).toBe(false)
})
