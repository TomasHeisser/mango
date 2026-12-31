import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import { Link } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { newId } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import { formatMonth } from '../shared/dates.ts'
import { Loading } from '../shared/Loading.tsx'
import styles from '../shared/ledger.module.css'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { PlanForm } from './PlanForm.tsx'
import { PlanProgress } from './PlanProgress.tsx'
import planStyles from './Plans.module.css'
import { type Plan, paidOf, type SavedPlan, savedDollars } from './plans.ts'
import { groupPurchases, type Purchase, totalOf } from './purchases.ts'
import { type Plans, usePlans, useUnpaidCredit } from './usePlans.ts'

/** Lo que se paga o se junta a lo largo de varios meses. */
export function PlansPage({ userId }: { userId: string }) {
  const all = usePlans(userId)
  const unpaid = useUnpaidCredit(userId)
  const categories = useCategories(userId)
  const [isAdding, setIsAdding] = useState(false)

  if (all === 'error' || unpaid === 'error' || categories === 'error') {
    return (
      <Page title="Planes" back="/">
        <p>No pudimos leer tus planes. Cerrá Mango y volvé a abrirlo.</p>
      </Page>
    )
  }
  if (!all || !unpaid || !categories) {
    return (
      <Page title="Planes" back="/">
        <Loading />
      </Page>
    )
  }

  const { open, done } = splitPlans(all)

  function add(plan: Plan) {
    applyChanges(userId, [{ in: 'plans', id: newId(), data: plan }]).catch(warnRejected)
    showNotice({ text: `${plan.name}: plan agregado` })
    setIsAdding(false)
  }

  return (
    <Page title="Planes" back="/">
      <div className={styles.page}>
        <ul>
          <li>
            <Link to="/planes/dolares" state={fromHere} className={`${styles.row} pressable-row`}>
              <span className={styles.name}>Dólares ahorrados</span>
              <strong>
                <Amount cents={savedDollars(all.trades, all.entries)} currency="USD" />
              </strong>
              <IconChevronRight aria-hidden="true" size={20} />
            </Link>
          </li>
        </ul>
        <section>
          <h2>Planes de pago</h2>
          {open.length === 0 && !isAdding && (
            <p className={planStyles.empty}>
              Anotá cuánto debés y andá registrando cada pago: Mango lleva la cuenta de lo que
              falta.
            </p>
          )}
          <PlanList plans={open} all={all} />
        </section>
        {isAdding ? (
          <PlanForm categories={categories} onSave={add} onCancel={() => setIsAdding(false)} />
        ) : (
          <button type="button" className={styles.add} onClick={() => setIsAdding(true)}>
            Agregar plan
          </button>
        )}
        <Card purchases={groupPurchases(unpaid)} categories={categories} />
        {done.length > 0 && (
          <section>
            <h2>Terminados</h2>
            <PlanList plans={done} all={all} />
          </section>
        )}
      </div>
    </Page>
  )
}

type CardProps = { purchases: Purchase[]; categories: Category[] }

/** Las compras con crédito sin terminar de pagar. Se pagan desde los pendientes de cada mes. */
function Card({ purchases, categories }: CardProps) {
  if (purchases.length === 0) return null
  const nameOf = (id: string) => categories.find((one) => one.id === id)?.name ?? 'Sin categoría'
  return (
    <section>
      <h2>
        Tarjeta: falta pagar <Amount cents={totalOf(purchases)} />
      </h2>
      <ul>
        {purchases.map(({ id, note, categoryId, cents, left, installments, next, last }) => (
          <li key={id}>
            <Link to={`/?mes=${next}`} state={fromHere} className={`${styles.row} pressable-row`}>
              <span className={styles.name}>
                {note || nameOf(categoryId)}
                <span className={styles.details}>
                  {installments > 1
                    ? `${left === 1 ? 'Queda 1 cuota' : `Quedan ${left} cuotas`} de ${installments}, hasta ${formatMonth(last).toLowerCase()}`
                    : `Se paga en ${formatMonth(next).toLowerCase()}`}
                </span>
              </span>
              <strong>
                <Amount cents={cents} />
              </strong>
              <IconChevronRight aria-hidden="true" size={20} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

/** Un plan completo se da por terminado solo. */
export function splitPlans({ plans, payments, entries }: Plans) {
  const isDone = (plan: SavedPlan) => paidOf(plan, payments, entries) >= plan.total
  return { open: plans.filter((plan) => !isDone(plan)), done: plans.filter(isDone) }
}

function PlanList({ plans, all }: { plans: SavedPlan[]; all: Plans }) {
  if (plans.length === 0) return null
  return (
    <ul>
      {plans.map((plan) => {
        const paid = paidOf(plan, all.payments, all.entries)
        return (
          <li key={plan.id}>
            <Link
              to={`/planes/${plan.id}`}
              state={fromHere}
              className={`${styles.row} pressable-row`}
            >
              <span className={planStyles.plan}>
                <span className={planStyles.top}>
                  <span>{plan.name}</span>
                  {paid < plan.total && (
                    <span>
                      Falta{' '}
                      <strong>
                        <Amount cents={plan.total - paid} currency={plan.currency} />
                      </strong>
                    </span>
                  )}
                </span>
                <PlanProgress plan={plan} paid={paid} />
              </span>
              <IconChevronRight aria-hidden="true" size={20} />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
