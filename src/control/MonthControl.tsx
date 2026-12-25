import { Link } from 'react-router'
import { fromHere } from '../navigation/BackLink.tsx'
import { formatShortDay, type Month, monthNameOf } from '../shared/dates.ts'
import styles from './Control.module.css'
import { Difference } from './Difference.tsx'
import type { Control } from './useControl.ts'

type MonthControlProps = { control: Control; month: Month }

/** El último control y el acceso a hacer otro, en el mes que está abierto. */
export function MonthControl({ control, month }: MonthControlProps) {
  const { check } = control
  if (month < control.month) return null
  if (month > control.month) {
    return (
      <p className={styles.hint}>
        El saldo es provisorio hasta cerrar{' '}
        <Link to={`/?mes=${control.month}`}>{monthNameOf(control.month)}</Link>.
      </p>
    )
  }
  return (
    <section className={styles.card}>
      <div>
        <h2>Control</h2>
        <p className={styles.hint}>
          {!check && 'Compará lo que tenés con lo que anotaste.'}
          {check && formatShortDay(check.date)}
          {check && check.difference !== null && (
            <>
              {': '}
              <Difference cents={check.difference} />
            </>
          )}
        </p>
      </div>
      <Link to="/control" state={fromHere} className={`${styles.outlined} pressable`}>
        Controlar
      </Link>
    </section>
  )
}
