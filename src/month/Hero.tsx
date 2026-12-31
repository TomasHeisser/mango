import { type CSSProperties, useId } from 'react'
import { Link } from 'react-router'
import { balanceOf, type Closing } from '../control/closing.ts'
import type { Kind } from '../movements/movement.ts'
import { filtersForKind } from '../movements/search.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Amount } from '../shared/Amount.tsx'
import type { Month } from '../shared/dates.ts'
import { HideButton } from '../shared/HideButton.tsx'
import hero from '../shared/hero.module.css'
import { formatMoney } from '../shared/money.ts'
import { RollingAmount } from '../shared/RollingAmount.tsx'
import styles from './Hero.module.css'
import type { Summary } from './summary.ts'

type HeroProps = {
  month: Month
  summary: Summary
  /** Con cuánto empezó el mes. Sin ningún cierre anterior no se sabe. */
  opening: number | undefined
  /** Con qué cerró, si ya está cerrado. */
  closing?: Closing | undefined
}

/** Lo primero que se ve: un número y de dónde sale. */
export function Hero({ month, summary, opening, closing }: HeroProps) {
  const balance = closing ? balanceOf(closing) : (opening ?? 0) + summary.net
  return (
    <div className={hero.hero}>
      <div className={hero.corner}>
        <HideButton />
      </div>
      <dl className={styles.main}>
        <dt className={hero.title}>
          {closing ? 'Cerró con' : opening === undefined ? 'Neto del mes' : 'Deberías tener'}
        </dt>
        <dd
          className={hero.number}
          style={{ '--length': formatMoney(balance).length } as CSSProperties}
        >
          <RollingAmount cents={balance} of={month} />
        </dd>
      </dl>
      <dl className={styles.flow}>
        {opening !== undefined && (
          <div>
            <dt>Empezó con</dt>
            <dd>
              <Amount cents={opening} isPrivate />
            </dd>
          </div>
        )}
        <Total month={month} kind="income" cents={summary.income} />
        <Total month={month} kind="expense" cents={summary.expenses} />
      </dl>
    </div>
  )
}

type TotalProps = { month: Month; kind: Kind; cents: number }

/** Lo que entró o salió. Al tocarlo se ven los movimientos que lo suman. */
function Total({ month, kind, cents }: TotalProps) {
  const id = useId()
  return (
    <div className={cents > 0 ? styles.total : undefined}>
      <dt id={`${id}-name`}>{kind === 'income' ? 'Entró' : 'Salió'}</dt>
      <dd>
        {cents === 0 ? (
          <Amount cents={0} isPrivate />
        ) : (
          <Link
            id={`${id}-link`}
            aria-labelledby={`${id}-name ${id}-link`}
            to="/movimientos/buscar"
            state={{ ...fromHere, filters: filtersForKind(month, kind) }}
          >
            <Amount cents={cents} isPrivate />
          </Link>
        )}
      </dd>
    </div>
  )
}
