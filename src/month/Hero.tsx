import { IconChevronDown } from '@tabler/icons-react'
import { type CSSProperties, type ReactNode, useId } from 'react'
import { Link } from 'react-router'
import { useBalances } from '../control/Balances.tsx'
import { balanceOf, type Closing } from '../control/closing.ts'
import { Difference } from '../control/Difference.tsx'
import type { Control } from '../control/useControl.ts'
import type { Kind } from '../movements/movement.ts'
import { filtersForKind } from '../movements/search.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Amount } from '../shared/Amount.tsx'
import { type Day, formatNearDay, type Month, today } from '../shared/dates.ts'
import { HideButton } from '../shared/HideButton.tsx'
import hero from '../shared/hero.module.css'
import { useHiddenAmounts } from '../shared/hiddenAmounts.ts'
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

/** Lo que hay de verdad, si se escribieron los saldos. */
type Real = { cents: number; difference: number; date: Day | undefined; isFirst: boolean }

/** El de un mes que se puede controlar: lo principal es cuánto hay, y debajo, cuánto debería haber. */
export function LiveHero(props: HeroProps & { control: Control; onControl: () => void }) {
  const { control, onControl, opening = 0, summary } = props
  const { account, isFirst, date } = useBalances(control, { acceptsOld: true })
  const real = account && {
    // Desde lo que debería haber, así también da bien en un mes nuevo con el anterior sin cerrar.
    cents: isFirst ? account.real : opening + summary.net + account.difference,
    difference: account.difference,
    date,
    isFirst,
  }
  return <Hero {...props} real={real} onControl={onControl} />
}

/** Lo primero que se ve: un número, contra qué se compara y de dónde sale. */
export function Hero(props: HeroProps & { real?: Real | undefined; onControl?: () => void }) {
  const { month, summary, opening, closing, real, onControl } = props
  const balance = closing ? balanceOf(closing) : (opening ?? 0) + summary.net
  const isOld = real?.date !== undefined && real.date < today()
  return (
    <div className={hero.hero}>
      <div className={hero.corner}>
        <HideButton />
      </div>
      <dl className={styles.main}>
        <dt className={hero.title}>
          {real
            ? 'Tenés'
            : closing
              ? 'Cerró con'
              : opening === undefined
                ? 'Neto del mes'
                : 'Deberías tener'}
          {/* Los saldos se escriben a mano: si son de otro día, el número no es el de ahora. */}
          {real?.date && isOld && (
            <span className={styles.asOf}>, al {formatNearDay(real.date)}</span>
          )}
        </dt>
        <dd
          className={hero.number}
          style={{ '--length': formatMoney(real?.cents ?? balance).length } as CSSProperties}
        >
          <RollingAmount
            cents={real?.cents ?? balance}
            of={real ? `real-${month}` : `balance-${month}`}
          />
        </dd>
      </dl>
      {onControl && (
        <Compare onClick={onControl}>
          {real && !real.isFirst ? (
            <>
              <span className={styles.expected}>
                Deberías tener{' '}
                <strong>
                  <RollingAmount cents={balance} of={`balance-${month}`} />
                </strong>
              </span>
              <Verdict cents={real.difference} />
            </>
          ) : (
            !real && 'Anotá cuánto tenés'
          )}
        </Compare>
      )}
      <dl className={styles.flow}>
        {/* En un mes que se controla está en la tarjeta del control. */}
        {!onControl && opening !== undefined && (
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

/** Contra qué se compara. Al tocarlo se baja al control, que es donde se corrige. */
function Compare({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  const isHidden = useHiddenAmounts()
  if (!children) return null
  // Con los saldos ocultos el control tampoco está.
  if (isHidden) return <p className={styles.compare}>{children}</p>
  return (
    <button type="button" className={styles.compare} onClick={onClick}>
      <span>{children}</span>
      <span className="visually-hidden">. Ir al control</span>
      <IconChevronDown aria-hidden="true" size={18} />
    </button>
  )
}

function Verdict({ cents }: { cents: number }) {
  if (useHiddenAmounts()) return null
  return (
    <span className={styles.verdict} data-even={cents === 0 || undefined}>
      <Difference cents={cents} />
    </span>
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
