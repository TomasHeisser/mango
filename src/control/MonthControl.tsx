import { Link } from 'react-router'
import { applyWithUndo } from '../data/withUndo.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import {
  type Day,
  dayIn,
  formatMonth,
  formatShortDay,
  type Month,
  monthNameOf,
  today,
} from '../shared/dates.ts'
import styles from './Control.module.css'
import { differenceOf, lastClosing } from './closing.ts'
import { Difference } from './Difference.tsx'
import { type Locks, setLocked } from './locks.ts'
import type { Control } from './useControl.ts'

/** El cierre se ofrece recién sobre el final: antes, sería fácil cerrar el mes sin querer. */
const canClose = (month: Month, now: Day) => now >= dayIn(month, 25)

type MonthControlProps = {
  userId: string
  control: Control
  locks: Locks
  month: Month
  /** El neto actual del mes. */
  net: number
}

/** El control del mes: hacerlo si está abierto, o cómo cerró. */
export function MonthControl({ userId, control, locks, month, net }: MonthControlProps) {
  const { check } = control
  if (month < control.month) {
    return <Closed userId={userId} control={control} locks={locks} month={month} net={net} />
  }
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
      {canClose(month, today()) && (
        <Link to="/cerrar" state={fromHere} className={`${styles.outlined} pressable`}>
          Cerrar {monthNameOf(month)}
        </Link>
      )}
    </section>
  )
}

function Closed({ userId, control, locks, month, net }: MonthControlProps) {
  const { closings } = control
  const closing = closings.find(({ id }) => id === month)
  // De los meses anteriores al primer control no hay con qué comparar.
  const difference = closing && differenceOf(closing, net)
  const isLocked = locks.isLocked(month)

  function reopen() {
    applyWithUndo(
      userId,
      [{ in: 'closings', id: month, data: null }],
      { closings },
      `${formatMonth(month)} está abierto de nuevo`,
    )
  }

  return (
    <section className={styles.card}>
      <div>
        <h2>Mes cerrado</h2>
        <p className={styles.hint}>
          {difference === undefined ? (
            'Es anterior a tu primer control.'
          ) : difference === 0 ? (
            'Está todo identificado.'
          ) : (
            <>
              Sin identificar: <Difference cents={difference} />
            </>
          )}
          {!isLocked && ' Podés corregirlo hasta que cierres Mango.'}
        </p>
      </div>
      <button type="button" className={styles.outlined} onClick={() => setLocked(month, !isLocked)}>
        {isLocked ? 'Corregir' : 'Bloquear'}
      </button>
      {lastClosing(closings)?.id === month && (
        <button type="button" className={styles.outlined} onClick={reopen}>
          Volver a abrir
        </button>
      )}
    </section>
  )
}
