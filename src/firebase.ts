import { initializeApp } from 'firebase/app'
import {
  browserPopupRedirectResolver,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth'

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
