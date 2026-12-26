import type { ReactNode } from 'react'
import { LinkRow } from '../navigation/LinkRow.tsx'
import { Amount } from '../shared/Amount.tsx'
import styles from '../shared/ledger.module.css'
import { splitPlans } from './PlansPage.tsx'
import { paidOf, savedDollars } from './plans.ts'
import { groupPurchases, totalOf } from './purchases.ts'
import { usePlans, useUnpaidCredit } from './usePlans.ts'

/** Lo que dura más de un mes, resumido. Si no se pudo leer, el Mes se muestra igual sin esto. */
export function PlansRow({ userId }: { userId: string }) {
  const all = usePlans(userId)
  const unpaid = useUnpaidCredit(userId)
  if (!all || all === 'error' || !unpaid || unpaid === 'error') return null

  const { open } = splitPlans(all)
  const savings = savedDollars(all.trades, all.entries)
  const credit = totalOf(groupPurchases(unpaid))

  return (
    <LinkRow to="/planes" name="Planes, tarjeta y dólares">
      {open.map((plan) => (
        <Line key={plan.id} name={plan.name}>
          falta{' '}
          <Amount
            cents={plan.total - paidOf(plan, all.payments, all.entries)}
            currency={plan.currency}
          />
        </Line>
      ))}
      {credit > 0 && (
        <Line name="Tarjeta">
          falta <Amount cents={credit} />
        </Line>
      )}
      {savings !== 0 && (
        <Line name="Dólares ahorrados">
          <Amount cents={savings} currency="USD" />
        </Line>
      )}
    </LinkRow>
  )
}

function Line({ name, children }: { name: string; children: ReactNode }) {
  return (
    <span className={styles.details}>
      {name}: {children}
    </span>
  )
}
