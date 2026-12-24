import { gunzipSync } from 'node:zlib'
import { afterEach, expect, it, vi } from 'vitest'
import { publishApp, publishRules } from './deploy.ts'

const target = { project: 'demo', token: 'prueba' }
type Reply = (url: string, init: RequestInit) => object | undefined

/** Simula a Google y anota los pedidos en orden. */
function fakeGoogle(reply: Reply) {
  const calls: { step: string; body: unknown }[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({
      step: `${init.method} ${url.replace(/^https:\/\/[^/]+\/v1(beta1)?\//, '')}`,
      body: init.body,
    })
    const answer = reply(url, init)
    return answer ? Response.json(answer) : new Response('sin permiso', { status: 403 })
  })
  return calls
}
afterEach(() => vi.unstubAllGlobals())

const files = new Map([
  ['/index.html', Buffer.from('<p>Mango</p>')],
  ['/assets/a.js', Buffer.from('1')],
])
const hosting: Reply = (url, init) => {
  if (url.endsWith('/versions')) return { name: 'sites/demo/versions/v1' }
  if (!url.endsWith(':populateFiles')) return {}
  const sent = JSON.parse(String(init.body)).files
  return {
    uploadUrl: 'https://subida.example.com/v1/subir',
    uploadRequiredHashes: [sent['/index.html']],
  }
}

it('sube solo lo que falta y publica al final', async () => {
  const calls = fakeGoogle(hosting)
  await publishApp(target, files)
  expect(calls.map((c) => c.step.replace(/[0-9a-f]{64}/, 'HUELLA'))).toEqual([
    'POST sites/demo/versions',
    'POST sites/demo/versions/v1:populateFiles',
    'POST subir/HUELLA',
    'PATCH sites/demo/versions/v1?updateMask=status',
    'POST sites/demo/releases?versionName=sites/demo/versions/v1',
  ])
  expect(gunzipSync(calls[2]?.body as Uint8Array).toString()).toBe('<p>Mango</p>')
  expect(String(calls[0]?.body)).toContain('frame-src https://demo.firebaseapp.com')
})

it('si falla una subida, no publica', async () => {
  const calls = fakeGoogle((url, init) =>
    url.includes('/subir/') ? undefined : hosting(url, init),
  )
  await expect(publishApp(target, files)).rejects.toThrow('403')
  expect(calls.some((c) => c.step.includes('releases'))).toBe(false)
})

const rules: Reply = (url) =>
  url.includes('/releases/')
    ? { rulesetName: 'projects/demo/rulesets/actual' }
    : { name: 'projects/demo/rulesets/nueva', source: { files: [{ content: 'actual' }] } }

it('publica las reglas solo si cambiaron', async () => {
  const same = fakeGoogle(rules)
  expect(await publishRules(target, 'actual')).toBe(false)
  expect(same.every((c) => c.step.startsWith('GET'))).toBe(true)

  const changed = fakeGoogle(rules)
  expect(await publishRules(target, 'nueva')).toBe(true)
  expect(changed.at(-1)?.step).toBe('PATCH projects/demo/releases/cloud.firestore')
  expect(String(changed.at(-1)?.body)).toContain('rulesets/nueva')
})
