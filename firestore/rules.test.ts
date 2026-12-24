import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-mango',
    firestore: {
      host: '127.0.0.1',
      port: Number(process.env.EMULATOR_PORT),
      rules: readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8'),
    },
  })
})

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'invites/ana@example.com'), {})
    await setDoc(doc(db, 'invites/beto@example.com'), {})
    await setDoc(doc(db, 'users/ana/movements/1'), { note: 'de Ana' })
  })
})

afterAll(() => env.cleanup())

function as(uid: string, token: object = {}) {
  const claims = { email: `${uid}@example.com`, email_verified: true, ...token }
  return env.authenticatedContext(uid, claims).firestore()
}

describe('datos de cada persona', () => {
  it('quien está invitado lee y escribe lo suyo', async () => {
    const db = as('ana')
    await assertSucceeds(getDoc(doc(db, 'users/ana/movements/1')))
    await assertSucceeds(setDoc(doc(db, 'users/ana/movements/2'), { note: 'nuevo' }))
    await assertSucceeds(getDocs(collection(db, 'users/ana/movements')))
  })

  it('no distingue mayúsculas en el email', async () => {
    const db = as('ana', { email: 'Ana@Example.com' })
    await assertSucceeds(getDoc(doc(db, 'users/ana/movements/1')))
  })

  it('otra persona invitada no puede leer, escribir ni borrar', async () => {
    const db = as('beto')
    await assertFails(getDoc(doc(db, 'users/ana/movements/1')))
    await assertFails(getDocs(collection(db, 'users/ana/movements')))
    await assertFails(setDoc(doc(db, 'users/ana/movements/1'), { note: 'pisado' }))
    await assertFails(deleteDoc(doc(db, 'users/ana/movements/1')))
  })

  it('sin invitación no se accede ni a lo propio', async () => {
    const db = as('carla')
    await assertFails(getDoc(doc(db, 'users/carla')))
    await assertFails(setDoc(doc(db, 'users/carla'), {}))
  })

  it('al quitar la invitación se pierde el acceso', async () => {
    await env.withSecurityRulesDisabled((context) =>
      deleteDoc(doc(context.firestore(), 'invites/ana@example.com')),
    )
    await assertFails(getDoc(doc(as('ana'), 'users/ana/movements/1')))
  })

  it('no alcanza con un email sin verificar, sin email o sin sesión', async () => {
    for (const db of [
      as('ana', { email_verified: false }),
      env.authenticatedContext('ana').firestore(),
      env.unauthenticatedContext().firestore(),
    ]) {
      await assertFails(getDoc(doc(db, 'users/ana/movements/1')))
    }
  })
})

describe('invitaciones', () => {
  it('cada persona consulta solo la suya, exista o no', async () => {
    await assertSucceeds(getDoc(doc(as('ana'), 'invites/ana@example.com')))
    await assertSucceeds(getDoc(doc(as('carla'), 'invites/carla@example.com')))
    await assertFails(getDoc(doc(as('ana'), 'invites/beto@example.com')))
    await assertFails(getDocs(collection(as('ana'), 'invites')))
  })

  it('nadie puede invitarse, invitar a otro ni darse el rol de administrador', async () => {
    await assertFails(setDoc(doc(as('carla'), 'invites/carla@example.com'), {}))
    await assertFails(setDoc(doc(as('ana'), 'invites/carla@example.com'), {}))
    await assertFails(setDoc(doc(as('ana'), 'invites/ana@example.com'), { role: 'admin' }))
    await assertFails(deleteDoc(doc(as('ana'), 'invites/beto@example.com')))
  })
})

it('todo lo demás está negado', async () => {
  await assertFails(getDoc(doc(as('ana'), 'otra/cosa')))
  await assertFails(setDoc(doc(as('ana'), 'otra/cosa'), {}))
})
