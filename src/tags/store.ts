import { collection, onSnapshot } from 'firebase/firestore'
import { db } from '../firebase.ts'
import type { SavedTag } from './tags.ts'

/** Sigue las etiquetas en vivo, por orden alfabético. */
export function watchTags(
  userId: string,
  onChange: (tags: SavedTag[]) => void,
  onError: () => void,
) {
  return onSnapshot(
    collection(db, 'users', userId, 'tags'),
    ({ docs }) => {
      const tags = docs.map((saved) => ({ ...saved.data(), id: saved.id }) as SavedTag)
      onChange(tags.sort((a, b) => a.name.localeCompare(b.name, 'es')))
    },
    onError,
  )
}
