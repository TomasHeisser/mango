import { initializeApp } from 'firebase/app'
import {
  browserPopupRedirectResolver,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth'
import {
  clearIndexedDbPersistence,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  terminate,
} from 'firebase/firestore'
import { forgetDraft } from './movements/draft.ts'
import { forgetSearches } from './movements/recentSearches.ts'
import { forgetDrafts } from './shared/drafts.ts'

function required(name: string): string {
  const value: unknown = import.meta.env[name]
  if (typeof value !== 'string' || !value) {
    throw new Error(`Falta ${name}. Copiá .env.example como .env.local y completalo.`)
  }
  return value
}

// Estos datos identifican al proyecto y no son secretos: el acceso lo controlan el login y las reglas.
const app = initializeApp({
  apiKey: required('VITE_FIREBASE_API_KEY'),
  authDomain: required('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId: required('VITE_FIREBASE_PROJECT_ID'),
  appId: required('VITE_FIREBASE_APP_ID'),
})

// La sesión se guarda en el dispositivo, para abrir la app sin conexión.
export const auth = initializeAuth(app, {
  persistence: indexedDBLocalPersistence,
  popupRedirectResolver: browserPopupRedirectResolver,
})
auth.languageCode = 'es'

// Guarda una copia en el dispositivo, para usar la app sin conexión y en varias pestañas.
export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
})

/** Marca que el último año ya está en este dispositivo. */
export const HISTORY_KEY = 'mango-historial'

/** Marca que quien usa este dispositivo ya pasó por el primer uso. */
export const STARTED_KEY = 'mango-empezado'

/** Borra la copia del dispositivo. Después hay que recargar: la base queda cerrada. */
export async function clearLocalData() {
  forgetDraft()
  forgetDrafts()
  localStorage.removeItem(HISTORY_KEY)
  forgetSearches()
  localStorage.removeItem(STARTED_KEY)
  await terminate(db)
  await clearIndexedDbPersistence(db)
}
