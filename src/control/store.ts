import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore'
import { db } from '../firebase.ts'
import type { Month } from '../shared/dates.ts'
import { trackSync } from '../shared/sync.ts'
import type { Check, Closing, Matched, SavedClosing } from './closing.ts'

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

/** El último control, o `null` si todavía no se hizo ninguno. */
export function watchCheck(
  userId: string,
  onChange: (check: Check | null) => void,
  onError: () => void,
) {
  return onSnapshot(
    doc(db, 'users', userId, 'control', 'last'),
    (saved) => onChange((saved.data() as Check | undefined) ?? null),
    onError,
  )
}

/** La última vez que la cuenta coincidió. Solo ayuda a buscar: si no se puede leer, no hay pistas. */
export function watchMatched(userId: string, onChange: (matched: Matched | null) => void) {
  return onSnapshot(
    doc(db, 'users', userId, 'control', 'matched'),
    (saved) => onChange((saved.data() as Matched | undefined) ?? null),
    () => onChange(null),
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
