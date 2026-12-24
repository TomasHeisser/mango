import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore'
import { db } from '../firebase.ts'
import type { Month } from '../shared/dates.ts'
import type { Movement } from './movement.ts'

export type SavedMovement = Movement & {
  id: string
  createdAt: number
  /** Está en este dispositivo, pero el servidor todavía no lo confirmó. */
  unsynced: boolean
}

const movementsOf = (userId: string) => collection(db, 'users', userId, 'movements')

/*
 * Guardar, corregir y borrar se ven en la pantalla al instante, también sin conexión. La promesa
 * recién se cumple cuando responde el servidor, así que no hay que esperarla para seguir: sirve
 * para enterarse si el servidor rechazó el cambio.
 */

export function addMovement(userId: string, movement: Movement): Promise<void> {
  return setDoc(doc(movementsOf(userId)), { ...movement, createdAt: serverTimestamp() })
}

export function updateMovement(userId: string, id: string, change: Partial<Movement>) {
  return updateDoc(doc(movementsOf(userId), id), change)
}

export function deleteMovement(userId: string, id: string) {
  return deleteDoc(doc(movementsOf(userId), id))
}

/** Vuelve a guardar un movimiento borrado, con el mismo id y la misma fecha de carga. */
export function restoreMovement(userId: string, saved: SavedMovement) {
  const { id, unsynced: _, createdAt, ...movement } = saved
  return setDoc(doc(movementsOf(userId), id), {
    ...movement,
    createdAt: Timestamp.fromMillis(createdAt),
  })
}

/** Sigue en vivo los movimientos de un mes, del más nuevo al más viejo. */
export function watchMonth(
  userId: string,
  month: Month,
  /** `fromServer` es falso si solo se sabe lo que hay en el dispositivo. */
  onChange: (movements: SavedMovement[], fromServer: boolean) => void,
  onError: () => void,
) {
  return onSnapshot(
    query(
      movementsOf(userId),
      where('date', '>=', `${month}-01`),
      where('date', '<=', `${month}-31`),
    ),
    { includeMetadataChanges: true },
    ({ docs, metadata }) => {
      const movements = docs.map((saved) => {
        // Hasta que responde el servidor, la fecha de carga es la del dispositivo.
        const data = saved.data({ serverTimestamps: 'estimate' })
        return {
          ...data,
          id: saved.id,
          createdAt: (data.createdAt as Timestamp).toMillis(),
          unsynced: saved.metadata.hasPendingWrites,
        } as SavedMovement
      })
      onChange(movements.sort(newestFirst), !metadata.fromCache)
    },
    onError,
  )
}

function newestFirst(a: SavedMovement, b: SavedMovement) {
  return b.date.localeCompare(a.date) || b.createdAt - a.createdAt
}
