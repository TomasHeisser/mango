import { MAX_TAGS } from '../tags/tags.ts'
import type { MovementChange, SavedMovement } from './store.ts'

/** Firestore no acepta más cambios juntos, y así se guardan todos o ninguno. */
export const MAX_AT_ONCE = 500

/** Qué cambia al poner una etiqueta a varios movimientos, y cómo volver a lo de antes. */
export function taggingChanges(movements: SavedMovement[], tagId: string) {
  const changes = new Map<string, MovementChange>()
  const before = new Map<string, MovementChange>()
  for (const { id, tagIds = [] } of movements) {
    // Los que ya la tienen, o no admiten otra, quedan como están.
    if (tagIds.includes(tagId) || tagIds.length >= MAX_TAGS) continue
    changes.set(id, { tagIds: [...tagIds, tagId] })
    before.set(id, { tagIds: tagIds.length > 0 ? tagIds : undefined })
  }
  return { changes, before }
}

/** Lo mismo, al pasar varios a otra categoría. */
export function movingChanges(movements: SavedMovement[], categoryId: string) {
  const moved = movements.filter((movement) => movement.categoryId !== categoryId)
  return {
    changes: new Map<string, MovementChange>(moved.map(({ id }) => [id, { categoryId }])),
    before: new Map<string, MovementChange>(
      moved.map((movement) => [movement.id, { categoryId: movement.categoryId }]),
    ),
  }
}
