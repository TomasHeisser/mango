import type { CSSProperties } from 'react'
import styles from './Amount.module.css'
import { useHiddenAmounts } from './hiddenAmounts.ts'
import { type Currency, formatMoney } from './money.ts'

type AmountProps = {
  cents: number
  /** Lo que va antes del monto para distinguir un gasto de un ingreso. */
  sign?: '+' | '−'
  currency?: Currency
  /** El saldo, los ingresos y los gastos se pueden ocultar. El detalle queda siempre a la vista. */
  isPrivate?: boolean
}

/** Todo monto se muestra con este componente. */
export function Amount({ cents, sign, currency = 'ARS', isPrivate = false }: AmountProps) {
  const isHidden = useHiddenAmounts() && isPrivate
  // Siempre la misma cantidad de puntos: el largo o el signo también darían información.
  if (isHidden) {
    return (
      <>
        <span aria-hidden="true">{currency === 'USD' && 'US'}$ ••••</span>
        <span className="visually-hidden">Monto oculto</span>
      </>
    )
  }
  const text = `${sign ?? ''}${formatMoney(cents, currency)}`
  return (
    <span className={styles.amount} style={{ '--length': text.length } as CSSProperties}>
      {text}
    </span>
  )
}
