import { doc, serverTimestamp, Timestamp, writeBatch } from 'firebase/firestore'
import { db } from '../firebase.ts'
import { trackSync } from '../shared/sync.ts'
import type { Change } from './change.ts'

/**
 * Aplica varios cambios juntos: se guardan todos o ninguno, así un gasto dividido nunca queda sin
 * sus deudas. Se ven al instante, y la promesa solo sirve para enterarse si el servidor los rechazó.
 */
export function applyChanges(userId: string, changes: Change[]): Promise<void> {
  const batch = writeBatch(db)
  for (const { in: name, id, data } of changes) {
    const ref = doc(db, 'users', userId, name, id)
    if (!data) batch.delete(ref)
    else if (name === 'movements') batch.set(ref, { ...data, createdAt: loadedAt(data) })
    else batch.set(ref, data)
  }
  const sent = batch.commit()
  trackSync()
  return sent
}

/** Cuándo se cargó: ahora, salvo que sea uno que ya estaba. */
const loadedAt = (data: { createdAt?: number }) =>
  data.createdAt === undefined ? serverTimestamp() : Timestamp.fromMillis(data.createdAt)
