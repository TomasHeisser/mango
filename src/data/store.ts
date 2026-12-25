import {
  collection,
  type DocumentReference,
  doc,
  getDocsFromServer,
  type QueryDocumentSnapshot,
  Timestamp,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase.ts'
import type { Movement } from '../movements/movement.ts'

export type StoredMovement = Movement & { id: string; createdAt: number }

/** Firestore no acepta más cambios juntos. */
const MAX_BATCH = 500

/** Los ids de los movimientos, según el servidor. Sin conexión falla. */
export async function readMovementIds(userId: string): Promise<string[]> {
  const { docs } = await getDocsFromServer(collection(db, 'users', userId, 'movements'))
  return docs.map(({ id }) => id)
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

type Change = { ref: DocumentReference; data?: object }

async function replaceAll(
  userId: string,
  name: string,
  next: { id: string; createdAt?: Timestamp }[],
  isReplaced: (id: string) => boolean,
) {
  const all = collection(db, 'users', userId, name)
  const { docs } = await getDocsFromServer(all)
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
