import { showNotice, warnRejected } from '../shared/notices.ts'
import { type Before, type Change, undoing } from './change.ts'
import { applyChanges } from './changes.ts'

/** Aplica unos cambios y avisa, con la opción de volver todo a como estaba. */
export function applyWithUndo(userId: string, changes: Change[], before: Before, text: string) {
  applyChanges(userId, changes).catch(warnRejected)
  showNotice({
    text,
    action: {
      label: 'Deshacer',
      run: () => applyChanges(userId, undoing(changes, before)).catch(warnRejected),
    },
  })
}
