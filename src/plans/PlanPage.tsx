import { IconChevronRight } from '@tabler/icons-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { type Locks, useLocks } from '../control/locks.ts'
import type { Change } from '../data/change.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import { formatShortDay, monthOf } from '../shared/dates.ts'
import { Loading } from '../shared/Loading.tsx'
import styles from '../shared/ledger.module.css'
import { PlanForm } from './PlanForm.tsx'
import { PlanPaymentForm } from './PlanPaymentForm.tsx'
import { PlanProgress } from './PlanProgress.tsx'
import planStyles from './Plans.module.css'
import { type Payment, payPlan } from './pay.ts'
import { paidOf, type SavedPlan, savedDollars } from './plans.ts'
import { type Plans, usePlans } from './usePlans.ts'

export function PlanPage({ userId }: { userId: string }) {
  const { id } = useParams()
  const all = usePlans(userId)
  const categories = useCategories(userId)
  const locks = useLocks(userId)
  const plan = typeof all === 'object' ? all.plans.find((one) => one.id === id) : undefined

  let content = <Loading />
  if (all === 'error' || categories === 'error') {
    content = <p>No pudimos leer este plan. Cerrá Mango y volvé a abrirlo.</p>
  } else if (all && !plan) {
    content = (
      <p>
        Este plan ya no está. <Link to="/planes">Ver los planes</Link>
      </p>
    )
  } else if (all && plan && categories && locks) {
    content = <Detail userId={userId} plan={plan} all={all} categories={categories} locks={locks} />
  }

  return (
    <Page title={plan?.name ?? 'Plan'} back="/planes">
      {content}
    </Page>
  )
}

type DetailProps = {
  userId: string
  plan: SavedPlan
  all: Plans
  categories: Category[]
  locks: Locks
}

function Detail({ userId, plan, all, categories, locks }: DetailProps) {
  const [editing, setEditing] = useState<'pay' | 'plan'>()
  const navigate = useNavigate()
  const close = () => setEditing(undefined)

  const { plans, payments, trades, entries } = all
  const paid = paidOf(plan, payments, entries)
  const left = Math.max(plan.total - paid, 0)

  function apply(changes: Change[], text: string) {
    applyWithUndo(userId, changes, { plans, dollars: entries, movements: [] }, text)
    close()
  }

  function pay(payment: Payment) {
    const amount = plan.currency === 'USD' ? payment.usd : payment.cents
    apply(payPlan(plan, payment), amount === left ? 'Plan terminado' : 'Pago anotado')
  }

  function remove() {
    apply([{ in: 'plans', id: plan.id, data: null }], `${plan.name}: plan borrado`)
    navigate('/planes')
  }

  return (
    <div className={styles.page}>
      <div className={styles.figure}>
        {left > 0 ? 'Falta pagar' : 'Terminado'}
        {left > 0 && (
          <strong>
            <Amount cents={left} currency={plan.currency} />
          </strong>
        )}
        <PlanProgress plan={plan} paid={paid} />
      </div>

      {editing === 'pay' ? (
        <PlanPaymentForm
          plan={plan}
          left={left}
          savings={savedDollars(trades, entries)}
          defaultDate={locks.openDay}
          isLocked={locks.isLocked}
          onSave={pay}
          onCancel={close}
        />
      ) : editing === 'plan' ? (
        <PlanForm
          categories={categories}
          initial={plan}
          onSave={(data) => apply([{ in: 'plans', id: plan.id, data }], 'Cambios guardados')}
          onCancel={close}
        />
      ) : (
        left > 0 && (
          <div className={styles.buttons}>
            <button type="button" className={styles.save} onClick={() => setEditing('pay')}>
              Registrar pago
            </button>
          </div>
        )
      )}

      <Payments
        plan={plan}
        all={all}
        onRemove={(id) => apply([{ in: 'dollars', id, data: null }], 'Pago borrado')}
      />

      {!editing && (
        <div className={`${styles.buttons} ${styles.aligned}`}>
          <button type="button" className={styles.action} onClick={() => setEditing('plan')}>
            Cambiar datos
          </button>
          <button type="button" className={`${styles.action} ${styles.danger}`} onClick={remove}>
            Borrar plan
          </button>
        </div>
      )}
    </div>
  )
}

type PaymentsProps = { plan: SavedPlan; all: Plans; onRemove: (entryId: string) => void }

/** Los pagos, del más nuevo al más viejo. Los que fueron en pesos se corrigen como cualquier gasto. */
function Payments({ plan, all, onRemove }: PaymentsProps) {
  const rows = [
    ...all.payments
      .filter(({ planId }) => planId === plan.id)
      .map(({ id, date, cents, usd }) => ({
        id,
        date,
        amount: plan.currency === 'USD' ? (usd ?? 0) : cents,
        cost: plan.currency === 'USD' ? cents : undefined,
        isMovement: true,
      })),
    ...all.entries
      .filter(({ planId }) => planId === plan.id)
      .map(({ id, date, usd }) => ({
        id,
        date,
        amount: -usd,
        cost: undefined,
        isMovement: false,
      })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  if (rows.length === 0) return null

  return (
    <section>
      <h2>Pagos</h2>
      <ul>
        {rows.map(({ id, date, amount, cost, isMovement }) => {
          const text = (
            <>
              <span className={styles.name}>
                {formatShortDay(date)}
                <span className={styles.details}>
                  {isMovement ? cost !== undefined && <Amount cents={cost} /> : 'De tus ahorros'}
                </span>
              </span>
              <strong>
                <Amount cents={amount} currency={plan.currency} />
              </strong>
            </>
          )
          return (
            <li key={id}>
              {isMovement ? (
                <Link
                  to={`/movimientos/${id}?mes=${monthOf(date)}`}
                  state={{ ...fromHere, isResult: true }}
                  className={`${styles.row} pressable-row`}
                >
                  {text}
                  <IconChevronRight aria-hidden="true" size={20} />
                </Link>
              ) : (
                <div className={`${styles.row} ${planStyles.wrapping}`}>
                  {text}
                  <button
                    type="button"
                    className={`${styles.action} ${styles.danger}`}
                    onClick={() => onRemove(id)}
                  >
                    Borrar
                  </button>
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
