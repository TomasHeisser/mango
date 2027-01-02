// Lo que la app acepta de un respaldo es lo mismo que aceptan las reglas: si no, restaurar podría
// quedar por la mitad.
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc, Timestamp } from 'firebase/firestore'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Backup } from '../src/backup/backup.ts'
import { invalidFields } from '../src/backup/limits.ts'

let env: RulesTestEnvironment

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-mango-limites',
    firestore: {
      host: '127.0.0.1',
      port: Number(process.env.EMULATOR_PORT),
      rules: readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8'),
    },
  })
  await env.withSecurityRulesDisabled((context) =>
    setDoc(doc(context.firestore(), 'invites/ana@example.com'), {}),
  )
})
afterAll(() => env.cleanup())

const MAX = 10_000_000_000_000
const long = (length: number) => 'a'.repeat(length)
const names = (max: number) => ['', 'a', long(max), long(max + 1), 5].map((name) => ({ name }))
const refs = (field: string) => ['', long(64), long(65), 5].map((id) => ({ [field]: id }))
const amounts = (field: string) =>
  [-1, 0, 1, 1.5, MAX, MAX + 1, '1', null].map((cents) => ({ [field]: cents }))
const balances = (field: string) =>
  [-MAX - 1, -MAX, 0, 0.5, MAX, MAX + 1].map((cents) => ({ [field]: cents }))
const days = (field: string) =>
  ['', '2026-12-24', '2026-13-01', '24/12/2026', '1999-12-24'].map((day) => ({ [field]: day }))
const flags = (field: string) => [true, 'no'].map((value) => ({ [field]: value }))
const orders = [-1, 0, 1.5].map((order) => ({ order }))
const notes = [{ note: '' }, { note: long(200) }, { note: long(201) }]

/** De cada lista, un dato válido y los cambios que se prueban sobre él. */
const cases: { [Name in keyof Backup]: [object, object[]] } = {
  movements: [
    {
      kind: 'expense',
      status: 'confirmed',
      cents: 100,
      date: '2026-12-24',
      categoryId: 'super',
      note: '',
      method: 'bank',
      createdAt: 1_800_000_000_000,
    },
    [
      ...amounts('cents'),
      ...amounts('others'),
      ...amounts('usd'),
      ...days('date'),
      ...days('purchasedOn'),
      ...notes,
      ...['categoryId', 'recurringId', 'purchaseId', 'planId'].flatMap(refs),
      ...['', long(200), long(201)].map((origin) => ({ origin })),
      ...['credit', 'other', 'otro'].map((method) => ({ method })),
      ...['pending', 'skipped', 'otro'].map((status) => ({ status })),
      { kind: 'otro' },
      { cents: 0, others: 5 },
      { installment: 1, installments: 60 },
      { installment: 1, installments: 61 },
      { installment: 0, installments: 6 },
      { installment: 7, installments: 6 },
      { installment: 2 },
      { tagIds: [] },
      { tagIds: ['a', 'b'] },
      { tagIds: ['a', 'a'] },
      { tagIds: [''] },
      { tagIds: ['a,b'] },
      { tagIds: Array.from({ length: 11 }, (_, index) => `${index}`) },
      { tagIds: [long(660)] },
      { tagIds: [long(661)] },
      { extra: true },
    ],
  ],
  categories: [
    { name: 'Súper', kind: 'expense', group: 'comida', order: 1, archived: false },
    [...names(40), ...orders, ...flags('archived'), { kind: 'otro' }, { group: 'otro' }],
  ],
  recurring: [
    {
      name: 'Internet',
      kind: 'expense',
      categoryId: 'internet',
      cents: 100,
      method: 'bank',
      every: 1,
      start: '2026-12',
      end: null,
      day: null,
      order: 0,
      paused: false,
    },
    [
      ...names(40),
      ...orders,
      ...amounts('cents'),
      ...refs('categoryId'),
      ...flags('paused'),
      ...['cash', 'credit', 'other'].map((method) => ({ method })),
      ...[0, 1, 31, 32, 1.5].map((day) => ({ day })),
      ...[4, 12].map((every) => ({ every })),
      ...['2026-13', '', '2026-12-01'].map((start) => ({ start })),
      ...['2026-11', '2026-12', '2027-01', ''].map((end) => ({ end })),
      ...['', 'a=3', 'a=$1,b=1', 'a=0', 'a=4', 'a', 'a=1,', 'a=$0', `${'a'.repeat(65)}=1`].map(
        (split) => ({ split }),
      ),
      ...[300, 301].map((count) => ({ split: Array(count).fill('a=1').join().slice(0, 1199) })),
    ],
  ],
  closings: [
    { opening: 0, cash: 0, bank: 0, people: 0, card: 0, ahead: 0, imported: false },
    [
      ...['opening', 'cash', 'bank', 'people', 'card', 'ahead'].flatMap(balances),
      ...flags('imported'),
    ],
  ],
  people: [
    { name: 'Ana' },
    [
      ...names(40),
      ...refs('partnerId'),
      ...['1234567', '12345678', long(9), '1'.repeat(16)].map((phone) => ({ phone })),
      { partnerId: 'uno' },
    ],
  ],
  debts: [
    { personId: 'ana', cents: 100, date: '2026-12-24', note: '' },
    [
      ...balances('cents'),
      ...days('date'),
      ...days('closedOn'),
      ...notes,
      ...refs('personId'),
      ...['', long(100), long(101)].map((movementId) => ({ movementId })),
      ...['cash', 'credit'].map((method) => ({ method })),
    ],
  ],
  plans: [
    { name: 'Moto', total: 100, currency: 'ARS', categoryId: 'moto' },
    [
      ...names(40),
      ...amounts('total'),
      ...refs('categoryId'),
      ...['USD', 'EUR'].map((currency) => ({ currency })),
    ],
  ],
  dollars: [
    { date: '2026-12-24', usd: 100, note: '' },
    [...balances('usd'), ...days('date'), ...notes, ...refs('planId')],
  ],
  tags: [{ name: 'Viaje', archived: false }, [...names(30), { name: 'a,b' }, ...flags('archived')]],
}

describe.each(Object.entries(cases))('%s', (name, [valid, changes]) => {
  it('la app y el servidor aceptan lo mismo', async () => {
    const claims = { email: 'ana@example.com', email_verified: true }
    const db = env.authenticatedContext('ana', claims).firestore()
    const id = name === 'closings' ? '2026-12' : 'uno'
    const answers = await Promise.all(
      [{}, ...changes].map(async (change, index) => {
        const item = { ...valid, ...change }
        const { createdAt, ...data } = item as { createdAt?: number }
        const saved = createdAt ? { ...data, createdAt: Timestamp.fromMillis(createdAt) } : data
        // Cada uno en el suyo, salvo los que dependen de su id.
        const own = name === 'closings' || 'partnerId' in change ? id : `uno-${index}`
        const server = await setDoc(doc(db, `users/ana/${name}/${own}`), saved).then(
          () => true,
          () => false,
        )
        const app = invalidFields(name as keyof Backup, { ...item, id: own } as never).length === 0
        return { change: JSON.stringify(change).slice(0, 80), server, app }
      }),
    )
    expect(answers[0]).toMatchObject({ server: true, app: true })
    expect(answers.filter(({ server, app }) => server !== app)).toEqual([])
  })
})
