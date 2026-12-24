import { readFile } from 'node:fs/promises'
import { runInNewContext } from 'node:vm'
import { expect, it } from 'vitest'

/** Instala una versión con estos archivos y devuelve los que tuvo que descargar. */
async function install(files: string[], savedBefore: string[]) {
  const code = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8')
  const downloaded = new Set<string>()
  const stored = new Set<string>()
  let done: Promise<unknown> = Promise.resolve()
  type Install = { waitUntil: (work: Promise<unknown>) => void }

  runInNewContext(code.replace("['__FILES__']", JSON.stringify(files)), {
    self: {
      addEventListener: (type: string, listener: (event: Install) => void) => {
        if (type === 'install') listener({ waitUntil: (work) => (done = work) })
      },
    },
    caches: {
      match: async (file: string) => (savedBefore.includes(file) ? 'copia' : undefined),
      open: async () => ({
        put: async (file: string) => stored.add(file),
        add: async (request: { file: string }) => {
          downloaded.add(request.file)
          stored.add(request.file)
        },
      }),
    },
    Request: class {
      file: string
      constructor(file: string) {
        this.file = file
      }
    },
  })
  await done
  return { downloaded: [...downloaded].sort(), stored: [...stored].sort() }
}

it('guarda todo, pero no vuelve a descargar lo que ya estaba y no cambió', async () => {
  const files = ['/assets/dependencias-a1.js', '/assets/index-b2.js', '/index.html']
  // index.html conserva el nombre aunque cambie: siempre se descarga.
  const { downloaded, stored } = await install(files, ['/assets/dependencias-a1.js', '/index.html'])
  expect(downloaded).toEqual(['/assets/index-b2.js', '/index.html'])
  expect(stored).toEqual(files)
})
