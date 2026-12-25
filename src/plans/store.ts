import { collection, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase.ts'
import type { SavedDollarEntry, SavedPlan } from './plans.ts'

/** Sigue una lista en vivo, en el orden de sus ids, que es el de carga. */
const watcher =
  <Saved>(name: 'plans' | 'dollars') =>
  (userId: string, onChange: (all: Saved[]) => void, onError: () => void) =>
    onSnapshot(
      collection(db, 'users', userId, name),
      ({ docs }) => onChange(docs.map((saved) => ({ ...saved.data(), id: saved.id }) as Saved)),
      onError,
    )

export const watchPlans = watcher<SavedPlan>('plans')
export const watchDollars = watcher<SavedDollarEntry>('dollars')
