import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { newId } from '../data/change.ts'
import { applyChanges } from '../data/changes.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import styles from '../shared/ledger.module.css'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { PlanForm } from './PlanForm.tsx'
import { PlanProgress } from './PlanProgress.tsx'
import planStyles from './Plans.module.css'
import { type Plan, paidOf, type SavedPlan, savedDollars } from './plans.ts'
import { type Plans, usePlans } from './usePlans.ts'

/** Lo que se paga o se junta a lo largo de varios meses. */
export function PlansPage({ userId }: { userId: string }) {
  const all = usePlans(userId)
  const categories = useCategories(userId)
  const [isAdding, setIsAdding] = useState(false)

  if (all === 'error' || categories === 'error') {
    return (
      <Page title="Planes" back="/">
        <p>No pudimos leer tus planes. Cerrá Mango y volvé a abrirlo.</p>
      </Page>
    )
  }
  if (!all || !categories) {
    return (
      <Page title="Planes" back="/">
        {null}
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
          <h2>Deudas que devolvés de a poco</h2>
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
              className={`${planStyles.plan} pressable-row`}
            >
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
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
