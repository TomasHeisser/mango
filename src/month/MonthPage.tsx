import { useRef } from 'react'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { openingOf } from '../control/closing.ts'
import { LiveBalances } from '../control/LiveBalances.tsx'
import { useLocks } from '../control/locks.ts'
import { type Control, useControl } from '../control/useControl.ts'
import { MonthStatus } from '../movements/MonthStatus.tsx'
import type { SavedMovement } from '../movements/store.ts'
import { useMonth } from '../movements/useMonth.ts'
import { Page } from '../navigation/Page.tsx'
import { useRecurring } from '../recurring/useRecurring.ts'
import { type Month, monthOf, today } from '../shared/dates.ts'
import { Accounts } from './Accounts.tsx'
import { ByGroup } from './ByGroup.tsx'
import { Hero, LiveHero } from './Hero.tsx'
import styles from './MonthPage.module.css'
import { MonthPicker, useSelectedMonth } from './MonthPicker.tsx'
import { OpenMonth } from './OpenMonth.tsx'
import { Pending } from './Pending.tsx'
import { summarize } from './summary.ts'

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
  const figures = control ? { month, summary, ...balanceIn(month, control) } : undefined
  const live = control && control !== 'error' && isCounted(month, control) ? control : undefined
  const controlCard = useRef<HTMLElement>(null)

  return (
    <Page title="Mes" lead={<MonthPicker selected={selected} shown={month} />}>
      {list && Array.isArray(recurring) && locks && !locks.isLocked(month) && (
        <OpenMonth userId={userId} month={month} movements={list} recurring={recurring} />
      )}
      {/* Sin la cuenta central se muestra igual el mes: solo falta el saldo. */}
      {list &&
      Array.isArray(categories) &&
      control &&
      figures &&
      locks &&
      hasSomething(list, month, control) ? (
        <div className={styles.page}>
          <div className={styles.areas}>
            <div className={styles.now}>
              {/* Con otra clave, al cambiar de mes no gira: es otro saldo, no uno que cambió. Es distinta
                de la de los pendientes: si se repitiera, quedaría la tarjeta del mes anterior. */}
              {live ? (
                <LiveHero
                  key={`balance-${month}`}
                  {...figures}
                  control={live}
                  onControl={() => {
                    if (controlCard.current) showWhere(controlCard.current)
                  }}
                />
              ) : (
                <Hero key={`balance-${month}`} {...figures} />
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
              estimate={summary.estimate + (figures.opening ?? 0)}
            />
            {/* Es la misma plata: si falta cerrar el mes anterior, se escribe en cualquiera de los dos. */}
            {live && (
              <LiveBalances
                ref={controlCard}
                userId={userId}
                control={live}
                opening={figures.opening}
              />
            )}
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

/** Baja hasta una tarjeta y la marca un instante, para que se vea a dónde se llegó. */
function showWhere(card: HTMLElement) {
  const isCalm = matchMedia('(prefers-reduced-motion: reduce)').matches
  card.scrollIntoView({ block: 'center', behavior: isCalm ? 'instant' : 'smooth' })
  card.focus({ preventScroll: true })
  const ring = `0 0 0 3px ${getComputedStyle(card).getPropertyValue('--color-brand')}`
  card.animate?.(
    [{ boxShadow: ring }, { boxShadow: ring, offset: 0.6 }, { boxShadow: '0 0 0 3px transparent' }],
    { duration: 1100, easing: 'ease' },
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
  if (control === 'error') return { opening: undefined, closing: undefined }
  const { closings, movements } = control
  const closing = closings.find(({ id }) => id === month)
  if (closing) return { opening: closing.opening, closing }
  return { opening: openingOf(month, closings, movements)?.cents }
}

const nameOf = (categories: Category[], id: string) =>
  categories.find((category) => category.id === id)?.name ?? 'Sin categoría'
