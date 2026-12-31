/**
 * Lo escrito y sin guardar en cada formulario. Vive en memoria, como el de una carga nueva: alcanza
 * para ir a mirar algo y volver, y no deja montos escritos en el equipo.
 */
export type Draft<Values = unknown> = {
  values: Values
  /** Cómo era el original cuando se empezó, para saber si cambió mientras tanto. */
  base: string
}

const drafts = new Map<string, Draft>()
const keyOf = (userId: string, id: string) => `${userId}/${id}`

/** @param id qué se completa, por ejemplo `persona/nueva`. */
export const draftOf = <Values>(userId: string, id: string) =>
  drafts.get(keyOf(userId, id)) as Draft<Values> | undefined

export const hasDraft = (userId: string, id: string) => drafts.has(keyOf(userId, id))

export function putDraft(userId: string, id: string, draft: Draft) {
  drafts.set(keyOf(userId, id), draft)
}

export function dropDraft(userId: string, id: string) {
  drafts.delete(keyOf(userId, id))
}

/** Al salir de la cuenta. */
export const forgetDrafts = () => drafts.clear()
