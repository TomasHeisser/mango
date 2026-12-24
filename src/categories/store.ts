import {
  collection,
  deleteDoc,
  doc,
  getDocsFromCache,
  getDocsFromServer,
  limit,
  onSnapshot,
  type QueryDocumentSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase.ts'
import { trackSync } from '../shared/sync.ts'
import { type Category, starterCategories } from './category.ts'

const categoriesOf = (userId: string) => collection(db, 'users', userId, 'categories')

/** Sigue las categorías en vivo. La primera vez crea las iniciales, o completa las anteriores. */
export function watchCategories(
  userId: string,
  onChange: (categories: Category[]) => void,
  onError: () => void,
) {
  // Un solo intento: si el servidor las rechaza, la lista vuelve a quedar vacía y se repetiría sin fin.
  let prepared = false
  return onSnapshot(
    categoriesOf(userId),
    // Sin este aviso, no se sabría cuándo el servidor confirma que la lista está vacía.
    { includeMetadataChanges: true },
    ({ docs, empty, metadata }) => {
      if (!empty) {
        onChange(
          docs.map((saved) => ({ group: 'otros', ...saved.data(), id: saved.id }) as Category),
        )
      }
      const isOutdated = docs.some((saved) => !saved.get('group'))
      // Solo si lo confirma el servidor: sin conexión, vacío puede ser "todavía no llegaron".
      if ((empty || isOutdated) && !metadata.fromCache && !prepared) {
        prepared = true
        createStarters(userId, docs).catch(onError)
      }
    },
    onError,
  )
}

/** Las que existían antes de los grupos y ya no son iniciales se archivan, con su historial. */
function createStarters(userId: string, previous: QueryDocumentSnapshot[]) {
  const batch = writeBatch(db)
  for (const saved of previous) {
    batch.set(saved.ref, { ...saved.data(), group: 'otros', archived: true })
  }
  for (const { id, ...category } of starterCategories) {
    batch.set(doc(categoriesOf(userId), id), category)
  }
  return batch.commit()
}

/*
 * Como en los movimientos, los cambios se ven al instante y la promesa solo sirve para enterarse
 * si el servidor los rechazó.
 */
function sending(change: Promise<void>): Promise<void> {
  trackSync()
  return change
}

export function addCategory(userId: string, category: Omit<Category, 'id'>) {
  return sending(setDoc(doc(categoriesOf(userId)), category))
}

/** Los movimientos guardan el id, no el nombre: al cambiarlo se corrige todo el historial. */
export function updateCategory(userId: string, id: string, change: Partial<Omit<Category, 'id'>>) {
  return sending(updateDoc(doc(categoriesOf(userId), id), change))
}

export function deleteCategory(userId: string, id: string) {
  return sending(deleteDoc(doc(categoriesOf(userId), id)))
}

/** Vuelve a guardar una borrada, con el mismo id. */
export function restoreCategory(userId: string, { id, ...category }: Category) {
  return sending(setDoc(doc(categoriesOf(userId), id), category))
}

const usersOfCategories = (userId: string) => [
  collection(db, 'users', userId, 'movements'),
  collection(db, 'users', userId, 'recurring'),
]

/** Las que se usan según este dispositivo: es inmediato y no gasta lecturas, pero puede faltar algo. */
export async function findUsedCategories(userId: string): Promise<Set<string>> {
  const results = await Promise.all(usersOfCategories(userId).map(getDocsFromCache))
  return new Set(results.flatMap(({ docs }) => docs.map((saved) => saved.get('categoryId'))))
}

/** Si algún movimiento o fijo la usa. Lo responde el servidor, así que sin conexión falla. */
export async function isCategoryUsed(userId: string, id: string): Promise<boolean> {
  const results = await Promise.all(
    usersOfCategories(userId).map((from) =>
      getDocsFromServer(query(from, where('categoryId', '==', id), limit(1))),
    ),
  )
  return results.some(({ empty }) => !empty)
}
