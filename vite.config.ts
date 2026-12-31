import react from '@vitejs/plugin-react'
import { loadEnv } from 'vite'
import { configDefaults, defineConfig } from 'vitest/config'
import { securityHeaders } from './hosting/headers.ts'
import { serviceWorker } from './pwa/plugin.ts'

export default defineConfig(({ mode }) => {
  const headers = securityHeaders(loadEnv(mode, process.cwd()).VITE_FIREBASE_AUTH_DOMAIN ?? '')
  return {
    plugins: [react(), serviceWorker(headers)],
    build: {
      rolldownOptions: {
        output: {
          // Las dependencias pesan mucho más que Mango y cambian poco: en un archivo aparte, una
          // versión nueva no obliga a descargarlas otra vez.
          codeSplitting: { groups: [{ name: 'dependencias', test: /node_modules/ }] },
        },
      },
    },
    // Los mismos encabezados que en el sitio publicado, para detectar antes lo que bloquean.
    preview: { headers },
    test: {
      // Sin esto las hojas de estilo llegan vacías y no se puede probar el contraste.
      css: true,
      setupFiles: './src/shared/testSetup.ts',
      // Las pruebas de reglas necesitan el emulador: npm run test:rules.
      exclude: [...configDefaults.exclude, 'firestore/**'],
    },
  }
})
