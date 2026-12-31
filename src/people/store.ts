import { collection, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase.ts'
import type { SavedDebt, SavedPerson } from './debts.ts'

/** Sigue una lista en vivo, en el orden de sus ids, que es el de carga. */
function watch<Saved>(
  userId: string,
  name: 'people' | 'debts',
  onChange: (all: Saved[]) => void,
  onError: () => void,
) {
  return onSnapshot(
    collection(db, 'users', userId, name),
    ({ docs }) => onChange(docs.map((saved) => ({ ...saved.data(), id: saved.id }) as Saved)),
    onError,
  )
}

/** Si la lista de personas es la del servidor. Sin conexión, vacía puede ser que todavía no llegó. */
export const watchConfirmed = (
  userId: string,
  onChange: (isConfirmed: boolean) => void,
  onError: () => void,
) =>
  onSnapshot(
    collection(db, 'users', userId, 'people'),
    { includeMetadataChanges: true },
    ({ metadata }) => onChange(!metadata.fromCache),
    onError,
  )

export const watchPeople = (
  userId: string,
  onChange: (people: SavedPerson[]) => void,
  onError: () => void,
) => watch(userId, 'people', onChange, onError)

/** Todas, también las de listas ya cerradas. */
export const watchDebts = (
  userId: string,
  onChange: (debts: SavedDebt[]) => void,
  onError: () => void,
) => watch(userId, 'debts', onChange, onError)
