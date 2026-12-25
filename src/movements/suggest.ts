import type { Category } from '../categories/category.ts'
import { plain } from '../shared/text.ts'
import type { Kind, Movement } from './movement.ts'

/** Lo que hace falta recordar de un movimiento para sugerir. */
export type Past = Pick<Movement, 'kind' | 'categoryId' | 'note'>

// Con menos letras coincide casi cualquier cosa.
const MIN_LETTERS = 3
// Alcanza con lo último: si se cambia de costumbre, lo viejo deja de pesar.
const MAX_VOTES = 20
const MAX_NOTES = 5
const COMMON = new Set(['con', 'del', 'las', 'los', 'para', 'por', 'una', 'uno', 'que'])

const wordsOf = (text: string) =>
  plain(text)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= MIN_LETTERS && !COMMON.has(word))

/**
 * La categoría que más se usó con descripciones parecidas, entre las que se pueden elegir. Si no
 * hay una clara no sugiere nada: una sugerencia equivocada molesta más que ninguna.
 *
 * @param history del más nuevo al más viejo.
 */
export function suggestCategory(
  note: string,
  history: Past[],
  categories: Category[],
): string | undefined {
  const typed = wordsOf(note)
  if (typed.length === 0) return undefined
  const ids = new Set(categories.map(({ id }) => id))
  const past = history.filter(({ categoryId }) => ids.has(categoryId))

  // Si ya se usó la misma descripción, vale lo último que se eligió: así aprende de una corrección.
  const same = past.find((movement) => plain(movement.note) === plain(note))
  if (same) return same.categoryId

  // Los nombres de las categorías van al final: ayudan cuando todavía no hay historial.
  const names = categories.map(({ id, name }) => ({ categoryId: id, note: name }))
  let best = 0
  let similar: string[] = []
  for (const { categoryId, note: other } of [...past, ...names]) {
    const words = wordsOf(other)
    // Por el principio, porque la última palabra puede estar a medio escribir.
    const matches = typed.filter((word) => words.some((known) => known.startsWith(word))).length
    if (matches > best) {
      best = matches
      similar = []
    }
    if (matches > 0 && matches === best) similar.push(categoryId)
  }

  const votes = new Map<string, number>()
  const voters = similar.slice(0, MAX_VOTES)
  for (const id of voters) votes.set(id, (votes.get(id) ?? 0) + 1)
  return [...votes].find(([, count]) => count > voters.length / 2)?.[0]
}

/** Descripciones anteriores que contienen lo escrito, sin repetir y desde la más reciente. */
export function suggestNotes(typed: string, history: Past[], kind: Kind): string[] {
  const text = plain(typed)
  if (text.length < 2) return []
  const found = new Map<string, string>()
  for (const past of history) {
    const note = plain(past.note)
    // Al principio de una palabra: "pan" encuentra "pan" y "medio pan", pero no "campana".
    if (past.kind !== kind || note === text || !` ${note}`.includes(` ${text}`)) continue
    if (!found.has(note)) found.set(note, past.note)
    if (found.size === MAX_NOTES) break
  }
  return [...found.values()]
}
