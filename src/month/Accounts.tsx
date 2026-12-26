import type { Locks } from '../control/locks.ts'
import { MonthControl, OpenControl } from '../control/MonthControl.tsx'
import type { Control } from '../control/useControl.ts'
import { PlansRow } from '../plans/PlansRow.tsx'
import { type Month, monthOf, today } from '../shared/dates.ts'
import styles from './MonthPage.module.css'

type AccountsProps = {
  userId: string
  control: Control | 'error'
  locks: Locks
  month: Month
  /** El neto actual del mes. */
  net: number
}

/** Lo que se mira de vez en cuando: el control, el cierre y lo que dura más de un mes. */
export function Accounts({ userId, control, locks, month, net }: AccountsProps) {
  const isOpen = control !== 'error' && month === control.month
  return (
    <>
      {control !== 'error' && !isOpen && (
        <MonthControl userId={userId} control={control} locks={locks} month={month} net={net} />
      )}
      <section className={styles.accounts}>
        <h2>Cierre y planes</h2>
        <ul className={styles.list}>
          {isOpen && <OpenControl month={month} check={control.check} />}
          {month === monthOf(today()) && <PlansRow userId={userId} />}
        </ul>
      </section>
    </>
  )
}
