import { IconChevronRight } from '@tabler/icons-react'
import { type CSSProperties, useId } from 'react'
import { Link } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { balanceOf, type Closing, openingOf } from '../control/closing.ts'
import { LiveBalances } from '../control/LiveBalances.tsx'
import { useLocks } from '../control/locks.ts'
import { type Control, useControl } from '../control/useControl.ts'
import { MonthStatus } from '../movements/MonthStatus.tsx'
import type { Kind } from '../movements/movement.ts'
import { filtersForKind } from '../movements/search.ts'
import type { SavedMovement } from '../movements/store.ts'
import { useMonth } from '../movements/useMonth.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { useRecurring } from '../recurring/useRecurring.ts'
import { Amount } from '../shared/Amount.tsx'
import { type Month, monthOf, today } from '../shared/dates.ts'
import { HideButton } from '../shared/HideButton.tsx'
import hero from '../shared/hero.module.css'
import { formatMoney } from '../shared/money.ts'
import { RollingAmount } from '../shared/RollingAmount.tsx'
import { Accounts } from './Accounts.tsx'
import { ByGroup } from './ByGroup.tsx'
import styles from './MonthPage.module.css'
import { MonthPicker, useSelectedMonth } from './MonthPicker.tsx'
import { OpenMonth } from './OpenMonth.tsx'
import { Pending } from './Pending.tsx'
import { type Summary, summarize } from './summary.ts'

/** Siempre la misma, para no volver a calcular lo que depende de ella. */
const NONE: never[] = []

export function MonthPage({ userId }: { userId: string }) {
  const selected = useSelectedMonth()
  const { month, movements } = useMonth(userId, selected)
  const categories = useCategories(userId)
  const recurring = useRecurring(userId)
  const control = useControl(userId)
  const locks = useLocks(userId)
  // Sin conexión también se puede abrir un mes: si ya estaba abierto, el servidor no lo repite.
  const list: SavedMovement[] | undefined =
    movements === 'offline' ? [] : Array.isArray(movements) ? movements : undefined
  const summary = summarize(list ?? [])

  return (
    <Page title="Mes" lead={<MonthPicker selected={selected} shown={month} />}>
      {list && Array.isArray(recurring) && locks && !locks.isLocked(month) && (
        <OpenMonth userId={userId} month={month} movements={list} recurring={recurring} />
      )}
      {/* Sin la cuenta central se muestra igual el mes: solo falta el saldo. */}
      {list &&
      Array.isArray(categories) &&
      control &&
      locks &&
      hasSomething(list, month, control) ? (
        <div className={styles.page}>
          <div className={styles.areas}>
            <div className={styles.now}>
              {/* Con otra clave, al cambiar de mes no gira: es otro saldo, no uno que cambió. Es distinta
                de la de los pendientes: si se repitiera, quedaría la tarjeta del mes anterior. */}
              <Figures
                key={`balance-${month}`}
                month={month}
                summary={summary}
                {...balanceIn(month, control)}
              />
              {/* Es la misma plata: si falta cerrar el mes anterior, se escribe en cualquiera de los dos. */}
              {control !== 'error' && isCounted(month, control) && (
                <LiveBalances userId={userId} control={control} />
              )}
              {list.length === 0 && (movements === 'offline' || !isClosed(month, control)) && (
                <MonthStatus movements={movements} />
              )}
            </div>
            <Pending
              key={`pending-${month}`}
              userId={userId}
              movements={list.map((movement) => ({
                ...movement,
                // Para reconocerlo en la lista aunque no tenga descripción.
                note: movement.note || nameOf(categories, movement.categoryId),
              }))}
              categories={categories}
              month={month}
              recurring={Array.isArray(recurring) ? recurring : NONE}
              debts={control === 'error' ? NONE : control.debts}
              closings={locks.closings}
              isLocked={locks.isLocked(month)}
            />
            <ByGroup month={month} summary={summary} categories={categories} />
            <div className={styles.later}>
              <Accounts
                userId={userId}
                control={control}
                locks={locks}
                month={month}
                net={summary.net}
              />
            </div>
          </div>
        </div>
      ) : (
        <MonthStatus movements={categories === 'error' ? 'error' : movements} />
      )}
    </Page>
  )
}

const isClosed = (month: Month, control: Control | 'error') =>
  control !== 'error' && control.closings.some(({ id }) => id === month)

/**
 * Un mes abierto se puede controlar aunque todavía no tenga movimientos. Uno cerrado siempre muestra con
 * cuánto cerró: el punto de partida no tiene ninguno.
 */
const hasSomething = (list: SavedMovement[], month: Month, control: Control | 'error') =>
  list.length > 0 ||
  isClosed(month, control) ||
  (control !== 'error' && month === control.month && control.closings.length > 0)

/** Los saldos son los de hoy: van en el mes actual y en el que falte cerrar. */
const isCounted = (month: Month, control: Control) =>
  month === control.month || (month > control.month && month === monthOf(today()))

function balanceIn(month: Month, control: Control | 'error') {
  if (control === 'error') return { opening: undefined }
  const { closings, movements } = control
  const closing = closings.find(({ id }) => id === month)
  if (closing) return { opening: closing.opening, closing }
  return { opening: openingOf(month, closings, movements)?.cents }
}

type FiguresProps = {
  month: Month
  summary: Summary
  /** Con cuánto empezó el mes. Sin ningún cierre anterior no se sabe. */
  opening: number | undefined
  /** Con qué cerró, si ya está cerrado. */
  closing?: Closing
}

/** El balance, y de dónde sale. */
function Figures({ month, summary, opening, closing }: FiguresProps) {
  const { income, expenses, net, toPay, toCollect, estimate } = summary
  const start = opening ?? 0
  const balance = closing ? balanceOf(closing) : start + net
  return (
    <div className={hero.hero}>
      <div className={hero.corner}>
        <HideButton />
      </div>
      <dl className={styles.figures}>
        <div className={styles.balance}>
          <dt className={hero.title}>
            {closing ? 'Cerró con' : opening === undefined ? 'Neto del mes' : 'Deberías tener'}
          </dt>
          <dd
            className={hero.number}
            style={{ '--length': formatMoney(balance).length } as CSSProperties}
          >
            <RollingAmount cents={balance} of={month} />
          </dd>
        </div>
        {opening !== undefined && (
          <div>
            <dt>Del mes anterior</dt>
            <dd>
              <Amount cents={opening} isPrivate />
            </dd>
          </div>
        )}
        <Total month={month} kind="income" cents={income} />
        <Total month={month} kind="expense" cents={expenses} />
        {(toPay > 0 || toCollect > 0) && (
          <div>
            <dt>Estimado a fin de mes</dt>
            <dd>
              <Amount cents={start + estimate} isPrivate />
            </dd>
          </div>
        )}
      </dl>
    </div>
  )
}

type TotalProps = { month: Month; kind: Kind; cents: number }

/** Lo que entró o salió. Al tocarlo se ven los movimientos que lo suman. */
function Total({ month, kind, cents }: TotalProps) {
  const id = useId()
  const isIncome = kind === 'income'
  return (
    <div className={cents > 0 ? styles.total : undefined}>
      <dt id={`${id}-name`}>{isIncome ? 'Ingresos' : 'Gastos'}</dt>
      <dd className={isIncome ? styles.income : undefined}>
        {cents === 0 ? (
          <Amount cents={0} isPrivate />
        ) : (
          <Link
            id={`${id}-link`}
            aria-labelledby={`${id}-name ${id}-link`}
            to="/movimientos/buscar"
            state={{ ...fromHere, filters: filtersForKind(month, kind) }}
          >
            <Amount cents={cents} sign={isIncome ? '+' : '−'} isPrivate />
            <IconChevronRight aria-hidden="true" size={16} />
          </Link>
        )}
      </dd>
    </div>
  )
}

const nameOf = (categories: Category[], id: string) =>
  categories.find((category) => category.id === id)?.name ?? 'Sin categoría'
