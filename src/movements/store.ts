import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  getDocsFromCache,
  getDocsFromServer,
  onSnapshot,
  type Query,
  type QueryDocumentSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db, HISTORY_KEY } from '../firebase.ts'
import type { Day, Month } from '../shared/dates.ts'
import { trackSync } from '../shared/sync.ts'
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

function sending(change: Promise<void>): Promise<void> {
  trackSync()
  return change
}

export function addMovement(userId: string, movement: Movement): Promise<void> {
  return sending(setDoc(doc(movementsOf(userId)), { ...movement, createdAt: serverTimestamp() }))
}

/**
 * Agrega varios juntos: se guardan todos o ninguno. El servidor rechaza un id que ya existe, así
 * que nunca pisan un movimiento anterior.
 */
export function addMovements(userId: string, movements: Map<string, Movement>): Promise<void> {
  const batch = writeBatch(db)
  for (const [id, movement] of movements) {
    batch.set(doc(movementsOf(userId), id), { ...movement, createdAt: serverTimestamp() })
  }
  return sending(batch.commit())
}

/** Un dato en `undefined` se borra. */
export type MovementChange = { [Name in keyof Movement]?: Movement[Name] | undefined }

const toData = (change: MovementChange) =>
  Object.fromEntries(Object.entries(change).map(([name, value]) => [name, value ?? deleteField()]))

export function updateMovement(userId: string, id: string, change: MovementChange) {
  return sending(updateDoc(doc(movementsOf(userId), id), toData(change)))
}

/** Cambia varios juntos: todos o ninguno. */
export function updateMovements(userId: string, changes: Map<string, MovementChange>) {
  const batch = writeBatch(db)
  for (const [id, change] of changes) {
    batch.update(doc(movementsOf(userId), id), toData(change))
  }
  return sending(batch.commit())
}

export function deleteMovement(userId: string, id: string) {
  return sending(deleteDoc(doc(movementsOf(userId), id)))
}

/** Vuelve a guardar un movimiento borrado, con el mismo id y la misma fecha de carga. */
export function restoreMovement(userId: string, saved: SavedMovement) {
  const { id, unsynced: _, createdAt, ...movement } = saved
  return sending(
    setDoc(doc(movementsOf(userId), id), {
      ...movement,
      createdAt: Timestamp.fromMillis(createdAt),
    }),
  )
}

/**
 * Cuántas veces se usó cada categoría desde un día. Mira solo lo que hay en el dispositivo: alcanza
 * para ordenar los botones, es inmediato y no gasta el cupo de lecturas.
 */
export async function countUses(userId: string, day: Day): Promise<Map<string, number>> {
  const uses = new Map<string, number>()
  const { docs } = await getDocsFromCache(since(userId, day))
  for (const saved of docs) {
    const id: string = saved.get('categoryId')
    uses.set(id, (uses.get(id) ?? 0) + 1)
  }
  return uses
}

const since = (userId: string, day: Day) => query(movementsOf(userId), where('date', '>=', day))

/** Lo que hay en el dispositivo desde un día, del más nuevo al más viejo. */
export async function readHistory(userId: string, day: Day): Promise<SavedMovement[]> {
  const { docs } = await getDocsFromCache(since(userId, day))
  return docs.map(toSaved).sort(newestFirst)
}

/**
 * Trae al dispositivo los movimientos desde un día. Lo hace una sola vez en cada uno: después
 * alcanza con lo que se va cargando y mirando. Responde si trajo algo.
 */
export async function downloadHistory(userId: string, day: Day): Promise<boolean> {
  if (localStorage.getItem(HISTORY_KEY) === userId) return false
  await getDocsFromServer(since(userId, day))
  localStorage.setItem(HISTORY_KEY, userId)
  return true
}

/** Los pendientes de un fijo, en cualquier mes. */
export async function findPending(userId: string, recurringId: string): Promise<SavedMovement[]> {
  const { docs } = await getDocs(
    query(
      movementsOf(userId),
      where('recurringId', '==', recurringId),
      where('status', '==', 'pending'),
    ),
  )
  return docs.map(toSaved)
}

/** Un movimiento por su id, sin saber de qué mes es. */
export async function findMovement(userId: string, id: string) {
  const saved = await getDoc(doc(movementsOf(userId), id))
  return saved.exists() ? toSaved(saved) : undefined
}

/** Todas las cuotas de una compra. */
export async function findInstallments(userId: string, purchaseId: string) {
  const { docs } = await getDocs(query(movementsOf(userId), where('purchaseId', '==', purchaseId)))
  return docs.map(toSaved)
}

function toSaved(saved: QueryDocumentSnapshot): SavedMovement {
  // Hasta que responde el servidor, la fecha de carga es la del dispositivo.
  const data = saved.data({ serverTimestamps: 'estimate' })
  return {
    ...data,
    id: saved.id,
    createdAt: (data.createdAt as Timestamp).toMillis(),
    unsynced: saved.metadata.hasPendingWrites,
  } as SavedMovement
}

type OnMovements = (
  movements: SavedMovement[],
  /** Es falso si solo se sabe lo que hay en el dispositivo. */
  fromServer: boolean,
) => void

/** Sigue en vivo los movimientos de un mes, del más nuevo al más viejo. */
export function watchMonth(
  userId: string,
  month: Month,
  onChange: OnMovements,
  onError: () => void,
) {
  return watch(
    query(
      movementsOf(userId),
      where('date', '>=', `${month}-01`),
      where('date', '<=', `${month}-31`),
    ),
    onChange,
    onError,
  )
}

/** Sigue en vivo los movimientos desde un día. Con una fecha vacía son todos. */
export function watchSince(userId: string, day: Day, onChange: OnMovements, onError: () => void) {
  return watch(since(userId, day), onChange, onError)
}

/** Sigue en vivo los que tienen una etiqueta. */
export const watchTagged = (
  userId: string,
  tagId: string,
  onChange: OnMovements,
  onError: () => void,
) => watch(query(movementsOf(userId), where('tagIds', 'array-contains', tagId)), onChange, onError)

/** Sigue en vivo los pagos de los planes. */
export const watchPayments = (userId: string, onChange: OnMovements, onError: () => void) =>
  watch(query(movementsOf(userId), where('planId', '>', '')), onChange, onError)

/** Sigue en vivo los movimientos que compraron, vendieron o entregaron dólares. */
export const watchDollarMovements = (userId: string, onChange: OnMovements, onError: () => void) =>
  watch(query(movementsOf(userId), where('usd', '>', 0)), onChange, onError)

/** Sigue en vivo lo que falta pagar de la tarjeta. */
export const watchUnpaidCredit = (userId: string, onChange: OnMovements, onError: () => void) =>
  watch(
    query(movementsOf(userId), where('method', '==', 'credit'), where('status', '==', 'pending')),
    onChange,
    onError,
  )

/**
 * Sigue en vivo todo el historial. Muestra enseguida lo que hay en el dispositivo, pero al abrirlo
 * vuelve a leer todo del servidor: usar solo donde haga falta.
 */
export function watchAll(userId: string, onChange: OnMovements, onError: () => void) {
  return watch(movementsOf(userId), onChange, onError)
}

function watch(movements: Query, onChange: OnMovements, onError: () => void) {
  return onSnapshot(
    movements,
    { includeMetadataChanges: true },
    ({ docs, metadata }) => {
      onChange(docs.map(toSaved).sort(newestFirst), !metadata.fromCache)
    },
    onError,
  )
}

function newestFirst(a: SavedMovement, b: SavedMovement) {
  return b.date.localeCompare(a.date) || b.createdAt - a.createdAt
}
