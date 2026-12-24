import { Link } from 'react-router'
import { addMovements, type SavedMovement } from '../movements/store.ts'
import { missingIn, pendingId, type SavedRecurring, toPending } from '../recurring/recurring.ts'
import { formatMonth, type Month } from '../shared/dates.ts'
import { showNotice } from '../shared/notices.ts'
import styles from './OpenMonth.module.css'

type OpenMonthProps = {
  userId: string
  month: Month
  movements: SavedMovement[]
  recurring: SavedRecurring[]
}

/** Ofrece copiar al mes los fijos que corresponden y todavía no están. */
export function OpenMonth({ userId, month, movements, recurring }: OpenMonthProps) {
  const missing = missingIn(month, recurring, movements)

  if (recurring.length === 0) {
    return (
      <p className={styles.hint}>
        ¿Pagás o cobrás algo todos los meses? <Link to="/ajustes/fijos">Agregá tus fijos</Link>
      </p>
    )
  }
  if (missing.length === 0) return null

  const isOpen = movements.some(({ recurringId }) => recurringId)
  const name = formatMonth(month).split(' ')[0]?.toLowerCase()

  function open() {
    addMovements(
      userId,
      new Map(missing.map((item) => [pendingId(item, month), toPending(item, month)])),
    ).catch(() =>
      showNotice({
        text: 'No se pudieron agregar los fijos. Puede que otro dispositivo ya los haya agregado.',
        isError: true,
      }),
    )
  }

  return (
    <section className={styles.card}>
      <h3>{isOpen ? 'Hay fijos que no están en este mes' : 'Todavía no abriste este mes'}</h3>
      <p>{missing.map((item) => item.name).join(', ')}.</p>
      <button type="button" className={styles.open} onClick={open}>
        {isOpen ? 'Agregar como pendientes' : `Abrir ${name}`}
      </button>
    </section>
  )
}
