// Prueba las reglas contra el emulador oficial de Firestore. Necesita Java 21 o posterior.
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Versión y huella publicadas por Google en firebase-tools 16.0.1.
const FILE = 'cloud-firestore-emulator-v1.23.0.jar'
const SHA256 = '05fc86a1b77fd2c2cb145b54a23755a48fdd990699aff2916b8d560bff55867a'
const URL = `https://storage.googleapis.com/firebase-preview-drop/emulator/${FILE}`
const CACHE = join(homedir(), '.cache', 'mango')

async function getEmulator(): Promise<string> {
  const path = join(CACHE, FILE)
  if (!existsSync(path)) {
    process.stdout.write('Descargando el emulador de Firestore (140 MB)…\n')
    const response = await fetch(URL)
    if (!response.ok) throw new Error(`No se pudo descargar el emulador: ${response.status}`)
    await mkdir(CACHE, { recursive: true })
    await writeFile(path, Buffer.from(await response.arrayBuffer()))
  }
  // Se comprueba siempre, también si ya estaba descargado.
  const hash = createHash('sha256').update(await readFile(path))
  if (hash.digest('hex') !== SHA256) throw new Error(`La huella de ${path} no coincide. Borralo.`)
  return path
}

/** Pide al sistema un puerto libre, para no chocar con otro programa. */
function getFreePort(): Promise<number> {
  return new Promise((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const address = server.address()
      server.close(() => resolve(typeof address === 'object' && address ? address.port : 0))
    })
  })
}

async function waitUntilReady(port: number) {
  for (let attempt = 0; attempt < 100; attempt++) {
    const ready = await fetch(`http://127.0.0.1:${port}`).then(
      (response) => response.ok,
      () => false,
    )
    if (ready) return
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error('El emulador no arrancó. Revisá que esté instalado Java 21 o posterior.')
}

const jar = await getEmulator()
const port = await getFreePort()
// En español el emulador falla al armar sus mensajes de error, así que se lo fuerza a inglés.
const java = ['-Duser.language=en', '-jar', jar, '--host', '127.0.0.1', '--port', String(port)]
const emulator = spawn('java', java, { stdio: 'ignore' })
// Sin Java no hay proceso: waitUntilReady lo informa.
emulator.on('error', () => {})

try {
  await waitUntilReady(port)
  const tests = spawn('npx', ['vitest', 'run', '--config', 'firestore/vitest.config.ts'], {
    stdio: 'inherit',
    env: { ...process.env, EMULATOR_PORT: String(port) },
  })
  process.exitCode = await new Promise<number>((resolve) =>
    tests.on('close', (code) => resolve(code ?? 1)),
  )
} finally {
  emulator.kill()
}
