import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import { securityHeaders } from './hosting/headers.ts'
import { serviceWorker } from './pwa/plugin.ts'

export default defineConfig(({ mode }) => ({
  plugins: [react(), serviceWorker()],
  // Los mismos encabezados que en el sitio publicado, para detectar antes lo que bloquean.
  preview: {
    headers: securityHeaders(loadEnv(mode, process.cwd()).VITE_FIREBASE_AUTH_DOMAIN ?? ''),
  },
  test: {
    // Sin esto las hojas de estilo llegan vacías y no se puede probar el contraste.
    css: true,
    // Las pruebas de reglas necesitan el emulador: npm run test:rules.
    exclude: [...configDefaults.exclude, 'firestore/**'],
  },
}))
