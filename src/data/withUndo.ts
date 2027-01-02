import { showNotice, warnRejected } from '../shared/notices.ts'
import { type Before, type Change, undoing } from './change.ts'
import { applyChanges } from './changes.ts'

/**
 * Aplica unos cambios y avisa, con la opción de volver todo a como estaba.
 *
 * @param apart cambios que se deshacen con los demás pero se guardan por separado: si el servidor los
 * rechazara, lo importante queda guardado igual.
 */
export function applyWithUndo(
  userId: string,
  changes: Change[],
  before: Before,
  text: string,
  apart: Change[] = [],
) {
  // Antes de guardar nada: si falta un dato para deshacer, no se cambia nada.
  const undone = undoing(changes, before)
  const undoneApart = undoing(apart, before)
  const send = (changes: Change[], apart: Change[]) => {
    applyChanges(userId, changes).catch(warnRejected)
    if (apart.length > 0) applyChanges(userId, apart).catch(() => {})
  }
  send(changes, apart)
  showNotice({ text, action: { label: 'Deshacer', run: () => send(undone, undoneApart) } })
}
