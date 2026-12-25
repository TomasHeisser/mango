import {
  collection,
  getDocsFromCache,
  getDocsFromServer,
  limit,
  type Query,
  type QuerySnapshot,
  query,
} from 'firebase/firestore'
import { db, STARTED_KEY } from '../firebase.ts'

const hasStarted = (userId: string) => localStorage.getItem(STARTED_KEY) === userId

/** Recuerda en este dispositivo que ya empezó, para no volver a preguntarlo. */
export const rememberStart = (userId: string) => localStorage.setItem(STARTED_KEY, userId)

/**
 * Si es la primera vez que usa Mango. Ante la duda responde que no: ofrecerle empezar de cero a
 * quien ya tiene datos sería mucho peor que no ofrecérselo a alguien nuevo.
 */
export async function isNewHere(userId: string): Promise<boolean> {
  if (hasStarted(userId)) return false
  const lists = ['movements', 'closings', 'people', 'recurring'].map((name) =>
    query(collection(db, 'users', userId, name), limit(1)),
  )
  const hasData = async (read: (list: Query) => Promise<QuerySnapshot>) =>
    (await Promise.all(lists.map(read))).some(({ empty }) => !empty)
  try {
    // Lo del dispositivo es inmediato. Que ahí no haya nada no alcanza: lo confirma el servidor.
    if ((await hasData(getDocsFromCache)) || (await hasData(getDocsFromServer))) {
      rememberStart(userId)
      return false
    }
    return true
  } catch {
    return false
  }
}
