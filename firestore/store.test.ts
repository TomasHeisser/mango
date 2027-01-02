/// <reference types="vite/client" />
// Prueba el guardado de la app contra el emulador y con las reglas reales.
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import {
  collection,
  disableNetwork,
  doc,
  enableNetwork,
  type Firestore,
  getDoc,
  getDocs,
  setDoc,
  waitForPendingWrites,
} from 'firebase/firestore'
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { saveSalary } from '../src/analysis/store.ts'
import { type Category, starterCategories } from '../src/categories/category.ts'
import {
  addCategory,
  deleteCategory,
  findUsedCategories,
  restoreCategory,
  updateCategory,
  usesOfCategory,
  watchCategories,
} from '../src/categories/store.ts'
import type { Check, Closing, Matched, SavedClosing } from '../src/control/closing.ts'
import {
  deleteClosing,
  saveClosing,
  watchCheck,
  watchClosings,
  watchMatched,
} from '../src/control/store.ts'
import { newId, saving } from '../src/data/change.ts'
import { applyChanges } from '../src/data/changes.ts'
import {
  correctCategories,
  deleteEverything,
  importClosings,
  readBackupData,
  readMovementCategories,
  replaceMovements,
  restoreBackup,
} from '../src/data/store.ts'
import type { Movement } from '../src/movements/movement.ts'
import {
  addMovement,
  addMovements,
  countUses,
  findPending,
  readHistory,
  type SavedMovement,
  updateMovement,
  updateMovements,
  watchAll,
  watchDollarMovements,
  watchMonth,
  watchPayments,
  watchSince,
  watchTagged,
  watchUnpaidCredit,
} from '../src/movements/store.ts'
import type { SavedDebt, SavedPerson } from '../src/people/debts.ts'
import { watchDebts, watchPeople } from '../src/people/store.ts'
import type { Plan } from '../src/plans/plans.ts'
import type { Recurring, SavedRecurring } from '../src/recurring/recurring.ts'
import {
  addRecurring,
  deleteRecurring,
  restoreRecurring,
  swapRecurring,
  updateRecurring,
  watchRecurring,
} from '../src/recurring/store.ts'
import { isSynced } from '../src/shared/sync.ts'
import { isNewHere } from '../src/start/store.ts'

const connection = vi.hoisted(() => ({
  db: null as unknown as Firestore,
  STARTED_KEY: 'empezado',
}))
vi.mock('../src/firebase.ts', () => connection)

let env: RulesTestEnvironment
let movements: SavedMovement[] = []
let stop = () => {}
const fail = vi.fn()

const movement: Movement = {
  kind: 'expense',
  status: 'confirmed',
  cents: 1_250_000,
  date: '2026-12-24',
  categoryId: 'super',
  note: 'Pan',
  method: 'bank',
}

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-mango-store',
    firestore: {
      host: '127.0.0.1',
      port: Number(process.env.EMULATOR_PORT),
      rules: readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8'),
    },
  })
})

beforeEach(async () => {
  stop()
  fail.mockClear()
  await env.clearFirestore()
  await env.withSecurityRulesDisabled((context) =>
    setDoc(doc(context.firestore(), 'invites/ana@example.com'), {}),
  )
  const claims = { email: 'ana@example.com', email_verified: true }
  connection.db = env.authenticatedContext('ana', claims).firestore() as unknown as Firestore
  stop = watchMonth('ana', '2026-12', (next) => (movements = next), fail)
})

// Los cambios se ven antes de llegar al servidor. Si uno sigue en camino, traba el borrado de la base.
afterEach(() => waitForPendingWrites(connection.db))

afterAll(() => {
  stop()
  return env.cleanup()
})

const notes = () => movements.map(({ note }) => note)

it('guarda, corrige, borra y recupera un movimiento', async () => {
  await addMovement('ana', movement)
  await vi.waitFor(() => expect(movements).toMatchObject([{ ...movement, unsynced: false }]))
  const saved = movements[0] as SavedMovement

  await updateMovement('ana', saved.id, { cents: 500 })
  await vi.waitFor(() => expect(movements[0]?.cents).toBe(500))

  await applyChanges('ana', [{ in: 'movements', id: saved.id, data: null }])
  await vi.waitFor(() => expect(movements).toEqual([]))

  await applyChanges('ana', [saving('movements', saved)])
  await vi.waitFor(() => expect(movements).toEqual([saved]))
})

it('agrega varios juntos y nunca pisa uno que ya estaba', async () => {
  const pending: Movement = { ...movement, status: 'pending', recurringId: 'luz' }
  await addMovements('ana', new Map([['2026-12-luz', pending]]))
  await updateMovement('ana', '2026-12-luz', { status: 'confirmed', cents: 700 })

  // Otro dispositivo, que todavía no lo sabía, abre el mismo mes.
  const again = addMovements(
    'ana',
    new Map([
      ['2026-12-luz', pending],
      ['2026-12-gas', pending],
    ]),
  )
  await expect(again).rejects.toThrow()
  await vi.waitFor(() => expect(movements).toMatchObject([{ status: 'confirmed', cents: 700 }]))
})

it('encuentra los pendientes de un fijo en cualquier mes', async () => {
  const pending: Movement = { ...movement, status: 'pending', recurringId: 'luz' }
  await addMovements(
    'ana',
    new Map([
      ['2026-12-luz', pending],
      ['2027-01-luz', { ...pending, date: '2027-01-10' }],
      ['2026-11-luz', { ...pending, date: '2026-11-10', status: 'confirmed' }],
      ['2026-12-gas', { ...pending, recurringId: 'gas' }],
    ]),
  )
  const found = await findPending('ana', 'luz')
  expect(found.map(({ id }) => id)).toEqual(['2026-12-luz', '2027-01-luz'])
})

it('da todo el historial, del más nuevo al más viejo', async () => {
  let all: SavedMovement[] = []
  await addMovement('ana', { ...movement, date: '2023-10-05' })
  await addMovement('ana', movement)
  const unwatch = watchAll('ana', (next) => (all = next), fail)
  await vi.waitFor(() => expect(all.map(({ date }) => date)).toEqual(['2026-12-24', '2023-10-05']))
  unwatch()
})

it('muestra solo el mes pedido, del más nuevo al más viejo', async () => {
  for (const [date, note] of [
    ['2026-11-30', 'antes'],
    ['2026-12-01', 'primero'],
    ['2026-12-31', 'último'],
    ['2027-01-01', 'después'],
  ] as const) {
    await addMovement('ana', { ...movement, date, note })
  }
  await vi.waitFor(() => expect(notes()).toEqual(['último', 'primero']))
})

it('cuenta los usos de cada categoría desde un día, también sin conexión', async () => {
  for (const [date, categoryId] of [
    ['2026-12-01', 'super'],
    ['2026-12-02', 'kiosco'],
    ['2026-12-03', 'kiosco'],
  ] as const) {
    await addMovement('ana', { ...movement, date, categoryId })
  }
  await vi.waitFor(() => expect(movements).toHaveLength(3))
  await disableNetwork(connection.db)
  expect(await countUses('ana', '2026-12-02')).toEqual(new Map([['kiosco', 2]]))
  const history = await readHistory('ana', '2026-12-02')
  expect(history.map(({ categoryId }) => categoryId)).toEqual(['kiosco', 'kiosco'])
})

it('sin conexión se ve al instante y se sincroniza al volver', async () => {
  expect(await isSynced()).toBe(true)
  await disableNetwork(connection.db)
  expect(await isSynced()).toBe(true)
  const sent = addMovement('ana', movement)
  await vi.waitFor(() => expect(movements).toMatchObject([{ note: 'Pan', unsynced: true }]))
  expect(await isSynced()).toBe(false)

  await enableNetwork(connection.db)
  await sent
  await vi.waitFor(() => expect(movements).toMatchObject([{ note: 'Pan', unsynced: false }]))
  expect(await isSynced()).toBe(true)
})

it('avisa si el servidor rechaza un cambio, y lo quita de la pantalla', async () => {
  await expect(addMovement('ana', { ...movement, cents: 0 })).rejects.toThrow()
  await vi.waitFor(() => expect(movements).toEqual([]))
})

it('crea las categorías iniciales una sola vez y respeta los cambios', async () => {
  let categories: Category[] = []
  const watch = () => watchCategories('ana', (next) => (categories = next), fail)

  let stopCategories = watch()
  await vi.waitFor(() => expect(categories).toHaveLength(starterCategories.length))
  stopCategories()

  await setDoc(doc(connection.db, 'users/ana/categories/super'), {
    name: 'Mercado',
    kind: 'expense',
    group: 'comida',
    order: 0,
    archived: false,
  })
  categories = []
  stopCategories = watch()
  await vi.waitFor(() => expect(categories).toHaveLength(starterCategories.length))
  expect(categories.find(({ id }) => id === 'super')?.name).toBe('Mercado')
  stopCategories()
  expect(fail).not.toHaveBeenCalled()
})

it('completa las categorías anteriores a los grupos sin perder ninguna', async () => {
  const old = { kind: 'expense', order: 0, archived: false }
  await env.withSecurityRulesDisabled(async (context) => {
    const saved = (id: string) => doc(context.firestore(), 'users/ana/categories', id)
    await setDoc(saved('super'), { ...old, name: 'Supermercado' })
    await setDoc(saved('servicios'), { ...old, name: 'Servicios' })
  })
  let categories: Category[] = []
  const stopCategories = watchCategories('ana', (next) => (categories = next), fail)
  await vi.waitFor(() => expect(categories).toHaveLength(starterCategories.length + 1))
  const find = (id: string) => categories.find((category) => category.id === id)
  expect(find('super')).toMatchObject({ group: 'comida', archived: false })
  expect(find('servicios')).toMatchObject({ name: 'Servicios', group: 'otros', archived: true })
  expect(fail).not.toHaveBeenCalled()
  stopCategories()
})

it('si el servidor rechaza las categorías iniciales, avisa una vez y no insiste', async () => {
  starterCategories.push({ ...(starterCategories[0] as Category), id: 'rota', name: '' })
  const stopCategories = watchCategories('ana', () => {}, fail)
  await vi.waitFor(() => expect(fail).toHaveBeenCalled())
  await new Promise((resolve) => setTimeout(resolve, 500))
  expect(fail).toHaveBeenCalledOnce()
  stopCategories()
  starterCategories.pop()
})

it('guarda los fijos, los ordena, los pausa y los recupera', async () => {
  let saved: SavedRecurring[] = []
  const stopRecurring = watchRecurring('ana', (next) => (saved = next), fail)
  const names = () => saved.map(({ name }) => name)
  const recurring: Recurring = {
    name: 'Internet',
    kind: 'expense',
    categoryId: 'internet',
    cents: 100_000,
    method: 'bank',
    every: 1,
    start: '2026-12',
    end: null,
    day: 15,
    order: 0,
    paused: false,
  }
  await addRecurring('ana', recurring)
  await addRecurring('ana', { ...recurring, name: 'Luz', order: 1 })
  await vi.waitFor(() => expect(names()).toEqual(['Internet', 'Luz']))

  const [internet, light] = saved as [SavedRecurring, SavedRecurring]
  await swapRecurring('ana', light, internet)
  await vi.waitFor(() => expect(names()).toEqual(['Luz', 'Internet']))

  await updateRecurring('ana', light.id, { paused: true })
  await vi.waitFor(() => expect(saved[0]?.paused).toBe(true))

  await deleteRecurring('ana', internet.id)
  await vi.waitFor(() => expect(names()).toEqual(['Luz']))
  await restoreRecurring('ana', internet)
  await vi.waitFor(() => expect(saved).toContainEqual(internet))
  expect(fail).not.toHaveBeenCalled()
  stopRecurring()
})

it('sigue los cierres del más viejo al más nuevo, y hay uno solo por mes', async () => {
  const closing: Closing = {
    opening: 0,
    cash: 1,
    bank: 2,
    people: -3,
    card: 0,
    ahead: 0,
    imported: false,
  }
  let closings: SavedClosing[] = []
  const stopClosings = watchClosings('ana', (next) => (closings = next), fail)
  await saveClosing('ana', '2027-01', closing)
  await saveClosing('ana', '2026-12', closing)
  await saveClosing('ana', '2026-12', { ...closing, cash: 9 })
  await vi.waitFor(() =>
    expect(closings.map(({ id, cash }) => [id, cash])).toEqual([
      ['2026-12', 9],
      ['2027-01', 1],
    ]),
  )
  await deleteClosing('ana', '2027-01')
  await vi.waitFor(() => expect(closings).toEqual([{ ...closing, cash: 9, id: '2026-12' }]))
  stopClosings()
})

it('los cambios juntos se guardan todos o ninguno', async () => {
  let people: SavedPerson[] = []
  let debts: SavedDebt[] = []
  const stopPeople = watchPeople('ana', (next) => (people = next), fail)
  const stopDebts = watchDebts('ana', (next) => (debts = next), fail)
  const debt = { personId: 'beto', cents: 500, date: '2026-12-24', note: 'Pizza' }

  await applyChanges('ana', [
    { in: 'people', id: 'beto', data: { name: 'Beto' } },
    { in: 'movements', id: 'pizza', data: movement },
    { in: 'debts', id: newId(2), data: { ...debt, note: 'Segunda' } },
    { in: 'debts', id: newId(1), data: { ...debt, movementId: 'pizza' } },
  ])
  await vi.waitFor(() => {
    expect(people).toEqual([{ id: 'beto', name: 'Beto' }])
    expect(debts.map(({ note }) => note)).toEqual(['Pizza', 'Segunda'])
    expect(movements).toMatchObject([{ id: 'pizza', unsynced: false }])
  })

  // Al recuperar uno borrado conserva cuándo se cargó.
  const { id, unsynced: _, ...pizza } = movements[0] as SavedMovement
  await applyChanges('ana', [{ in: 'movements', id, data: null }])
  await applyChanges('ana', [{ in: 'movements', id, data: { ...pizza, createdAt: 5 } }])
  await vi.waitFor(() => expect(movements).toMatchObject([{ id: 'pizza', createdAt: 5 }]))

  // Uno parcial no toca lo demás, y un campo sin valor se borra.
  await applyChanges('ana', [{ in: 'movements', id, fields: { cents: 7, tagIds: ['viaje'] } }])
  await vi.waitFor(() => expect(movements).toMatchObject([{ cents: 7, tagIds: ['viaje'] }]))
  const { cents } = pizza
  await applyChanges('ana', [{ in: 'movements', id, fields: { cents, tagIds: undefined } }])
  await vi.waitFor(() =>
    expect(movements).toEqual([{ ...pizza, id, createdAt: 5, unsynced: false }]),
  )

  const invalid = applyChanges('ana', [
    { in: 'movements', id, data: null },
    { in: 'debts', id: 'cero', data: { ...debt, cents: 0 } },
  ])
  await expect(invalid).rejects.toThrow()
  await vi.waitFor(() => expect(movements).toHaveLength(1))
  stopPeople()
  stopDebts()
})

it('sigue el último control y los movimientos desde un día', async () => {
  const checks: (Check | null)[] = []
  let recent: SavedMovement[] = []
  const stopCheck = watchCheck('ana', (next) => checks.push(next), fail)
  const stopSince = watchSince('ana', '2026-12-01', (next) => (recent = next), fail)
  await vi.waitFor(() => expect(checks).toEqual([null]))

  const check: Check = { date: '2026-12-24', cash: 1, bank: 2, difference: null }
  await applyChanges('ana', [
    { in: 'control', id: 'last', data: check },
    { in: 'movements', id: 'viejo', data: { ...movement, date: '2026-11-30' } },
    { in: 'movements', id: 'nuevo', data: { ...movement, date: '2027-03-01' } },
  ])
  await vi.waitFor(() => {
    expect(checks.at(-1)).toEqual(check)
    expect(recent.map(({ id }) => id)).toEqual(['nuevo'])
  })
  stopCheck()
  stopSince()
})

it('sigue la última vez que coincidió, y restaurar un respaldo la olvida', async () => {
  const seen: (Matched | null)[] = []
  const stop = watchMatched('ana', (next) => seen.push(next))
  await vi.waitFor(() => expect(seen).toEqual([null]))
  const matched: Matched = { at: 1, cash: 2, bank: 3, cashNoted: -4, since: '2026-11' }
  await applyChanges('ana', [{ in: 'control', id: 'matched', data: matched }])
  await vi.waitFor(() => expect(seen.at(-1)).toEqual(matched))
  await restoreBackup('ana', await readBackupData('ana'))
  await vi.waitFor(() => expect(seen.at(-1)).toBeNull())
  stop()
})

it('importar los cierres reemplaza los de la planilla y respeta los propios', async () => {
  const closing = { opening: 0, cash: 1, bank: 2, people: 3, card: 0, ahead: 0, imported: true }
  await saveClosing('ana', '2026-10', closing)
  await saveClosing('ana', '2026-11', { ...closing, cash: 50, imported: false })
  const next = ['2026-09', '2026-11'].map((id) => ({ ...closing, id, cash: 7 }))
  await importClosings('ana', next)
  const { closings } = await readBackupData('ana')
  expect(closings.map(({ id, cash, imported }) => [id, cash, imported])).toEqual([
    ['2026-09', 7, true],
    ['2026-11', 50, false],
  ])
})

it('agrega, cambia, borra y recupera una categoría', async () => {
  let categories: Category[] = []
  const pets = {
    name: 'Mascotas',
    kind: 'expense',
    group: 'casa',
    order: 90,
    archived: false,
  } as const
  await addCategory('ana', pets)
  // Si se borrara la única, se volverían a crear las iniciales.
  await addCategory('ana', { ...pets, name: 'Otra', group: 'ocio' })
  const unwatch = watchCategories('ana', (next) => (categories = next), fail)
  await vi.waitFor(() => expect(categories).toHaveLength(2))
  const find = () => categories.find(({ group }) => group !== 'ocio')
  const saved = find() as Category

  await updateCategory('ana', saved.id, { name: 'Perro', group: 'otros' })
  await vi.waitFor(() => expect(find()).toMatchObject({ name: 'Perro', group: 'otros' }))
  await deleteCategory('ana', saved.id)
  await vi.waitFor(() => expect(categories).toHaveLength(1))
  await restoreCategory('ana', saved)
  await vi.waitFor(() => expect(find()).toEqual(saved))
  unwatch()
})

it('sabe qué categorías se usan, y sin conexión no lo confirma', async () => {
  await addMovement('ana', movement)
  const plan = { name: 'Moto', total: 100, currency: 'ARS' as const, categoryId: 'deudas' }
  await applyChanges('ana', [{ in: 'plans', id: 'moto', data: plan }])
  await saveSalary('ana', { categoryIds: ['sueldo'], since: null, excluded: [] })
  expect(await usesOfCategory('ana', 'super')).toEqual(['movimientos'])
  expect(await usesOfCategory('ana', 'deudas')).toEqual(['planes'])
  expect(await usesOfCategory('ana', 'sueldo')).toEqual(['el sueldo de Análisis'])
  expect(await usesOfCategory('ana', 'kiosco')).toEqual([])
  expect(await findUsedCategories('ana')).toEqual(new Set(['super', 'deudas', 'sueldo']))

  await disableNetwork(connection.db)
  await expect(usesOfCategory('ana', 'kiosco')).rejects.toThrow()
  await enableNetwork(connection.db)
})

it('reemplaza una importación anterior sin tocar lo cargado en Mango', async () => {
  await addMovement('ana', { ...movement, note: 'propio' })
  const imported = (count: number, note: string) =>
    Array.from({ length: count }, (_, index) => ({
      ...movement,
      note,
      origin: 'DIC26, fila 2',
      id: `planilla-${index}`,
      createdAt: 1_800_000_000_123 + index,
    }))
  const isImported = (id: string) => id.startsWith('planilla-')

  // Más de los que entran en un solo envío.
  await replaceMovements('ana', imported(501, 'primera'), isImported)
  expect((await readMovementCategories('ana')).size).toBe(502)

  // Corregir la categoría no toca lo demás, ni lo que ya se pagó.
  await updateMovement('ana', 'planilla-0', { status: 'confirmed', cents: 999 })
  await correctCategories('ana', new Map(imported(501, '').map(({ id }) => [id, 'kiosco'])))
  await vi.waitFor(() =>
    expect(movements.find(({ id }) => id === 'planilla-0')).toMatchObject({
      categoryId: 'kiosco',
      status: 'confirmed',
      cents: 999,
      note: 'primera',
    }),
  )
  expect(new Set((await readMovementCategories('ana')).values())).toEqual(
    new Set(['super', 'kiosco']),
  )

  await replaceMovements('ana', imported(3, 'segunda'), isImported)
  await vi.waitFor(() =>
    expect(notes().toSorted()).toEqual(['propio', 'segunda', 'segunda', 'segunda']),
  )
  expect(movements.find(({ id }) => id === 'planilla-1')?.createdAt).toBe(1_800_000_000_124)
}, 20_000)

it('restaurar deja exactamente lo que había al respaldar', async () => {
  const rent: Recurring = {
    name: 'Alquiler',
    kind: 'expense',
    categoryId: 'alquiler',
    cents: 100,
    method: 'bank',
    every: 1,
    start: '2026-12',
    end: null,
    day: null,
    order: 0,
    paused: false,
  }
  const [category] = starterCategories as [Category]
  await addMovement('ana', { ...movement, note: 'queda', tagIds: ['viaje'] })
  await addMovement('ana', { ...movement, note: 'se borra después', recurringId: 'x' })
  await addRecurring('ana', rent)
  await restoreCategory('ana', category)
  const closing: Closing = {
    opening: 0,
    cash: 1,
    bank: 2,
    people: 3,
    card: 0,
    ahead: 0,
    imported: true,
  }
  await saveClosing('ana', '2026-11', closing)
  const debt = { personId: 'beto', cents: -500, date: '2026-12-24', note: 'Pizza' }
  const plan: Plan = { name: 'Bici', total: 50_000, currency: 'USD', categoryId: 'deudas' }
  const dollars = { date: '2026-12-01', usd: 20_000, note: '' }
  await applyChanges('ana', [
    { in: 'people', id: 'beto', data: { name: 'Beto' } },
    { in: 'debts', id: 'uno', data: debt },
    { in: 'plans', id: 'bici', data: plan },
    { in: 'dollars', id: 'antes', data: dollars },
    { in: 'tags', id: 'viaje', data: { name: 'Viaje', archived: false } },
  ])
  const before = await readBackupData('ana')
  expect(before.movements).toHaveLength(2)

  // Después del respaldo se cambia, se borra y se agrega algo de cada tipo.
  const [first, second] = before.movements
  await updateMovement('ana', first?.id ?? '', { cents: 1, note: 'cambiado' })
  await applyChanges('ana', [{ in: 'movements', id: second?.id ?? '', data: null }])
  await addMovement('ana', { ...movement, note: 'nuevo' })
  await updateRecurring('ana', before.recurring[0]?.id ?? '', { paused: true })
  await updateCategory('ana', category.id, { name: 'Otra' })
  await saveClosing('ana', '2026-11', { ...closing, cash: 5 })
  await saveClosing('ana', '2026-12', closing)
  await applyChanges('ana', [
    { in: 'people', id: 'beto', data: null },
    { in: 'debts', id: 'uno', data: { ...debt, cents: 1 } },
    { in: 'debts', id: 'dos', data: debt },
    { in: 'plans', id: 'bici', data: null },
    { in: 'dollars', id: 'antes', data: { ...dollars, usd: 1 } },
    { in: 'tags', id: 'viaje', data: { name: 'Costa', archived: true } },
  ])
  const { id: _, ...another } = category
  await addCategory('ana', { ...another, name: 'Nueva' })

  // El servidor rechazaría que una categoría cambie de tipo: se sabe antes de tocar nada.
  const changed = await readBackupData('ana')
  const flipped = before.categories.map((one) => ({ ...one, kind: 'income' as const }))
  const impossible = restoreBackup('ana', { ...before, categories: flipped })
  await expect(impossible).rejects.toThrow('No se cambió nada')
  expect(await readBackupData('ana')).toEqual(changed)

  await restoreBackup('ana', before)
  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id)
  const after = await readBackupData('ana')
  expect(after.movements.toSorted(byId)).toEqual(before.movements.toSorted(byId))
  expect(after.recurring).toEqual(before.recurring)
  expect(after.categories).toEqual(before.categories)
  expect(after.closings).toEqual([{ ...closing, id: '2026-11' }])
  expect(after.people).toEqual([{ id: 'beto', name: 'Beto' }])
  expect(after.debts).toEqual([{ ...debt, id: 'uno' }])
  expect(after.plans).toEqual([{ ...plan, id: 'bici' }])
  expect(after.dollars).toEqual([{ ...dollars, id: 'antes' }])
  expect(after.tags).toEqual(before.tags)
})

it('se corrige un movimiento completo sin cambiar cuándo se cargó', async () => {
  await addMovement('ana', movement)
  await vi.waitFor(() => expect(movements[0]?.unsynced).toBe(false))
  const saved = movements[0] as SavedMovement
  await applyChanges('ana', [saving('movements', { ...saved, note: 'Dividido' })])
  await vi.waitFor(() => expect(notes()).toEqual(['Dividido']))
})

it('sigue los pagos, los dólares y la tarjeta, y borra la cantidad de dólares si se la quita', async () => {
  const seen: Record<string, string[]> = {}
  const keep = (name: string) => (all: SavedMovement[]) => {
    seen[name] = all.map(({ note }) => note)
  }
  const stops = [
    watchPayments('ana', keep('payments'), fail),
    watchDollarMovements('ana', keep('dollars'), fail),
    watchUnpaidCredit('ana', keep('unpaid'), fail),
  ]
  await addMovement('ana', movement)
  await addMovement('ana', { ...movement, note: 'Cuota', method: 'credit', status: 'pending' })
  await addMovement('ana', { ...movement, note: 'Pago', planId: 'bici', usd: 5_000 })
  await vi.waitFor(() =>
    expect(seen).toEqual({ payments: ['Pago'], dollars: ['Pago'], unpaid: ['Cuota'] }),
  )
  const paid = movements.find(({ note }) => note === 'Pago') as SavedMovement
  await updateMovement('ana', paid.id, { cents: 7, usd: undefined })
  await vi.waitFor(() => expect(seen.dollars).toEqual([]))
  expect(movements.find(({ note }) => note === 'Pago')).toMatchObject({ cents: 7, planId: 'bici' })
  for (const stop of stops) stop()
})

it('sigue los movimientos de una etiqueta, y al quitarla el dato desaparece', async () => {
  let tagged: SavedMovement[] = []
  const stop = watchTagged('ana', 'viaje', (all) => (tagged = all), fail)
  await addMovement('ana', { ...movement, tagIds: ['otra', 'viaje'] })
  await addMovement('ana', { ...movement, tagIds: ['otra'] })
  await vi.waitFor(() => expect(tagged).toHaveLength(1))
  const [{ id } = { id: '' }] = tagged
  await updateMovements('ana', new Map([[id, { tagIds: undefined }]]))
  await vi.waitFor(() => expect(tagged).toEqual([]))
  expect(movements.find((one) => one.id === id)).not.toHaveProperty('tagIds')
  stop()
})

it('es alguien nuevo solo si el servidor confirma que no tiene nada', async () => {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  })
  expect(await isNewHere('ana')).toBe(true)
  await disableNetwork(connection.db)
  expect(await isNewHere('ana')).toBe(false)
  await enableNetwork(connection.db)
  // Preguntar no alcanza para darlo por empezado.
  expect(saved.size).toBe(0)

  await applyChanges('ana', [{ in: 'people', id: 'beto', data: { name: 'Beto' } }])
  expect(await isNewHere('ana')).toBe(false)
  expect([...saved.values()]).toEqual(['ana'])
  vi.unstubAllGlobals()
})

it('eliminar la cuenta no deja nada, ni siquiera con la app abierta en otro lado', async () => {
  // Salen de las reglas: si se agrega una lista y el borrado no la incluye, esto falla.
  const rules = readFileSync(new URL('./firestore.rules', import.meta.url), 'utf8')
  const mine = rules.slice(rules.indexOf('match /users/'))
  const paths = [...mine.matchAll(/match \/([a-z]+)\/(\{?)([a-z]+)/g)]
    .slice(1)
    .map(([, list, isMany, id]) => `${list}/${isMany ? 'uno' : id}`)
  expect(paths).toContain('settings/salary')
  expect(paths.length).toBeGreaterThanOrEqual(11)
  const { id: _, ...category } = starterCategories[0] as Category
  await env.withSecurityRulesDisabled(async (context) => {
    for (const path of paths) {
      // Una categoría válida: así la app abierta la reconoce, y al ver la lista vacía la completaría.
      const data = path.startsWith('categories') ? category : { algo: 1 }
      await setDoc(doc(context.firestore(), `users/ana/${path}`), data)
      await setDoc(doc(context.firestore(), `users/beto/${path}`), { algo: 1 })
    }
    await setDoc(doc(context.firestore(), 'invites/beto@example.com'), {})
  })
  let seen: Category[] = []
  const stopWatching = watchCategories('ana', (next) => (seen = next), vi.fn())
  await vi.waitFor(() => expect(seen).toHaveLength(1))

  await deleteEverything('ana', 'Ana@example.com')
  await waitForPendingWrites(connection.db)
  await env.withSecurityRulesDisabled(async (context) => {
    const left = async (userId: string) => {
      const lists = [...new Set(paths.map((path) => path.split('/')[0]))]
      const all = lists.map((list) =>
        getDocs(collection(context.firestore(), `users/${userId}/${list}`)),
      )
      return (await Promise.all(all)).reduce((sum, { size }) => sum + size, 0)
    }
    expect(await left('ana')).toBe(0)
    expect(await left('beto')).toBe(paths.length)
    expect((await getDoc(doc(context.firestore(), 'invites/ana@example.com'))).exists()).toBe(false)
    expect((await getDoc(doc(context.firestore(), 'invites/beto@example.com'))).exists()).toBe(true)
  })
  stopWatching()
})
