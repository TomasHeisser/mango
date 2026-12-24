import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase.ts'
import { trackSync } from '../shared/sync.ts'
import type { Recurring, SavedRecurring } from './recurring.ts'

/*
 * Como en los movimientos, los cambios se ven al instante y la promesa solo sirve para enterarse
 * si el servidor los rechazó.
 */

const recurringOf = (userId: string) => collection(db, 'users', userId, 'recurring')

function sending(change: Promise<void>): Promise<void> {
  trackSync()
  return change
}

/** Sigue los fijos en vivo, en el orden definido por la persona. */
export function watchRecurring(
  userId: string,
  onChange: (recurring: SavedRecurring[]) => void,
  onError: () => void,
) {
  return onSnapshot(
    query(recurringOf(userId), orderBy('order')),
    ({ docs }) =>
      onChange(docs.map((saved) => ({ ...saved.data(), id: saved.id }) as SavedRecurring)),
    onError,
  )
}

export function addRecurring(userId: string, recurring: Recurring) {
  return sending(setDoc(doc(recurringOf(userId)), recurring))
}

export function updateRecurring(userId: string, id: string, change: Partial<Recurring>) {
  return sending(updateDoc(doc(recurringOf(userId), id), change))
}

/** Los movimientos que ya se crearon quedan como están. */
export function deleteRecurring(userId: string, id: string) {
  return sending(deleteDoc(doc(recurringOf(userId), id)))
}

/** Vuelve a guardar uno borrado, con el mismo id para que conserve sus movimientos. */
export function restoreRecurring(userId: string, { id, ...recurring }: SavedRecurring) {
  return sending(setDoc(doc(recurringOf(userId), id), recurring))
}

/** Intercambia el lugar de dos fijos. */
export function swapRecurring(userId: string, a: SavedRecurring, b: SavedRecurring) {
  const batch = writeBatch(db)
  batch.update(doc(recurringOf(userId), a.id), { order: b.order })
  batch.update(doc(recurringOf(userId), b.id), { order: a.order })
  return sending(batch.commit())
}
