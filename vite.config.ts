import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { serviceWorker } from './pwa/plugin.ts'

export default defineConfig({
  plugins: [react(), serviceWorker()],
  test: {
    // Sin esto las hojas de estilo llegan vacías y no se puede probar el contraste.
    css: true,
  },
})
