import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  test: {
    // Sin esto las hojas de estilo llegan vacías y no se puede probar el contraste.
    css: true,
  },
})
