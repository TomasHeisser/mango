import { Link } from 'react-router'
import { applyWithUndo } from '../data/withUndo.ts'
import { LinkRow } from '../navigation/LinkRow.tsx'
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
import { type Check, differenceOf, lastClosing } from './closing.ts'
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

/** Hacer el control del mes abierto y, sobre el final, cerrarlo. */
export function OpenControl({ month, check }: { month: Month; check: Check | null }) {
  return (
    <>
      <LinkRow to="/control" name="Controlar">
        {check ? formatShortDay(check.date) : '¿Coincide con lo que tenés?'}
        {check && check.difference !== null && (
          <>
            {': '}
            <Difference cents={check.difference} />
          </>
        )}
      </LinkRow>
      {canClose(month, today()) && <LinkRow to="/cerrar" name={`Cerrar ${monthNameOf(month)}`} />}
    </>
  )
}

/** Cómo cerró un mes anterior al abierto, o qué falta para que el saldo de uno posterior sea firme. */
export function MonthControl({ userId, control, locks, month, net }: MonthControlProps) {
  if (month < control.month) {
    return <Closed userId={userId} control={control} locks={locks} month={month} net={net} />
  }
  return (
    <p className={styles.hint}>
      El saldo es provisorio hasta cerrar{' '}
      <Link to={`/?mes=${control.month}`}>{monthNameOf(control.month)}</Link>.
    </p>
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
