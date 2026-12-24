import { collection, doc, onSnapshot, writeBatch } from 'firebase/firestore'
import { db } from '../firebase.ts'
import { type Category, starterCategories } from './category.ts'

const categoriesOf = (userId: string) => collection(db, 'users', userId, 'categories')

/** Sigue las categorías en vivo. La primera vez crea las iniciales. */
export function watchCategories(
  userId: string,
  onChange: (categories: Category[]) => void,
  onError: () => void,
) {
  // Un solo intento: si el servidor las rechaza, la lista vuelve a quedar vacía y se repetiría sin fin.
  let created = false
  return onSnapshot(
    categoriesOf(userId),
    // Sin este aviso, no se sabría cuándo el servidor confirma que la lista está vacía.
    { includeMetadataChanges: true },
    ({ docs, empty, metadata }) => {
      if (!empty) {
        onChange(docs.map((saved) => ({ ...saved.data(), id: saved.id }) as Category))
      } else if (!metadata.fromCache && !created) {
        // Solo si lo confirma el servidor: sin conexión, vacío puede ser "todavía no llegaron".
        created = true
        createStarters(userId).catch(onError)
      }
    },
    onError,
  )
}

function createStarters(userId: string) {
  const batch = writeBatch(db)
  for (const { id, ...category } of starterCategories) {
    batch.set(doc(categoriesOf(userId), id), category)
  }
  return batch.commit()
}
