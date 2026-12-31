import {
  collection,
  type DocumentReference,
  doc,
  getDocsFromServer,
  type QueryDocumentSnapshot,
  Timestamp,
  writeBatch,
} from 'firebase/firestore'
import type { Backup } from '../backup/backup.ts'
import type { Category } from '../categories/category.ts'
import type { SavedClosing } from '../control/closing.ts'
import { db } from '../firebase.ts'
import type { Movement } from '../movements/movement.ts'

export type StoredMovement = Movement & { id: string; createdAt: number }

/** Firestore no acepta más cambios juntos. */
const MAX_BATCH = 500

/** La categoría de cada movimiento, según el servidor. Sin conexión falla. */
export async function readMovementCategories(userId: string): Promise<Map<string, string>> {
  const saved = await readAll(userId, 'movements')
  return new Map(saved.map((one) => [one.id, one.get('categoryId')]))
}

async function readAll(userId: string, name: keyof Backup): Promise<QueryDocumentSnapshot[]> {
  return (await getDocsFromServer(collection(db, 'users', userId, name))).docs
}

/** Todo lo que hay en el servidor. Sin conexión falla: un respaldo incompleto engañaría. */
export async function readBackupData(userId: string): Promise<Backup> {
  const [movements, categories, recurring, closings, people, debts, plans, dollars, tags] =
    await Promise.all([
      readAll(userId, 'movements'),
      readAll(userId, 'categories'),
      readAll(userId, 'recurring'),
      readAll(userId, 'closings'),
      readAll(userId, 'people'),
      readAll(userId, 'debts'),
      readAll(userId, 'plans'),
      readAll(userId, 'dollars'),
      readAll(userId, 'tags'),
    ])
  const withId = (saved: QueryDocumentSnapshot) => ({ ...saved.data(), id: saved.id })
  return {
    movements: movements.map((saved) => ({
      ...withId(saved),
      createdAt: (saved.get('createdAt') as Timestamp).toMillis(),
    })),
    categories: categories.map(withId),
    recurring: recurring.map(withId),
    closings: closings.map(withId),
    people: people.map(withId),
    debts: debts.map(withId),
    plans: plans.map(withId),
    dollars: dollars.map(withId),
    tags: tags.map(withId),
  } as Backup
}

/** Un respaldo que el servidor rechazaría. Se sabe antes de escribir algo. */
export class CannotRestore extends Error {}

/** El servidor no deja que una categoría que ya existe pase de gastos a ingresos, ni al revés. */
async function checkKinds(userId: string, categories: Category[]) {
  const kinds = new Map(categories.map(({ id, kind }) => [id, kind]))
  const saved = await readAll(userId, 'categories')
  const changed = saved.filter((one) => {
    const kind = kinds.get(one.id)
    return kind !== undefined && kind !== one.get('kind')
  })
  if (changed.length === 0) return
  const names = changed.map((one) => one.get('name')).join(', ')
  throw new CannotRestore(
    `No se cambió nada. En el respaldo, ${names} pasa de gastos a ingresos o al revés: corregí su Grupo.`,
  )
}

/**
 * Deja en Mango exactamente lo que hay en un respaldo, y borra lo demás. Lo que se lee de un archivo
 * ya se revisó con los límites del servidor (ver backup/limits.ts).
 */
export async function restoreBackup(userId: string, backup: Backup): Promise<void> {
  const everything = () => true
  await checkKinds(userId, backup.categories)
  // Con otros datos ya no sirve para comparar.
  await commitAll([{ ref: doc(db, 'users', userId, 'control', 'matched') }])
  // Las categorías y las etiquetas van primero, así ningún movimiento queda sin las suyas si se
  // corta la conexión.
  await replaceAll(userId, 'categories', backup.categories, everything)
  await replaceAll(userId, 'tags', backup.tags, everything)
  await replaceAll(userId, 'recurring', backup.recurring, everything)
  await replaceAll(userId, 'closings', backup.closings, everything)
  await replaceAll(userId, 'people', backup.people, everything)
  await replaceAll(userId, 'debts', backup.debts, everything)
  await replaceAll(userId, 'plans', backup.plans, everything)
  await replaceAll(userId, 'dollars', backup.dollars, everything)
  await replaceMovements(userId, backup.movements, everything)
}

/**
 * Deja los movimientos indicados en lugar de los que cumplen `isReplaced`. Primero agrega y después
 * borra: si se corta la conexión puede quedar algo de más, nunca de menos, y se puede repetir.
 */
export async function replaceMovements(
  userId: string,
  movements: StoredMovement[],
  isReplaced: (id: string) => boolean,
): Promise<void> {
  await replaceAll(
    userId,
    'movements',
    movements.map(({ createdAt, ...movement }) => ({
      ...movement,
      createdAt: Timestamp.fromMillis(createdAt),
    })),
    isReplaced,
  )
}

/** Agrega categorías con su id. Van antes que los movimientos que las usan. */
export async function createCategories(userId: string, categories: Category[]): Promise<void> {
  await commitAll(
    categories.map(({ id, ...data }) => ({
      ref: doc(db, 'users', userId, 'categories', id),
      data,
    })),
  )
}

/**
 * Cambia solo la categoría: el monto, la fecha y si ya se pagó quedan como están en Mango. Si se
 * corta la conexión puede quedar una parte sin cambiar, y se puede repetir.
 */
export async function correctCategories(userId: string, chosen: Map<string, string>) {
  const changes = [...chosen]
  for (let from = 0; from < changes.length; from += MAX_BATCH) {
    const batch = writeBatch(db)
    for (const [id, categoryId] of changes.slice(from, from + MAX_BATCH)) {
      batch.update(doc(db, 'users', userId, 'movements', id), { categoryId })
    }
    await batch.commit()
  }
}

/** Trae los cierres de la planilla. El de un mes que ya se cerró en Mango queda como está. */
export async function importClosings(userId: string, closings: SavedClosing[]): Promise<void> {
  const saved = await readAll(userId, 'closings')
  const own = new Set(saved.filter((one) => !one.get('imported')).map(({ id }) => id))
  await replaceAll(
    userId,
    'closings',
    closings.filter(({ id }) => !own.has(id)),
    (id) => !own.has(id),
  )
}

/** Todo lo que se guarda de una persona, menos sus categorías. Una prueba lo compara con las reglas. */
const LISTS = [
  'movements',
  'debts',
  'people',
  'closings',
  'plans',
  'dollars',
  'recurring',
  'tags',
] as const
const SINGLES = ['control/last', 'control/matched', 'settings/salary']

/**
 * Borra del servidor todos los datos de una persona y su acceso. No se puede deshacer. Si se corta,
 * se puede repetir: el acceso es lo último que se pierde.
 */
export async function deleteEverything(userId: string, email: string): Promise<void> {
  const refsOf = async (name: keyof Backup) =>
    (await readAll(userId, name)).map(({ ref }) => ({ ref }))

  for (const name of LISTS) await commitAll(await refsOf(name))

  // Las categorías se van junto con el acceso: si la lista queda vacía mientras todavía puede
  // guardar, cualquier dispositivo con Mango abierto vuelve a crear las iniciales.
  const last = [
    ...SINGLES.map((path) => ({ ref: doc(db, 'users', userId, path) })),
    { ref: doc(db, 'invites', email.toLowerCase()) },
  ]
  const categories = await refsOf('categories')
  const room = MAX_BATCH - last.length
  await commitAll(categories.slice(room))
  await commitAll([...categories.slice(0, room), ...last])
}

type Change = { ref: DocumentReference; data?: object }

async function replaceAll(
  userId: string,
  name: keyof Backup,
  next: { id: string; createdAt?: Timestamp }[],
  isReplaced: (id: string) => boolean,
) {
  const all = collection(db, 'users', userId, name)
  const docs = await readAll(userId, name)
  const saved = new Map(docs.map((one) => [one.id, one]))

  const changes: Change[] = []
  for (const { id, ...data } of next) {
    const current = saved.get(id)
    // El servidor no deja cambiar cuándo se cargó, y guarda más decimales que la app.
    if (current && data.createdAt) data.createdAt = current.get('createdAt')
    if (!current || !isSame(current, data)) changes.push({ ref: doc(all, id), data })
  }
  const kept = new Set(next.map(({ id }) => id))
  for (const { id, ref } of docs) {
    if (!kept.has(id) && isReplaced(id)) changes.push({ ref })
  }

  await commitAll(changes)
}

/** De a tandas y en orden. Cada tanda se guarda entera o no se guarda. */
async function commitAll(changes: Change[]) {
  for (let from = 0; from < changes.length; from += MAX_BATCH) {
    const batch = writeBatch(db)
    for (const { ref, data } of changes.slice(from, from + MAX_BATCH)) {
      if (data) batch.set(ref, data)
      else batch.delete(ref)
    }
    await batch.commit()
  }
}

/** Lo que no cambió no se vuelve a escribir: cuida el cupo gratuito. */
function isSame(saved: QueryDocumentSnapshot, next: object): boolean {
  const sorted = (data: object) =>
    JSON.stringify(Object.entries(data).sort(([a], [b]) => a.localeCompare(b)))
  return sorted(saved.data()) === sorted(next)
}
