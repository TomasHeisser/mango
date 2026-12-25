import { plain } from '../shared/text.ts'

/** Agrupa movimientos de distintas categorías, como un viaje. No interviene en ningún total. */
export type Tag = {
  name: string
  /** Deja de ofrecerse al cargar, pero sus movimientos la conservan. */
  archived: boolean
}
export type SavedTag = Tag & { id: string }

/** Los mismos límites están en firestore.rules. */
export const MAX_TAG_NAME = 30
export const MAX_TAGS = 10

/** Qué impide usar un nombre. La coma separa las etiquetas en el respaldo. */
export function findTagProblem(tags: SavedTag[], name: string, id?: string): string | undefined {
  if (!name.trim()) return 'Escribí un nombre'
  if (name.includes(',')) return 'El nombre no puede llevar comas'
  const same = tags.find((tag) => tag.id !== id && plain(tag.name) === plain(name))
  if (!same) return undefined
  return same.archived
    ? 'Hay una archivada con ese nombre. La podés reactivar en Ajustes'
    : 'Ya hay una etiqueta con ese nombre'
}

/** Los nombres de las etiquetas de un movimiento, sin las que ya no existen. */
export const tagNames = (tags: SavedTag[], ids: string[] = []): string[] =>
  ids.flatMap((id) => tags.find((tag) => tag.id === id)?.name ?? [])
