import type { SavedMovement } from '../movements/store.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { Amount } from '../shared/Amount.tsx'
import styles from './Pending.module.css'

type PendingProps = { movements: SavedMovement[]; recurring: SavedRecurring[] }

/** Lo previsto para el mes, en el orden definido en Fijos. */
export function Pending({ movements, recurring }: PendingProps) {
  const position = ({ recurringId }: SavedMovement) => {
    const index = recurring.findIndex(({ id }) => id === recurringId)
    // Los de un fijo que ya no existe van al final.
    return index < 0 ? recurring.length : index
  }
  const pending = movements
    .filter(({ status }) => status === 'pending')
    .sort((a, b) => position(a) - position(b))

  if (pending.length === 0) return null
  return (
    <section className={styles.section}>
      <h2>Pendientes</h2>
      <ul className={styles.list}>
        {pending.map((movement) => (
          <li key={movement.id}>
            <Item movement={movement} recurring={recurring} />
          </li>
        ))}
      </ul>
    </section>
  )
}

function Item({ movement, recurring }: { movement: SavedMovement; recurring: SavedRecurring[] }) {
  const { kind, cents, note, date, recurringId } = movement
  const hasDueDay = recurring.some(({ id, day }) => id === recurringId && day !== null)

  return (
    <p className={styles.item}>
      {note}
      <span className={styles.details}>
        <Amount cents={cents} sign={kind === 'expense' ? '−' : '+'} />
        {hasDueDay && ` · día ${Number(date.slice(8))}`}
      </span>
    </p>
  )
}
