import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { buildServiceWorker } from './plugin.ts'

const template = "const VERSION = '__VERSION__'\nconst FILES = ['__FILES__']"
const headers = { 'Content-Security-Policy': "default-src 'none'" }
let dir = ''

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'mango-'))
  await mkdir(join(dir, 'assets'))
  await writeFile(join(dir, 'index.html'), 'inicio')
  await writeFile(join(dir, 'assets', 'app.js'), 'app')
})

afterEach(() => rm(dir, { recursive: true }))

it('incluye todos los archivos publicados, menos mapas y el propio service worker', async () => {
  await writeFile(join(dir, 'assets', 'app.js.map'), 'mapa')
  await writeFile(join(dir, 'sw.js'), 'anterior')
  expect(await buildServiceWorker(dir, template, headers)).toContain(
    'const FILES = ["/assets/app.js","/index.html"]',
  )
})

it('mantiene la versión si nada cambia y la renueva si cambia un archivo o un encabezado', async () => {
  const first = await buildServiceWorker(dir, template, headers)
  expect(await buildServiceWorker(dir, template, headers)).toBe(first)

  await writeFile(join(dir, 'index.html'), 'inicio nuevo')
  expect(await buildServiceWorker(dir, template, headers)).not.toBe(first)

  await writeFile(join(dir, 'index.html'), 'inicio')
  const stricter = { ...headers, 'X-Content-Type-Options': 'nosniff' }
  expect(await buildServiceWorker(dir, template, stricter)).not.toBe(first)
})
