import { type Rate, rateOn } from '../market/market.ts'
import { useMarket } from '../market/useMarket.ts'
import { Amount } from '../shared/Amount.tsx'
import buttons from '../shared/buttons.module.css'
import { type Day, isDay } from '../shared/dates.ts'
import { MoneyField } from '../shared/fields.tsx'
import { moneyToText, parseMoney } from '../shared/money.ts'
import styles from './Plans.module.css'

type DollarFieldProps = {
  label: string
  value: string
  onChange: (value: string) => void
  /** Los pesos por los que se cambian. */
  cents: number | null
  date: Day
  /** Al comprar vale el precio de venta del blue, y al vender el de compra. */
  isBuying: boolean
  problem?: string | undefined
}

/** Cuántos dólares, con el blue de ese día para completarlo o para notar un número mal escrito. */
export function DollarField(props: DollarFieldProps) {
  const { label, value, onChange, cents, date, isBuying, problem } = props
  const market = useMarket()
  const rate = market && isDay(date) ? rateOn(market, date) : undefined
  const blue = rate && priceOf(rate, isBuying)
  const usd = parseMoney(value)
  // En dólares enteros, como los billetes.
  const suggested = cents && blue ? Math.round(cents / blue) * 100 : 0

  return (
    <div>
      <MoneyField label={label} value={value} onChange={onChange} problem={problem ?? ''} />
      {cents && usd ? (
        <p className={styles.hint}>
          Cada dólar a <Amount cents={Math.round((cents / usd) * 100)} />.
          {blue && (
            <>
              {' '}
              El blue estaba a <Amount cents={blue} />.
            </>
          )}
        </p>
      ) : (
        !value.trim() &&
        suggested > 0 && (
          <button
            type="button"
            className={buttons.plain}
            onClick={() => onChange(moneyToText(suggested))}
          >
            Usar <Amount cents={suggested} currency="USD" />, según el blue
          </button>
        )
      )}
    </div>
  )
}

const priceOf = ({ sell, buy }: Rate, isBuying: boolean) => (isBuying ? sell : buy)
