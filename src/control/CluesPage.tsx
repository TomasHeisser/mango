import { IconArrowsExchange, IconChevronRight } from '@tabler/icons-react'
import { type ReactNode, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { CategoryBadge } from '../categories/CategoryBadge.tsx'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { startingWith } from '../movements/draft.ts'
import { MovementRow } from '../movements/MovementRow.tsx'
import type { SavedMovement } from '../movements/store.ts'
import { useHistory } from '../movements/useHistory.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { netByPerson } from '../people/debts.ts'
import { initialOf } from '../people/initial.ts'
import { usePeople } from '../people/usePeople.ts'
import { useRecurring } from '../recurring/useRecurring.ts'
import { Amount } from '../shared/Amount.tsx'
import { Badge } from '../shared/Badge.tsx'
import { formatShortDay, today } from '../shared/dates.ts'
import { Empty } from '../shared/Empty.tsx'
import { useHiddenAmounts } from '../shared/hiddenAmounts.ts'
import { Loading } from '../shared/Loading.tsx'
import styles from '../shared/ledger.module.css'
import { useBalances } from './Balances.tsx'
import clueStyles from './CluesPage.module.css'
import type { Account, Matched } from './closing.ts'
import {
  extrasFor,
  findTransfer,
  type Habit,
  habitsFor,
  methodFor,
  pendingFor,
  peopleFor,
  type Unexplained,
  unexplainedIn,
} from './clues.ts'
import { Difference } from './Difference.tsx'
import { leaveAtZero, leftoverCategory, leftoverDay } from './leftover.ts'
import { type Control, useControl } from './useControl.ts'

const TITLE = 'Qué puede ser'

/** Pistas para encontrar lo que falta o sobra. Al anotar algo se vuelve acá, y se ve cuánto queda. */
export function CluesPage({ userId }: { userId: string }) {
  const control = useControl(userId)
  const categories = useCategories(userId)

  if (control === 'error' || categories === 'error') {
    return (
      <Page title={TITLE} back="/">
        <p>No pudimos leer tus datos. Cerrá Mango y volvé a abrirlo.</p>
      </Page>
    )
  }
  return (
    <Page title={TITLE} back="/">
      {control && categories ? (
        <Search userId={userId} control={control} categories={categories} />
      ) : (
        <Loading />
      )}
    </Page>
  )
}

type SearchProps = { userId: string; control: Control; categories: Category[] }

function Search({ userId, control, categories }: SearchProps) {
  const isHidden = useHiddenAmounts()
  const { account, isFirst, date } = useBalances(control, { acceptsOld: true })

  // Con los saldos ocultos, en Mes tampoco está la diferencia que trae hasta acá.
  if (isHidden) return <Navigate to="/" replace />
  if (!account || isFirst) {
    return <Empty>Escribí en Mes cuánto tenés en efectivo y en el banco, y volvé acá.</Empty>
  }
  const { matched } = control
  const isMatch = account.difference === 0
  const known = !isMatch && unexplainedIn(control, account)
  return (
    <div className={styles.page}>
      <div className={styles.figure} aria-live="polite">
        <strong>
          <Difference cents={account.difference} />
        </strong>
        {known && matched && <Since matched={matched} movements={control.movements} />}
        {date && date < today() && <p>Con lo que tenías el {formatShortDay(date)}.</p>}
      </div>
      {isMatch ? (
        <Empty>No queda nada por buscar.</Empty>
      ) : (
        <Clues userId={userId} control={control} categories={categories} account={account} />
      )}
    </div>
  )
}

function Since({ matched, movements }: { matched: Matched; movements: SavedMovement[] }) {
  const day = today(new Date(matched.at))
  const time = new Date(matched.at).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
  const count = movements.filter(({ createdAt }) => createdAt > matched.at).length
  return (
    <p>
      Coincidía {day === today() ? `hoy a las ${time}` : `el ${formatShortDay(day)}`}.
      {count > 0 &&
        ` Desde entonces cargaste ${count === 1 ? '1 movimiento' : `${count} movimientos`}.`}
    </p>
  )
}

function Clues({ userId, control, categories, account }: SearchProps & { account: Account }) {
  const history = useHistory(userId)
  const recurring = useRecurring(userId)
  const people = usePeople(userId)
  const [isDenied, setIsDenied] = useState(false)

  const { difference } = account
  const { movements, debts, month } = control
  const isMissing = difference < 0
  const unexplained = unexplainedIn(control, account)
  const transfer = unexplained && findTransfer(unexplained)
  const rest = transfer && !isDenied ? transfer.rest : unexplained

  const fixed = Array.isArray(recurring) ? recurring.filter(({ paused }) => !paused) : []
  const known = new Set(fixed.map(({ categoryId }) => categoryId))
  const byId = new Map(categories.map((category) => [category.id, category]))
  const leftover = leftoverCategory(difference, categories)
  const habits = habitsFor(difference, history, movements, month, known).filter(
    ({ categoryId }) => byId.get(categoryId)?.archived === false && categoryId !== leftover.id,
  )
  const extras = extrasFor(difference, movements)
  const pending = pendingFor(difference, movements, today())
  const names = new Map(Array.isArray(people) ? people.map(({ id, name }) => [id, name]) : [])
  const debtors = peopleFor(difference, netByPerson(debts)).filter(([id]) => names.has(id))
  const method = methodFor(rest)

  function leave() {
    const day = leftoverDay(month, today())
    const changes = leaveAtZero(difference, categories, method, day)
    applyWithUndo(userId, changes, { movements: [] }, `Anotado en ${leftover.name}`)
  }

  return (
    <>
      {transfer && !isDenied && (
        <Section title="Un pasaje">
          <li className={styles.row}>
            <Badge>
              <IconArrowsExchange />
            </Badge>
            <span className={styles.name}>
              Parece que {transfer.toCash > 0 ? 'sacaste' : 'pasaste'}{' '}
              <Amount cents={Math.abs(transfer.toCash)} />{' '}
              {transfer.toCash > 0 ? 'del banco' : 'de efectivo al banco'}
              <span className={styles.details}>No hace falta anotarlo</span>
            </span>
            <button
              type="button"
              className={`${clueStyles.deny} pressable`}
              onClick={() => setIsDenied(true)}
            >
              No fue así
            </button>
          </li>
        </Section>
      )}
      <Section title={isMissing ? 'De dónde salió' : 'Dónde sobra'}>
        <li className={styles.row}>
          <span className={styles.name}>
            <Place rest={rest} isUnclear={transfer !== undefined && isDenied} />
          </span>
        </li>
      </Section>
      {habits.length > 0 && (
        <Section title="Lo que solés anotar">
          {habits.map((habit) => {
            const category = byId.get(habit.categoryId) as Category
            return (
              <li key={habit.categoryId} className={styles.row}>
                <CategoryBadge category={category} />
                <span className={styles.name}>
                  {category.name}
                  <HabitDetails habit={habit} />
                </span>
                <Link
                  to="/nuevo"
                  state={{
                    ...fromHere,
                    ...startingWith({ kind: category.kind, categoryId: category.id, method }),
                  }}
                  className={`${clueStyles.note} pressable`}
                  aria-label={`Anotar ${category.name}`}
                >
                  Anotar
                </Link>
              </li>
            )
          })}
        </Section>
      )}
      {pending.length + debtors.length > 0 && (
        <Section title="Para repasar">
          {pending.map((movement) => (
            <li key={movement.id}>
              <MovementRow movement={movement} category={byId.get(movement.categoryId)} isResult />
            </li>
          ))}
          {debtors.map(([id, net]) => (
            <li key={id}>
              <Link
                to={`/personas/${id}`}
                state={fromHere}
                className={`${styles.row} pressable-row`}
              >
                <Badge tone="persona">{initialOf(names.get(id) ?? '')}</Badge>
                <span className={styles.name}>
                  {net > 0 ? `${names.get(id)} te debe ` : `Le debés a ${names.get(id)} `}
                  <Amount cents={Math.abs(net)} />
                  <span className={styles.details}>
                    {net > 0 ? 'Si ya te pagó, anotá el pago' : 'Si ya le pagaste, anotá el pago'}
                  </span>
                </span>
                <IconChevronRight aria-hidden="true" size={20} />
              </Link>
            </li>
          ))}
        </Section>
      )}
      {extras.length > 0 && (
        <Section title={isMissing ? '¿Entró de verdad?' : '¿Está anotado dos veces?'}>
          {extras.map((movement) => (
            <li key={movement.id}>
              <MovementRow movement={movement} category={byId.get(movement.categoryId)} isResult />
            </li>
          ))}
        </Section>
      )}
      {/* Al final: es para cuando ninguna de las pistas ayudó. */}
      <Section title="Si no sabés qué es">
        <li className={styles.row}>
          <CategoryBadge category={leftover} />
          <span className={styles.name}>
            {leftover.name}
            <span className={styles.details}>
              Por <Amount cents={Math.abs(difference)} />. Se puede corregir
            </span>
          </span>
          <button type="button" className={`${clueStyles.note} pressable`} onClick={leave}>
            Dejar en cero
          </button>
        </li>
      </Section>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      <ul>{children}</ul>
    </section>
  )
}

function HabitDetails({ habit: { cents, count } }: { habit: Habit }) {
  return (
    <span className={styles.details}>
      {count === 0 ? 'Este mes no está' : `Este mes hay ${count}`} · suele ser{' '}
      <Amount cents={cents} />
    </span>
  )
}

type PlaceProps = { rest: Unexplained | undefined; isUnclear: boolean }

/** En palabras, de cuál de los dos. Es una pista: un movimiento con el medio equivocado la cambia. */
function Place({ rest, isUnclear }: PlaceProps) {
  if (!rest) {
    return (
      <>
        Todavía no se puede saber
        <span className={styles.details}>
          Cuando la cuenta coincida una vez, vas a ver si es del efectivo o del banco.
        </span>
      </>
    )
  }
  const { cash, bank } = rest
  if (cash !== 0 && bank !== 0) {
    return (
      <>
        <Difference cents={cash} /> en efectivo y <Difference cents={bank} isInline /> en el banco
        {isUnclear && <span className={styles.details}>Sin el pasaje no se sabe más que eso.</span>}
      </>
    )
  }
  const place = cash !== 0 ? 'efectivo' : 'banco'
  return `${cash + bank < 0 ? 'Del' : 'En el'} ${place}, probablemente`
}
