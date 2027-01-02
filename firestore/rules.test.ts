import { readFileSync } from 'node:fs'
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

let env: RulesTestEnvironment

const movement = {
  kind: 'expense',
  status: 'confirmed',
  cents: 1_250_000,
  date: '2026-12-24',
  categoryId: 'supermercado',
  note: 'de Ana',
  method: 'bank',
  createdAt: Timestamp.fromMillis(1_800_000_000_000),
}
const category = {
  name: 'Supermercado',
  kind: 'expense',
  group: 'comida',
  order: 0,
  archived: false,
}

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
    await setDoc(doc(db, 'users/ana/movements/1'), movement)
    await setDoc(doc(db, 'users/ana/categories/1'), category)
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
    await assertSucceeds(setDoc(doc(db, 'users/ana/movements/2'), movement))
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
    await assertFails(setDoc(doc(db, 'users/ana/movements/1'), movement))
    await assertFails(deleteDoc(doc(db, 'users/ana/movements/1')))
  })

  it('sin invitación no se accede ni a lo propio', async () => {
    const db = as('carla')
    await assertFails(getDoc(doc(db, 'users/carla/movements/1')))
    await assertFails(setDoc(doc(db, 'users/carla/movements/1'), movement))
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

describe('movimientos', () => {
  const save = (change: object) =>
    setDoc(doc(as('ana'), 'users/ana/movements/2'), { ...movement, ...change })

  it.each([
    { kind: 'income', status: 'pending', method: 'cash' },
    { cents: 1 },
    { cents: 10_000_000_000_000 },
    { note: '' },
    { note: 'ñ'.repeat(200) },
    { status: 'skipped', recurringId: 'internet' },
    { origin: 'ENE27, fila 2' },
    { others: 500, method: 'other' },
    { cents: 0, others: 500 },
    { method: 'credit', purchasedOn: '2026-12-24' },
    { method: 'credit', installment: 6, installments: 6, purchaseId: 'x' },
    { usd: 10_000, planId: 'bici' },
    { tagIds: ['viaje'] },
    { tagIds: Array.from({ length: 10 }, (_, index) => `${index}${'a'.repeat(20)}`) },
  ])('acepta %j', (change) => assertSucceeds(save(change)))

  it.each([
    { cents: 0 },
    { cents: -100 },
    { cents: 10.5 },
    { cents: '100' },
    { cents: 10_000_000_000_001 },
    { date: '2026-13-01' },
    { date: '24/12/2026' },
    { date: ' 2026-12-24 ' },
    { categoryId: '' },
    { note: 'a'.repeat(201) },
    { note: null },
    { kind: 'otro' },
    { status: 'otro' },
    { method: 'otro' },
    { recurringId: '' },
    { recurringId: 5 },
    { origin: '' },
    { origin: 'a'.repeat(201) },
    { createdAt: '2026-12-24' },
    { extra: true },
    { others: 0 },
    { others: -5 },
    { cents: -5, others: 500 },
    { purchasedOn: 'ayer' },
    { installment: 7, installments: 6 },
    { installment: 0, installments: 6 },
    { installment: 1, installments: 61 },
    { purchaseId: '' },
    { usd: 0 },
    { usd: 1.5 },
    { planId: '' },
    { tagIds: 'viaje' },
    { tagIds: [] },
    { tagIds: [''] },
    { tagIds: [5] },
    { tagIds: ['viaje', 'viaje'] },
    { tagIds: Array.from({ length: 11 }, (_, index) => `${index}`) },
  ])('rechaza %j', (change) => assertFails(save(change)))

  it('rechaza un movimiento incompleto', async () => {
    const { note, ...incomplete } = movement
    await assertFails(setDoc(doc(as('ana'), 'users/ana/movements/2'), incomplete))
  })

  it('se corrige y se borra, pero no cambia cuándo se cargó', async () => {
    const saved = doc(as('ana'), 'users/ana/movements/1')
    await assertSucceeds(updateDoc(saved, { cents: 500 }))
    await assertFails(updateDoc(saved, { cents: 0 }))
    await assertFails(updateDoc(saved, { createdAt: Timestamp.fromMillis(0) }))
    await assertSucceeds(deleteDoc(saved))
  })
})

describe('categorías', () => {
  const saved = () => doc(as('ana'), 'users/ana/categories/1')

  it('se crean, se renombran y se archivan', async () => {
    await assertSucceeds(setDoc(doc(as('ana'), 'users/ana/categories/2'), category))
    await assertSucceeds(updateDoc(saved(), { name: 'Super', order: 3, archived: true }))
  })

  it('no pasan de gasto a ingreso, porque cambiaría el historial', async () => {
    await assertFails(updateDoc(saved(), { kind: 'income' }))
  })

  it('las borra solo su dueño', async () => {
    await assertFails(deleteDoc(doc(as('beto'), 'users/ana/categories/1')))
    await assertSucceeds(deleteDoc(saved()))
  })

  it.each([
    { name: '' },
    { name: 'a'.repeat(41) },
    { group: 'otra' },
    { order: 1.5 },
    { archived: 'no' },
    { x: 1 },
  ])('rechaza %j', (change) =>
    assertFails(setDoc(doc(as('ana'), 'users/ana/categories/2'), { ...category, ...change })),
  )

  it('otra persona no las ve', async () => {
    await assertFails(getDocs(collection(as('beto'), 'users/ana/categories')))
  })
})

describe('fijos', () => {
  const recurring = {
    name: 'Internet',
    kind: 'expense',
    categoryId: 'internet',
    cents: 100_000,
    method: 'bank',
    every: 1,
    start: '2026-12',
    end: null,
    day: null,
    order: 0,
    paused: false,
  }
  const saved = (uid = 'ana') => doc(as(uid), 'users/ana/recurring/1')

  it('se crean, se cambian y se borran', async () => {
    await assertSucceeds(setDoc(saved(), recurring))
    await assertSucceeds(updateDoc(saved(), { day: 31, end: '2026-12', every: 12, paused: true }))
    for (const split of ['', 'ana=1', 'mk1-a2=3,beto=$500050']) {
      await assertSucceeds(updateDoc(saved(), { split }))
    }
    await assertSucceeds(deleteDoc(saved()))
  })

  it.each([
    { name: '' },
    { name: 'a'.repeat(41) },
    { cents: 0 },
    { every: 4 },
    { start: '2026-13' },
    { end: '2026-11' },
    { end: '' },
    { day: 0 },
    { day: 32 },
    { day: 1.5 },
    { categoryId: '' },
    { paused: 'no' },
    { split: null },
    { split: 'ana' },
    { split: 'ana=4' },
    { split: 'ana=$0' },
    { split: 'ana=1,' },
    { extra: true },
  ])('rechaza %j', (change) => assertFails(setDoc(saved(), { ...recurring, ...change })))

  it('otra persona no los ve ni los cambia', async () => {
    await assertFails(getDoc(saved('beto')))
    await assertFails(setDoc(saved('beto'), recurring))
  })
})

describe('qué se toma como sueldo', () => {
  const settings = { categoryIds: ['sueldo'], since: '2026-01', excluded: [] as string[] }
  const saved = (uid = 'ana') => doc(as(uid), 'users/ana/settings/salary')

  it('se guarda y se corrige', async () => {
    await assertSucceeds(setDoc(saved(), settings))
    await assertSucceeds(updateDoc(saved(), { since: null, excluded: ['aguinaldo'] }))
    await assertSucceeds(updateDoc(saved(), { categoryIds: [] }))
    // Lo más grande que puede guardar la app.
    const many = (count: number) => Array.from({ length: count }, (_, i) => `${i}`.padEnd(100, 'x'))
    await assertSucceeds(
      setDoc(saved(), { ...settings, categoryIds: many(100), excluded: many(200) }),
    )
  })

  it.each([
    { since: 'ayer' },
    { categoryIds: 'sueldo' },
    { excluded: Array.from({ length: 201 }, String) },
    { categoryIds: ['a'.repeat(101)] },
    { categoryIds: [''] },
    { categoryIds: ['sueldo,otra'] },
    { categoryIds: [{ id: 'sueldo' }] },
    { categoryIds: ['sueldo', null] },
    { excluded: ['aguinaldo', 5] },
    { extra: true },
  ])('se rechaza con %o', async (change) => {
    await assertFails(setDoc(saved(), { ...settings, ...change }))
  })

  it('nadie más lo ve, y no se guardan otros ajustes', async () => {
    await assertFails(getDoc(saved('beto')))
    await assertFails(setDoc(doc(as('ana'), 'users/ana/settings/otro'), settings))
  })
})

describe('cierres', () => {
  const closing = {
    opening: 100_000,
    cash: 0,
    bank: 90_000,
    people: -5_000,
    card: 0,
    ahead: -1,
    imported: false,
  }
  const saved = (month = '2026-12', uid = 'ana') => doc(as(uid), `users/ana/closings/${month}`)

  it('se guardan, se corrigen y se borran', async () => {
    await assertSucceeds(setDoc(saved(), closing))
    await assertSucceeds(updateDoc(saved(), { people: 5_000 }))
    await assertSucceeds(deleteDoc(saved()))
  })

  it.each([
    { cash: 0.5 },
    { bank: '90000' },
    { opening: 10_000_000_000_001 },
    { ahead: -10_000_000_000_001 },
    { imported: 'no' },
    { extra: true },
  ])('rechaza %j', (change) => assertFails(setDoc(saved(), { ...closing, ...change })))

  it('rechaza un mes que no existe o un cierre incompleto', async () => {
    await assertFails(setDoc(saved('2026-13'), closing))
    const { card: _, ...incomplete } = closing
    await assertFails(setDoc(saved(), incomplete))
  })

  it('otra persona no los ve ni los cambia', async () => {
    await assertFails(getDoc(saved('2026-12', 'beto')))
    await assertFails(setDoc(saved('2026-12', 'beto'), closing))
  })
})

describe('el último control', () => {
  const check = { date: '2026-12-24', cash: 0, bank: 90_000, difference: -500 }
  const saved = (uid = 'ana', id = 'last') => doc(as(uid), `users/ana/control/${id}`)

  it('se guarda y se reemplaza', async () => {
    await assertSucceeds(setDoc(saved(), check))
    await assertSucceeds(setDoc(saved(), { ...check, difference: null }))
    await assertSucceeds(getDoc(saved()))
  })

  it.each([{ cash: 0.5 }, { bank: null }, { date: 'hoy' }, { difference: '0' }, { extra: 1 }])(
    'rechaza %j',
    (change) => assertFails(setDoc(saved(), { ...check, ...change })),
  )

  it('es uno solo, y nadie más lo ve ni lo cambia', async () => {
    await assertFails(setDoc(saved('ana', 'otro'), check))
    await assertFails(getDoc(saved('beto')))
    await assertFails(setDoc(saved('beto'), check))
  })
})

describe('la última vez que coincidió', () => {
  const matched = {
    at: 1_798_000_000_000,
    cash: 0,
    bank: 90_000,
    cashNoted: -500,
    since: '2026-11',
  }
  const saved = (uid = 'ana') => doc(as(uid), 'users/ana/control/matched')

  it('se guarda, se reemplaza y se borra', async () => {
    await assertSucceeds(setDoc(saved(), matched))
    await assertSucceeds(setDoc(saved(), { ...matched, cash: 1 }))
    await assertSucceeds(getDoc(saved()))
    await assertSucceeds(deleteDoc(saved()))
  })

  it.each([{ at: 'hoy' }, { cash: 0.5 }, { cashNoted: null }, { since: '2026-13' }, { extra: 1 }])(
    'rechaza %j',
    (change) => assertFails(setDoc(saved(), { ...matched, ...change })),
  )

  it('nadie más la ve ni la cambia', async () => {
    await assertFails(getDoc(saved('beto')))
    await assertFails(setDoc(saved('beto'), matched))
  })
})

describe('personas y deudas', () => {
  const debt = { personId: 'beto', cents: -5_000, date: '2026-12-24', note: 'Pizza' }
  const saved = (name: 'people' | 'debts', uid = 'ana') => doc(as(uid), `users/ana/${name}/uno`)

  it('se guardan, se corrigen y se borran', async () => {
    await assertSucceeds(setDoc(saved('people'), { name: 'Beto' }))
    await assertSucceeds(setDoc(saved('people'), { name: 'Beto P.' }))
    await assertSucceeds(setDoc(saved('people'), { name: 'Beto', phone: '5491155551234' }))
    await assertSucceeds(setDoc(saved('people'), { name: 'Beto', partnerId: 'ana' }))
    await assertSucceeds(deleteDoc(saved('people')))
    await assertSucceeds(setDoc(saved('debts'), debt))
    await assertSucceeds(
      setDoc(saved('debts'), { ...debt, movementId: 'pizza', closedOn: '2026-12-30' }),
    )
    await assertSucceeds(setDoc(saved('debts'), { ...debt, method: 'cash' }))
    await assertSucceeds(deleteDoc(saved('debts')))
  })

  it.each([
    { cents: 0 },
    { cents: 1.5 },
    { cents: 10_000_000_000_001 },
    { personId: '' },
    { date: '2026-13-01' },
    { note: 'a'.repeat(201) },
    { closedOn: 'ayer' },
    { movementId: '' },
    { method: 'credit' },
    { extra: true },
  ])('rechaza una deuda con %j', (change) =>
    assertFails(setDoc(saved('debts'), { ...debt, ...change })),
  )

  it.each([
    { name: '' },
    { name: 'a'.repeat(41) },
    { name: 'Beto', extra: 1 },
    {},
    { name: 'Beto', phone: 5491155551234 },
    { name: 'Beto', phone: '+54 9 11 5555-1234' },
    { name: 'Beto', phone: '1'.repeat(16) },
    { name: 'Beto', partnerId: '' },
    { name: 'Beto', partnerId: 7 },
    // Con uno mismo.
    { name: 'Beto', partnerId: 'uno' },
  ])('rechaza a la persona %j', (person) => assertFails(setDoc(saved('people'), person)))

  it('nadie más las ve ni las cambia', async () => {
    await assertFails(getDoc(saved('people', 'beto')))
    await assertFails(getDoc(saved('debts', 'beto')))
    await assertFails(setDoc(saved('debts', 'beto'), debt))
  })
})

describe('planes y dólares', () => {
  const plan = { name: 'Bicicleta', total: 50_000, currency: 'USD', categoryId: 'deudas' }
  const entry = { date: '2026-12-24', usd: -20_000, note: '' }
  const saved = (name: 'plans' | 'dollars', uid = 'ana') => doc(as(uid), `users/ana/${name}/uno`)

  it('se guardan, se corrigen y se borran', async () => {
    await assertSucceeds(setDoc(saved('plans'), plan))
    await assertSucceeds(setDoc(saved('plans'), { ...plan, currency: 'ARS' }))
    await assertSucceeds(deleteDoc(saved('plans')))
    await assertSucceeds(setDoc(saved('dollars'), entry))
    await assertSucceeds(setDoc(saved('dollars'), { ...entry, planId: 'bici' }))
    await assertSucceeds(deleteDoc(saved('dollars')))
  })

  it.each([
    { name: '' },
    { name: 'a'.repeat(41) },
    { total: 0 },
    { total: 1.5 },
    { currency: 'EUR' },
    { categoryId: '' },
    { extra: true },
  ])('rechaza un plan con %j', (change) =>
    assertFails(setDoc(saved('plans'), { ...plan, ...change })),
  )

  it.each([
    { usd: 0 },
    { usd: 0.5 },
    { usd: 10_000_000_000_001 },
    { date: 'ayer' },
    { note: 'a'.repeat(201) },
    { planId: '' },
    { extra: true },
  ])('rechaza un cambio de dólares con %j', (change) =>
    assertFails(setDoc(saved('dollars'), { ...entry, ...change })),
  )

  it('nadie más los ve ni los cambia', async () => {
    await assertFails(getDoc(saved('plans', 'beto')))
    await assertFails(getDoc(saved('dollars', 'beto')))
    await assertFails(setDoc(saved('dollars', 'beto'), entry))
  })
})

describe('etiquetas', () => {
  const tag = { name: 'Viaje a la costa', archived: false }
  const saved = (uid = 'ana') => doc(as(uid), 'users/ana/tags/viaje')

  it('se crean, se renombran, se archivan y se borran', async () => {
    await assertSucceeds(setDoc(saved(), tag))
    await assertSucceeds(updateDoc(saved(), { name: 'Costa', archived: true }))
    await assertSucceeds(deleteDoc(saved()))
  })

  it.each([
    { name: '' },
    { name: 'a'.repeat(31) },
    { name: 'Sol, playa' },
    { archived: 'no' },
    { extra: true },
  ])('rechaza una con %j', (change) => assertFails(setDoc(saved(), { ...tag, ...change })))

  it('nadie más las ve ni las cambia', async () => {
    await assertFails(getDoc(saved('beto')))
    await assertFails(setDoc(saved('beto'), tag))
  })
})

describe('invitaciones', () => {
  const invited = { invitedAt: serverTimestamp() }
  const invite = (uid: string, email = 'carla@example.com') => doc(as(uid), `invites/${email}`)

  beforeEach(() =>
    env.withSecurityRulesDisabled((context) =>
      setDoc(doc(context.firestore(), 'invites/admin@example.com'), { role: 'admin' }),
    ),
  )

  it('cada persona consulta solo la suya, exista o no', async () => {
    await assertSucceeds(getDoc(invite('ana', 'ana@example.com')))
    await assertSucceeds(getDoc(invite('carla')))
    await assertFails(getDoc(invite('ana', 'beto@example.com')))
    await assertFails(getDocs(collection(as('ana'), 'invites')))
    await assertFails(getDocs(collection(as('carla'), 'invites')))
  })

  it('nadie puede invitarse, invitar a otro ni darse el rol de administrador', async () => {
    await assertFails(setDoc(invite('carla'), invited))
    await assertFails(setDoc(invite('ana'), invited))
    await assertFails(setDoc(invite('ana', 'ana@example.com'), { role: 'admin' }))
    await assertFails(updateDoc(invite('ana', 'ana@example.com'), { role: 'admin' }))
    await assertFails(deleteDoc(invite('ana', 'beto@example.com')))
  })

  it('cada persona puede quitarse su propio acceso, y ahí deja de entrar', async () => {
    await assertFails(
      deleteDoc(doc(as('ana', { email_verified: false }), 'invites/ana@example.com')),
    )
    await assertSucceeds(deleteDoc(invite('ana', 'ana@example.com')))
    await assertFails(getDoc(doc(as('ana'), 'users/ana/movements/1')))
    await assertFails(setDoc(invite('ana', 'ana@example.com'), invited))
  })

  it('quien administra ve la lista, invita y quita el acceso', async () => {
    await assertSucceeds(getDocs(collection(as('admin'), 'invites')))
    await assertSucceeds(setDoc(invite('admin'), invited))
    await assertSucceeds(getDoc(doc(as('carla'), 'users/carla/movements/1')))
    await assertSucceeds(deleteDoc(invite('admin')))
    await assertFails(getDoc(doc(as('carla'), 'users/carla/movements/1')))
  })

  it('ni quien administra da el rol, lo quita, ni ve datos ajenos', async () => {
    await assertFails(setDoc(invite('admin'), { ...invited, role: 'admin' }))
    await assertFails(updateDoc(invite('admin', 'ana@example.com'), { role: 'admin' }))
    await assertFails(deleteDoc(invite('admin', 'admin@example.com')))
    await assertFails(getDoc(doc(as('admin'), 'users/ana/movements/1')))
    await assertFails(getDocs(collection(as('admin'), 'users/ana/movements')))
  })

  it.each(['Carla@example.com', 'carla', 'carla@example', 'car la@example.com', 'a@b@example.com'])(
    'no se invita a "%s", porque nunca coincidiría con una cuenta',
    (email) => assertFails(setDoc(invite('admin', email), invited)),
  )

  it('la fecha de la invitación es la del servidor', async () => {
    await assertFails(setDoc(invite('admin'), {}))
    await assertFails(setDoc(invite('admin'), { invitedAt: Timestamp.fromMillis(0) }))
  })
})

it('todo lo demás está negado', async () => {
  await assertFails(getDoc(doc(as('ana'), 'otra/cosa')))
  await assertFails(setDoc(doc(as('ana'), 'otra/cosa'), {}))
  await assertFails(setDoc(doc(as('ana'), 'users/ana'), {}))
  await assertFails(setDoc(doc(as('ana'), 'users/ana/otra/cosa'), {}))
})
