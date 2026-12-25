import { Amount } from '../shared/Amount.tsx'
import styles from './Plans.module.css'
import type { Plan } from './plans.ts'

/** Cuánto falta, con palabras y con una barra. */
export function PlanProgress({ plan, paid }: { plan: Plan; paid: number }) {
  const { total, currency } = plan
  return (
    <>
      <span className={styles.progressText}>
        Pagaste <Amount cents={paid} currency={currency} /> de{' '}
        <Amount cents={total} currency={currency} />
      </span>
      <progress
        className={styles.progress}
        value={Math.min(paid, total)}
        max={total}
        aria-hidden="true"
      />
    </>
  )
}
