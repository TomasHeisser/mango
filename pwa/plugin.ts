import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import type { Plugin } from 'vite'

const OUTPUT = 'sw.js'

/**
 * Completa el service worker con los archivos de `dir` y una versión basada en su contenido y en los
 * encabezados. El dispositivo guarda la página con los suyos: sin una versión nueva seguiría usando la
 * política de seguridad anterior.
 */
export async function buildServiceWorker(
  dir: string,
  template: string,
  headers: Record<string, string>,
): Promise<string> {
  const entries = await readdir(dir, { recursive: true, withFileTypes: true })
  const files = entries
    .filter((entry) => entry.isFile())
    .map((entry) => `/${relative(dir, join(entry.parentPath, entry.name)).split(sep).join('/')}`)
    .filter((file) => file !== `/${OUTPUT}` && !file.endsWith('.map'))
    .sort()

  const hash = createHash('sha256').update(template).update(JSON.stringify(headers))
  for (const file of files) hash.update(file).update(await readFile(join(dir, file)))

  return template
    .replace("'__VERSION__'", JSON.stringify(hash.digest('hex').slice(0, 12)))
    .replace("['__FILES__']", JSON.stringify(files))
}

export function serviceWorker(headers: Record<string, string>): Plugin {
  let outDir = ''
  return {
    name: 'mango-service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = join(config.root, config.build.outDir)
    },
    async closeBundle() {
      const template = await readFile(new URL('./service-worker.js', import.meta.url), 'utf8')
      await writeFile(join(outDir, OUTPUT), await buildServiceWorker(outDir, template, headers))
    },
  }
}
