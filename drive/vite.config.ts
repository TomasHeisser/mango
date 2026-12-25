import { defineConfig } from 'vite'

/** Junta todo en un solo archivo, listo para pegar en Google Apps Script. */
export default defineConfig({
  build: {
    outDir: 'dist-drive',
    target: 'es2020',
    minify: false,
    lib: {
      entry: 'drive/backup.ts',
      formats: ['iife'],
      name: 'Mango',
      fileName: () => 'Codigo.js',
    },
    rolldownOptions: {
      output: {
        // Apps Script solo puede ejecutar funciones declaradas a la vista.
        footer:
          'function respaldar() { Mango.backUp() }\nfunction instalar() { Mango.install("respaldar") }',
      },
    },
  },
  publicDir: false,
})
