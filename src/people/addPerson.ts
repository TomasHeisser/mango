import { newId } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { warnRejected } from '../shared/notices.ts'

/** Agrega a alguien mientras se carga un gasto con esa persona, y responde su id. */
export function addPerson(userId: string, name: string): string {
  const id = newId()
  applyChanges(userId, [{ in: 'people', id, data: { name } }]).catch(warnRejected)
  return id
}
