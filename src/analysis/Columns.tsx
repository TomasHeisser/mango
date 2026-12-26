import { Amount } from '../shared/Amount.tsx'
import { addMonths, formatMonth, type Month, monthNameOf, monthOf, today } from '../shared/dates.ts'
import type { Currency } from '../shared/money.ts'
import styles from './Analysis.module.css'
import { type Spending, totalOf } from './spending.ts'
import { useParam } from './useUnit.ts'

const SHOWN = 12

type ColumnsProps = { spending: Spending; selected: Month; currency: Currency }

/** El gasto de un año, mes a mes. Al tocar uno se lo compara. */
export function Columns({ spending, selected, currency }: ColumnsProps) {
  const [, select] = useParam('mes')
  const now = monthOf(today())
  // El año termina hoy, así las columnas no se corren al tocarlas, salvo para llegar más atrás.
  const last = selected > now || selected <= addMonths(now, -SHOWN) ? selected : now
  const months = Array.from({ length: SHOWN }, (_, index) => addMonths(last, index - SHOWN + 1))
  const totals = months.map((month) => ({ month, cents: totalOf(spending, month) }))
  const max = Math.max(...totals.map(({ cents }) => cents))
  if (max === 0) return null

  return (
    <section>
      <h2>Últimos {SHOWN} meses</h2>
      <div className={styles.year}>
        {/* El número de la columna elegida, para no tener que calcularlo a ojo. */}
        <p className={styles.chosen}>
          {formatMonth(selected)}
          {selected === now && ', hasta hoy'}
          <strong>
            <Amount cents={totalOf(spending, selected)} currency={currency} isPrivate />
          </strong>
        </p>
        <div className={styles.columns}>
          {totals.map(({ month, cents }) => (
            <button
              key={month}
              type="button"
              className={styles.column}
              aria-pressed={month === selected}
              onClick={() => select(month)}
            >
              <span className={styles.plot} aria-hidden="true">
                <span className={styles.fill} style={{ height: `${(cents / max) * 100}%` }} />
              </span>
              <span aria-hidden="true">{monthNameOf(month).charAt(0).toUpperCase()}</span>
              <span className="visually-hidden">
                {formatMonth(month)}: <Amount cents={cents} currency={currency} isPrivate />
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  )
}
