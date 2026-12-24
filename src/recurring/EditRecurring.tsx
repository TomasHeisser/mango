import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { Page } from '../navigation/Page.tsx'
import { showNotice, warnRejected } from '../shared/notices.ts'
import styles from './EditRecurring.module.css'
import { offerToUpdatePending } from './offerToUpdatePending.ts'
import { RecurringForm } from './RecurringForm.tsx'
import type { Recurring, SavedRecurring } from './recurring.ts'
import { addRecurring, deleteRecurring, restoreRecurring, updateRecurring } from './store.ts'
import { useRecurring } from './useRecurring.ts'

const LIST = '/ajustes/fijos'

/** Agrega un fijo, o cambia el que indica la dirección. */
export function EditRecurring({ userId }: { userId: string }) {
  const { id } = useParams()
  const recurring = useRecurring(userId)
  const categories = useCategories(userId)
  const navigate = useNavigate()
  const { state } = useLocation()

  /** Vuelve al lugar de la lista donde se estaba. */
  function leave() {
    if (state?.cameFromApp) navigate(-1)
    else navigate(LIST)
  }

  function save(next: Recurring) {
    const saving = id ? updateRecurring(userId, id, next) : addRecurring(userId, next)
    saving.catch(warnRejected)
    showNotice({ text: 'Fijo guardado' })
    // Si no se pudo averiguar, el fijo ya quedó guardado y el pendiente se puede ajustar a mano.
    if (id) offerToUpdatePending(userId, { ...next, id }).catch(() => {})
    leave()
  }

  function setPaused(saved: SavedRecurring, paused: boolean) {
    updateRecurring(userId, saved.id, { paused }).catch(warnRejected)
    showNotice({
      text: paused ? `${saved.name} en pausa` : `${saved.name} ya no está en pausa`,
      action: {
        label: 'Deshacer',
        run: () => updateRecurring(userId, saved.id, { paused: !paused }).catch(warnRejected),
      },
    })
    leave()
  }

  function remove(saved: SavedRecurring) {
    deleteRecurring(userId, saved.id).catch(warnRejected)
    showNotice({
      text: `${saved.name} dado de baja`,
      action: {
        label: 'Deshacer',
        run: () => restoreRecurring(userId, saved).catch(warnRejected),
      },
    })
    leave()
  }

  let content = null
  if (recurring === 'error' || categories === 'error') {
    content = <p>No pudimos leer tus fijos. Cerrá Mango y volvé a abrirlo.</p>
  } else if (recurring && categories) {
    const saved = recurring.find((item) => item.id === id)
    content =
      id && !saved ? (
        <p>
          Este fijo ya no está. <Link to={LIST}>Ver los fijos</Link>
        </p>
      ) : (
        <>
          <RecurringForm
            categories={categories}
            initial={saved}
            order={Math.max(-1, ...recurring.map(({ order }) => order)) + 1}
            onSave={save}
          />
          {saved && (
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.pause}
                onClick={() => setPaused(saved, !saved.paused)}
              >
                {saved.paused ? 'Reanudar' : 'Pausar'}
              </button>
              <button type="button" className={styles.remove} onClick={() => remove(saved)}>
                Dar de baja
              </button>
            </div>
          )}
        </>
      )
  }

  return (
    <Page title={id ? 'Editar fijo' : 'Nuevo fijo'} back={LIST}>
      {content}
    </Page>
  )
}
