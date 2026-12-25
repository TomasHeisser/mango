import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../firebase.ts'
import type { Month } from '../shared/dates.ts'
import { trackSync } from '../shared/sync.ts'
import type { Closing, SavedClosing } from './closing.ts'

/*
 * Como en los movimientos, los cambios se ven al instante y la promesa solo sirve para enterarse
 * si el servidor los rechazó.
 */

const closingsOf = (userId: string) => collection(db, 'users', userId, 'closings')

function sending(change: Promise<void>): Promise<void> {
  trackSync()
  return change
}

/** Sigue los cierres en vivo, del más viejo al más nuevo: el id de cada uno es su mes. */
export function watchClosings(
  userId: string,
  onChange: (closings: SavedClosing[]) => void,
  onError: () => void,
) {
  return onSnapshot(
    closingsOf(userId),
    ({ docs }) =>
      onChange(docs.map((saved) => ({ ...saved.data(), id: saved.id }) as SavedClosing)),
    onError,
  )
}

/** Cierra un mes, o reemplaza su cierre si ya tenía. */
export function saveClosing(userId: string, month: Month, closing: Closing) {
  return sending(setDoc(doc(closingsOf(userId), month), closing))
}

/** Vuelve a abrir el mes. */
export function deleteClosing(userId: string, month: Month) {
  return sending(deleteDoc(doc(closingsOf(userId), month)))
}
