import { Link } from 'react-router'
import { CategoryBadge } from '../categories/CategoryBadge.tsx'
import type { Category } from '../categories/category.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Amount } from '../shared/Amount.tsx'
import { formatShortDay, monthOf } from '../shared/dates.ts'
import styles from './MovementsPage.module.css'
import { purchaseDetails } from './movement.ts'
import type { SavedMovement } from './store.ts'

type MovementRowProps = {
  movement: SavedMovement
  category: Category | undefined
  /** Los nombres de sus etiquetas. */
  tags?: string[]
  /** En los resultados se ve la fecha, y al terminar de corregirlo se vuelve a la búsqueda. */
  isResult?: boolean
}

export function MovementRow({ movement, category, tags = [], isResult = false }: MovementRowProps) {
  const { id, kind, cents, date, note, method, status, unsynced } = movement
  const name = category?.name ?? 'Sin categoría'
  const details = [
    isResult && formatShortDay(date),
    note && name,
    method === 'cash' && 'Efectivo',
    ...purchaseDetails(movement),
    ...tags,
    status === 'pending' && 'Pendiente',
    unsynced && 'Sin sincronizar',
  ].filter(Boolean)

  return (
    <Link
      to={`/movimientos/${id}?mes=${monthOf(date)}`}
      state={{ ...fromHere, isResult }}
      className={`${styles.row} pressable-row`}
    >
      <CategoryBadge category={category} />
      <span className={styles.content}>
        <span className={styles.name}>{note || name}</span>
        <span className={styles.amount} data-kind={kind}>
          <Amount cents={cents} sign={kind === 'expense' ? '−' : '+'} />
        </span>
        {details.length > 0 && <span className={styles.details}>{details.join(' · ')}</span>}
      </span>
    </Link>
  )
}
