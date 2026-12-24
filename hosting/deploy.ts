// Publica dist/ y las reglas de Firestore en un proyecto de Firebase.
// Usa solo lo que trae Node: corre con permiso para publicar, y así ninguna dependencia lo recibe.
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { join, relative, sep } from 'node:path'
import { gzipSync } from 'node:zlib'
import { cacheHeader, securityHeaders } from './headers.ts'

const HOSTING = 'https://firebasehosting.googleapis.com/v1beta1'
const RULES = 'https://firebaserules.googleapis.com/v1'

type Target = { project: string; token: string }

async function call<T>(token: string, method: string, url: string, body?: object | Buffer) {
  const isFile = Buffer.isBuffer(body)
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': isFile ? 'application/octet-stream' : 'application/json',
    },
    body: isFile ? new Uint8Array(body) : body && JSON.stringify(body),
  })
  const text = await response.text()
  if (!response.ok) throw new Error(`${method} ${url} respondió ${response.status}: ${text}`)
  return (isFile || !text ? {} : JSON.parse(text)) as T
}

export async function publishRules({ project, token }: Target, content: string) {
  const name = `projects/${project}/releases/cloud.firestore`
  const current = await call<{ rulesetName: string }>(token, 'GET', `${RULES}/${name}`)
  const { source } = await call<{ source: { files: { content: string }[] } }>(
    token,
    'GET',
    `${RULES}/${current.rulesetName}`,
  )
  if (source.files.length === 1 && source.files[0]?.content === content) return false

  const created = await call<{ name: string }>(
    token,
    'POST',
    `${RULES}/projects/${project}/rulesets`,
    { source: { files: [{ name: 'firestore.rules', content }] } },
  )
  await call(token, 'PATCH', `${RULES}/${name}`, { release: { name, rulesetName: created.name } })
  return true
}

/** `files` lleva la ruta pública de cada archivo y su contenido. */
export async function publishApp({ project, token }: Target, files: Map<string, Buffer>) {
  const version = await call<{ name: string }>(
    token,
    'POST',
    `${HOSTING}/sites/${project}/versions`,
    {
      config: {
        headers: [
          {
            glob: '**',
            headers: {
              ...securityHeaders(`${project}.firebaseapp.com`),
              'Cache-Control': cacheHeader('/'),
            },
          },
          { glob: '/assets/**', headers: { 'Cache-Control': cacheHeader('/assets/') } },
        ],
        // Todas las pantallas comparten el mismo HTML. Un archivo que falta tiene que dar error.
        rewrites: [{ glob: '!/@(assets)/**', path: '/index.html' }],
      },
    },
  )

  const hashes: Record<string, string> = {}
  const contents = new Map<string, Buffer>()
  for (const [path, content] of files) {
    const compressed = gzipSync(content, { level: 9 })
    const hash = createHash('sha256').update(compressed).digest('hex')
    hashes[path] = hash
    contents.set(hash, compressed)
  }
  const pending = await call<{ uploadRequiredHashes?: string[]; uploadUrl: string }>(
    token,
    'POST',
    `${HOSTING}/${version.name}:populateFiles`,
    { files: hashes },
  )
  await Promise.all(
    (pending.uploadRequiredHashes ?? []).map((hash) =>
      call(token, 'POST', `${pending.uploadUrl}/${hash}`, contents.get(hash)),
    ),
  )

  // Recién acá la ven los usuarios: si algo falló antes, sigue la versión anterior.
  await call(token, 'PATCH', `${HOSTING}/${version.name}?updateMask=status`, {
    status: 'FINALIZED',
  })
  await call(token, 'POST', `${HOSTING}/sites/${project}/releases?versionName=${version.name}`)
}

async function readFiles(folder: string) {
  const entries = await readdir(folder, { recursive: true, withFileTypes: true })
  const paths = entries.filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name))
  return new Map(
    await Promise.all(
      paths.map(
        async (path) =>
          [`/${relative(folder, path).split(sep).join('/')}`, await readFile(path)] as const,
      ),
    ),
  )
}

if (import.meta.main) {
  const { FIREBASE_PROJECT: project, GOOGLE_TOKEN: token } = process.env
  if (!project || !token) throw new Error('Faltan FIREBASE_PROJECT y GOOGLE_TOKEN.')
  const files = await readFiles('dist')
  if (!files.has('/index.html')) throw new Error('Falta dist/index.html: corré npm run build.')

  const changed = await publishRules(
    { project, token },
    await readFile('firestore/firestore.rules', 'utf8'),
  )
  process.stdout.write(changed ? 'Reglas publicadas.\n' : 'Las reglas no cambiaron.\n')
  await publishApp({ project, token }, files)
  process.stdout.write(`${files.size} archivos publicados en https://${project}.web.app\n`)
}
