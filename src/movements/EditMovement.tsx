import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { useSelectedMonth } from '../month/MonthPicker.tsx'
import { Page } from '../navigation/Page.tsx'
import { type Day, monthOf } from '../shared/dates.ts'
import { showNotice, warnRejected } from '../shared/notices.ts'
import styles from './EditMovement.module.css'
import { MovementForm } from './MovementForm.tsx'
import type { Movement } from './movement.ts'
import { deleteMovement, restoreMovement, type SavedMovement, updateMovement } from './store.ts'
import { useMonth } from './useMonth.ts'

export function EditMovement({ userId }: { userId: string }) {
  const { id } = useParams()
  const month = useSelectedMonth()
  const { movements } = useMonth(userId, month)
  const categories = useCategories(userId)
  const navigate = useNavigate()
  const { state } = useLocation()

  /** Vuelve al lugar de la lista donde se estaba. Si cambió de mes, va al mes nuevo. */
  function leave(date: Day) {
    if (state?.isResult || (state?.cameFromApp && monthOf(date) === month)) navigate(-1)
    else navigate(`/movimientos?mes=${monthOf(date)}`)
  }

  function save(movement: Movement) {
    if (id) updateMovement(userId, id, movement).catch(warnRejected)
    showNotice({ text: 'Cambios guardados' })
    leave(movement.date)
  }

  function remove(saved: SavedMovement) {
    deleteMovement(userId, saved.id).catch(warnRejected)
    showNotice({
      text: saved.kind === 'expense' ? 'Gasto borrado' : 'Ingreso borrado',
      action: {
        label: 'Deshacer',
        run: () => restoreMovement(userId, saved).catch(warnRejected),
      },
    })
    leave(saved.date)
  }

  /** Un fijo no se borra del mes: se omite, para no volver a ofrecerlo. */
  function skip(saved: SavedMovement) {
    updateMovement(userId, saved.id, { status: 'skipped' }).catch(warnRejected)
    showNotice({
      text: `${saved.note || 'Fijo'} omitido en este mes`,
      action: {
        label: 'Deshacer',
        run: () => updateMovement(userId, saved.id, { status: saved.status }).catch(warnRejected),
      },
    })
    leave(saved.date)
  }

  let content = null
  if (movements === 'error' || categories === 'error') {
    content = <p>No pudimos leer este movimiento. Cerrá Mango y volvé a abrirlo.</p>
  } else if (movements && categories) {
    const saved =
      movements === 'offline' ? undefined : movements.find((movement) => movement.id === id)
    content = saved ? (
      <>
        <MovementForm
          categories={categories}
          defaultDate={saved.date}
          initial={saved}
          onSave={save}
        />
        {saved.origin && <p className={styles.origin}>De la planilla: {saved.origin}</p>}
        <button
          type="button"
          className={styles.remove}
          onClick={() => (saved.recurringId ? skip(saved) : remove(saved))}
        >
          {saved.recurringId ? 'Omitir este mes' : 'Borrar'}
        </button>
      </>
    ) : (
      <p>
        Este movimiento ya no está. <Link to="/movimientos">Ver los movimientos</Link>
      </p>
    )
  }

  return (
    <Page title="Editar movimiento" back={`/movimientos?mes=${month}`}>
      {content}
    </Page>
  )
}
