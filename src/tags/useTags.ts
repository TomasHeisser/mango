import { newId } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { warnRejected } from '../shared/notices.ts'
import { useWatched } from '../shared/useWatched.ts'
import { watchTags } from './store.ts'
import type { SavedTag } from './tags.ts'

export const useTags = (userId: string) => useWatched(watchTags, userId)

/** Las etiquetas donde solo acompañan: si no se pudieron leer, el resto funciona igual. */
export function useOptionalTags(userId: string): SavedTag[] {
  const tags = useTags(userId)
  return Array.isArray(tags) ? tags : []
}

/** Agrega una etiqueta y responde su id, para usarla sin esperar. */
export function addTag(userId: string, name: string): string {
  const id = newId()
  applyChanges(userId, [{ in: 'tags', id, data: { name, archived: false } }]).catch(warnRejected)
  return id
}
