import { IconChevronRight } from '@tabler/icons-react'
import { Amount } from '../shared/Amount.tsx'
import { Disclosure } from '../shared/Disclosure.tsx'
import { type Day, formatShortDay } from '../shared/dates.ts'
import styles from '../shared/ledger.module.css'
import { moneyToText } from '../shared/money.ts'
import type { SavedDebt } from './debts.ts'
import { byDate, type Line, whoIn } from './together.ts'

type DebtRowProps = { debt: Line; canEdit?: boolean }

export function DebtRow({ debt, canEdit }: DebtRowProps) {
  const { cents, note, date, movementId, method } = debt
  return (
    <>
      <span className={styles.name}>
        {note || 'Sin descripción'}
        <span className={styles.details}>
          {formatShortDay(date)}
          {movementId && ' · De un gasto'}
          {method === 'cash' && ' · Efectivo'}
          {debt.who && ` · ${whoIn(debt, (cents) => `$\u00a0${moneyToText(Math.abs(cents))}`)}`}
        </span>
      </span>
      <strong>
        <Amount cents={Math.abs(cents)} sign={cents > 0 ? '+' : '−'} />
      </strong>
      {canEdit && <IconChevronRight aria-hidden="true" size={20} />}
    </>
  )
}

/** Las listas ya saldadas, de la más nueva a la más vieja. */
export function History({ debts }: { debts: SavedDebt[] }) {
  const lists = new Map<Day, SavedDebt[]>()
  for (const debt of debts.toSorted(byDate)) {
    if (debt.closedOn) lists.set(debt.closedOn, [...(lists.get(debt.closedOn) ?? []), debt])
  }
  if (lists.size === 0) return null
  return (
    <section>
      <h2>Historial</h2>
      {[...lists]
        .toSorted(([a], [b]) => b.localeCompare(a))
        .map(([day, list]) => (
          <Disclosure key={day} summary={`Cerrada el ${formatShortDay(day)}`} isQuiet>
            <ul>
              {list.map((debt) => (
                <li key={debt.id} className={styles.row}>
                  <DebtRow debt={debt} />
                </li>
              ))}
            </ul>
          </Disclosure>
        ))}
    </section>
  )
}
