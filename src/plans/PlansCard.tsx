import { IconChevronRight } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { fromHere } from '../navigation/BackLink.tsx'
import { Amount } from '../shared/Amount.tsx'
import styles from './PlansCard.module.css'
import { splitPlans } from './PlansPage.tsx'
import { paidOf, savedDollars } from './plans.ts'
import { groupPurchases, totalOf } from './purchases.ts'
import { usePlans, useUnpaidCredit } from './usePlans.ts'

/** Lo que dura más de un mes, resumido. Si no se pudo leer, el Mes se muestra igual sin esto. */
export function PlansCard({ userId }: { userId: string }) {
  const all = usePlans(userId)
  const unpaid = useUnpaidCredit(userId)
  if (!all || all === 'error' || !unpaid || unpaid === 'error') return null

  const { open } = splitPlans(all)
  const savings = savedDollars(all.trades, all.entries)
  const credit = totalOf(groupPurchases(unpaid))

  return (
    <Link to="/planes" state={fromHere} className={`${styles.card} pressable`}>
      <span className={styles.title}>
        Planes, tarjeta y dólares
        <IconChevronRight aria-hidden="true" size={20} />
      </span>
      {open.map((plan) => (
        <Row key={plan.id} name={plan.name}>
          Falta{' '}
          <Amount
            cents={plan.total - paidOf(plan, all.payments, all.entries)}
            currency={plan.currency}
          />
        </Row>
      ))}
      {credit > 0 && (
        <Row name="Tarjeta">
          Falta <Amount cents={credit} />
        </Row>
      )}
      {savings !== 0 && (
        <Row name="Dólares ahorrados">
          <Amount cents={savings} currency="USD" />
        </Row>
      )}
    </Link>
  )
}

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <span className={styles.row}>
      <span>{name}</span>
      <span>{children}</span>
    </span>
  )
}
