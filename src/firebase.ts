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
import { forgetDownload } from './data/lastDownload.ts'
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

const projectId = required('VITE_FIREBASE_PROJECT_ID')

// Estos datos identifican al proyecto y no son secretos: el acceso lo controlan el login y las reglas.
const app = initializeApp({
  apiKey: required('VITE_FIREBASE_API_KEY'),
  authDomain: required('VITE_FIREBASE_AUTH_DOMAIN'),
  projectId,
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

/** El nombre que Firestore le pone a esa copia. */
export const LOCAL_COPY = `firestore/[DEFAULT]/${projectId}/main`

/** Marca que el último año ya está en este dispositivo. */
export const HISTORY_KEY = 'mango-historial'

/** Marca que quien usa este dispositivo ya pasó por el primer uso. */
export const STARTED_KEY = 'mango-empezado'

/** Borra la copia del dispositivo. Después hay que recargar: la base queda cerrada. */
export async function clearLocalData() {
  forgetEverything()
  await terminate(db)
  await clearIndexedDbPersistence(db)
}

/** Lo mismo, si todavía no se usó la base. No hace falta recargar. */
export async function clearUnusedData() {
  forgetEverything()
  await clearIndexedDbPersistence(db)
}

function forgetEverything() {
  forgetDraft()
  forgetDrafts()
  localStorage.removeItem(HISTORY_KEY)
  forgetSearches()
  forgetDownload()
  localStorage.removeItem(STARTED_KEY)
}
