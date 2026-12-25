import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { db } from '../firebase.ts'
import type { Guest } from './guests.ts'

const invites = collection(db, 'invites')

/** Sigue la lista en vivo. El servidor solo se la da a quien administra. */
export function watchGuests(onChange: (guests: Guest[]) => void, onError: () => void) {
  return onSnapshot(
    invites,
    ({ docs }) =>
      onChange(docs.map((saved) => ({ email: saved.id, isAdmin: saved.get('role') === 'admin' }))),
    onError,
  )
}

/** Da acceso. El rol de administrar no se puede dar desde la app. */
export const inviteGuest = (email: string) =>
  setDoc(doc(invites, email), { invitedAt: serverTimestamp() })

/** Quita el acceso. Sus datos quedan guardados, por si vuelve. */
export const removeGuest = (email: string) => deleteDoc(doc(invites, email))
