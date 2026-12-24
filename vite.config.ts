import react from '@vitejs/plugin-react'
import { configDefaults, defineConfig } from 'vitest/config'
import { serviceWorker } from './pwa/plugin.ts'

export default defineConfig({
  plugins: [react(), serviceWorker()],
  test: {
    // Sin esto las hojas de estilo llegan vacías y no se puede probar el contraste.
    css: true,
    // Las pruebas de reglas necesitan el emulador: npm run test:rules.
    exclude: [...configDefaults.exclude, 'firestore/**'],
  },
})
