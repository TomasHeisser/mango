import { useHiddenAmounts } from './hiddenAmounts.ts'
import { type Currency, formatMoney } from './money.ts'

type AmountProps = {
  cents: number
  /** Lo que va antes del monto para distinguir un gasto de un ingreso. */
  sign?: '+' | '−'
  currency?: Currency
}

/** Todo monto se muestra con este componente, así ninguno queda a la vista al ocultarlos. */
export function Amount({ cents, sign, currency = 'ARS' }: AmountProps) {
  // Siempre la misma cantidad de puntos: el largo o el signo también darían información.
  if (useHiddenAmounts()) {
    return (
      <>
        <span aria-hidden="true">{currency === 'USD' && 'US'}$ ••••</span>
        <span className="visually-hidden">Monto oculto</span>
      </>
    )
  }
  return (
    <>
      {sign}
      {formatMoney(cents, currency)}
    </>
  )
}
