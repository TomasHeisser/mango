import {
  collection,
  doc,
  onSnapshot,
  type QueryDocumentSnapshot,
  writeBatch,
} from 'firebase/firestore'
import { db } from '../firebase.ts'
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
