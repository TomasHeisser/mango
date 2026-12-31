import { IconPencil, IconX } from '@tabler/icons-react'
import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { CategoryBadge } from '../categories/CategoryBadge.tsx'
import type { Category } from '../categories/category.ts'
import type { SavedClosing } from '../control/closing.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import {
  type Action,
  canDivide,
  type Known,
  obstacleTo,
  pay,
  payCard,
  reopen,
  skip,
} from '../movements/actions.ts'
import { purchaseDetails } from '../movements/movement.ts'
import { divisionOf, isShared, type Shares, splitOf } from '../movements/purchase.ts'
import type { SavedMovement } from '../movements/store.ts'
import { useLastGroup } from '../movements/useLastGroup.ts'
import { useUsualSplits } from '../movements/useUsualSplits.ts'
import { addPerson } from '../people/addPerson.ts'
import type { SavedDebt, SavedPerson } from '../people/debts.ts'
import { SplitFields } from '../people/SplitFields.tsx'
import { noSplit, readSplit, type SplitValues } from '../people/split.ts'
import { usePeople } from '../people/usePeople.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { Amount } from '../shared/Amount.tsx'
import { Disclosure } from '../shared/Disclosure.tsx'
import { type Day, type Month, monthOf, today } from '../shared/dates.ts'
import { Empty } from '../shared/Empty.tsx'
import fields from '../shared/fields.module.css'
import { Problem } from '../shared/fields.tsx'
import { canMove, fold } from '../shared/fold.ts'
import { MoneyInput } from '../shared/MoneyInput.tsx'
import { formatMoney, moneyToText, parseMoney } from '../shared/money.ts'
import { Leaving } from './Leaving.tsx'
import styles from './Pending.module.css'

type Leaver = { movement: SavedMovement; isDone: boolean }

type PendingProps = {
  userId: string
  month: Month
  movements: SavedMovement[]
  categories: Category[]
  recurring: SavedRecurring[]
  /** Lo que se dividió con otras personas. */
  debts: SavedDebt[]
  closings: SavedClosing[]
  /** En un mes cerrado se ve lo que se resolvió, sin cambiarlo. */
  isLocked: boolean
  /** Con cuánto terminaría el mes si se resuelve todo lo que falta. */
  estimate: number
}

/** Lo previsto para el mes, de costado, y lo que ya se resolvió. En el orden definido en Fijos. */
export function Pending(props: PendingProps) {
  const { userId, month, categories, recurring, debts, closings, isLocked, estimate } = props
  const people = usePeople(userId)
  const lastGroup = useLastGroup(userId, debts)
  const usualSplitOf = useUsualSplits(userId, month, recurring, debts)
  const [editingId, setEditingId] = useState<string>()
  // Lo que se acaba de resolver, mientras su fila se va.
  const [leaving, setLeaving] = useState<Leaver[]>([])
  const leave = (movements: SavedMovement[], isDone: boolean) =>
    canMove() &&
    setLeaving((all) => [...all, ...movements.map((movement) => ({ movement, isDone }))])

  const badge = ({ categoryId }: SavedMovement) => (
    <CategoryBadge category={categories.find(({ id }) => id === categoryId)} />
  )
  const nameOf = ({ categoryId }: SavedMovement) =>
    categories.find(({ id }) => id === categoryId)?.name ?? 'Sin categoría'
  const sourceOf = ({ recurringId }: SavedMovement) =>
    recurring.find(({ id }) => id === recurringId)
  const position = (movement: SavedMovement) => {
    const source = sourceOf(movement)
    // Los de un fijo que ya no existe van al final.
    return source ? recurring.indexOf(source) : recurring.length
  }
  // Uno sin descripción se reconoce por su categoría.
  const movements = props.movements.map((movement) => ({
    ...movement,
    note: movement.note || nameOf(movement),
  }))
  const sorted = [...movements].sort((a, b) => position(a) - position(b))
  // Lo que ya venció va primero, desde lo más atrasado.
  const lateDate = (movement: SavedMovement) =>
    sourceOf(movement)?.day && movement.date < today() ? movement.date : '9999'
  const byLateness = (a: SavedMovement, b: SavedMovement) =>
    lateDate(a).localeCompare(lateDate(b)) || position(a) - position(b)
  const pending = sorted.filter(({ status }) => status === 'pending').sort(byLateness)
  // Si se deshizo antes de que terminara de irse, manda la fila de siempre.
  const leavers = leaving.filter(({ movement }) => !pending.some(({ id }) => id === movement.id))
  const rows = [...pending, ...leavers.map(({ movement }) => movement)].sort(byLateness)
  const card = pending.filter(({ method }) => method === 'credit')
  const done = sorted.filter(({ status, recurringId }) => status !== 'pending' && recurringId)

  const knownFor = (movement: SavedMovement): Known => ({
    debts,
    closings,
    source: sourceOf(movement),
  })

  /** Guarda algo que se resolvió desde su fila. */
  function apply(shown: SavedMovement, text: string, act: (saved: SavedMovement) => Action) {
    // El que se guarda es el original: el de la fila puede llevar el nombre de su categoría.
    const saved = props.movements.find(({ id }) => id === shown.id) ?? shown
    const { changes, before, apart } = act(saved)
    applyWithUndo(userId, changes, before, `${shown.note} ${text}`, apart)
    setEditingId(undefined)
  }

  /** La propuesta para dividirlo, sin quienes ya no están en Personas. */
  function splitFor(movement: SavedMovement) {
    if (!canDivide(movement) || !Array.isArray(people)) return undefined
    const split = isShared(movement, debts)
      ? splitOf(movement, debts).split
      : usualSplitOf(sourceOf(movement))
    const personIds = split?.personIds.filter((id) => people.some((one) => one.id === id)) ?? []
    return split && personIds.length > 0 ? { ...split, personIds } : undefined
  }

  /** Con quiénes se va a dividir, para saberlo antes de pagarlo. Varios nombres estirarían la fila. */
  function companyOf(movement: SavedMovement) {
    const [first, ...rest] = splitFor(movement)?.personIds ?? []
    if (!first || !Array.isArray(people)) return ''
    if (rest.length > 0) return `Con ${rest.length + 1} personas`
    return `Con ${people.find(({ id }) => id === first)?.name}`
  }

  /** @param cents el total, también si se divide: es lo que se propone el próximo mes. */
  function confirm(movement: SavedMovement, cents: number, shares?: Shares) {
    const paid = { cents, shares, categoryName: nameOf(movement) }
    apply(movement, movement.kind === 'expense' ? 'pagado' : 'cobrado', (saved) =>
      pay(saved, paid, knownFor(saved), today()),
    )
    leave([movement], true)
  }

  function omit(movement: SavedMovement) {
    apply(movement, 'omitido en este mes', (saved) => skip(saved, knownFor(saved)))
    leave([movement], false)
  }

  function undo(movement: SavedMovement) {
    apply(movement, 'vuelve a pendientes', (saved) => reopen(saved, knownFor(saved)))
  }

  function confirmCard() {
    const { changes, before } = payCard(card, today())
    applyWithUndo(userId, changes, before, 'Resumen pagado')
    leave(card, true)
  }

  if (rows.length === 0 && done.length === 0) return null
  const toPay = pending.filter(({ kind }) => kind === 'expense')
  const toCollect = pending.filter(({ kind }) => kind === 'income')
  const editing = pending.find(({ id }) => id === editingId)
  return (
    <div className={styles.pending} data-area="wide">
      {rows.length > 0 && (
        <section className={styles.upcoming}>
          <div className={styles.top}>
            <h2>Lo que viene</h2>
            {toPay.length > 0 && (
              <p>
                Falta pagar{' '}
                <strong>
                  <Amount cents={sumOf(toPay)} />
                </strong>
              </p>
            )}
          </div>
          {card.length > 1 && !isLocked && <Card purchases={card} onPay={confirmCard} />}
          <ul className={styles.strip}>
            {rows.map((movement) => {
              const due = sourceOf(movement)?.day ? movement.date : undefined
              const leaver = leavers.find((one) => one.movement === movement)
              const isOpen = movement.id === editingId
              const action = movement.kind === 'expense' ? 'Pagar' : 'Cobrar'
              if (leaver) {
                return (
                  <Leaving
                    key={`${movement.id}-leaving`}
                    isDone={leaver.isDone}
                    badge={badge(movement)}
                    onGone={() => setLeaving((all) => all.filter((one) => one !== leaver))}
                  >
                    <Item movement={movement} />
                    <Money movement={movement} />
                  </Leaving>
                )
              }
              return (
                <li key={movement.id}>
                  <div
                    className={styles.piece}
                    data-open={isOpen || undefined}
                    data-late={(movement.kind === 'expense' && due && due < today()) || undefined}
                  >
                    {badge(movement)}
                    <Item movement={movement} due={due} company={companyOf(movement)} />
                    <Money movement={movement} />
                    {!isLocked && (
                      <button
                        type="button"
                        className={styles.settle}
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? 'Cerrar' : action} ${movement.note}`}
                        onClick={() => setEditingId(isOpen ? undefined : movement.id)}
                      >
                        {isOpen ? 'Cerrar' : action}
                      </button>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
          {editing && (
            <Confirmation
              key={editing.id}
              movement={editing}
              badge={badge(editing)}
              due={sourceOf(editing)?.day ? editing.date : undefined}
              split={splitFor(editing)}
              lastGroup={lastGroup}
              people={canDivide(editing) && Array.isArray(people) ? people : undefined}
              debts={debts}
              onAddPerson={(name) => addPerson(userId, name)}
              onConfirm={(cents, shares) => confirm(editing, cents, shares)}
              onSkip={obstacleTo(editing, debts) ? undefined : () => omit(editing)}
              onCancel={() => setEditingId(undefined)}
            />
          )}
          {pending.length > 0 && (
            <dl className={styles.after}>
              {toCollect.length > 0 && (
                <div>
                  <dt>Falta cobrar</dt>
                  <dd>
                    <Amount cents={sumOf(toCollect)} />
                  </dd>
                </div>
              )}
              <div>
                <dt>Estimado a fin de mes</dt>
                <dd>
                  <Amount cents={estimate} isPrivate />
                </dd>
              </div>
            </dl>
          )}
        </section>
      )}
      {rows.length === 0 && !isLocked && (
        <Empty>Todo al día: no queda nada por pagar ni cobrar.</Empty>
      )}
      {done.length > 0 && (
        <Disclosure summary={<h2>Listos ({done.length})</h2>} isQuiet>
          <ul className={styles.list}>
            {done.map((movement) => (
              <li key={movement.id}>
                {badge(movement)}
                <Item movement={movement} />
                <div className={styles.end}>
                  {movement.status !== 'skipped' && <Money movement={movement} hasSign />}
                  {/* Si alguien ya pagó su parte, ese pago quedaría suelto. Al editarlo dice por qué. */}
                  {!isLocked && canReopen(movement, debts) && (
                    <RowButton movement={movement} onClick={() => undo(movement)}>
                      Deshacer
                    </RowButton>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Disclosure>
      )}
    </div>
  )
}

const canReopen = (movement: SavedMovement, debts: SavedDebt[]) =>
  divisionOf(movement, debts) !== 'fixed' && !obstacleTo(movement, debts)

const sumOf = (movements: SavedMovement[]) => sum(movements.map(({ cents }) => cents))

const sum = (amounts: number[]) => amounts.reduce((total, cents) => total + cents, 0)

/** Todas las compras con crédito que se pagan este mes. */
function Card({ purchases, onPay }: { purchases: SavedMovement[]; onPay: () => void }) {
  const others = sum(purchases.map(({ others = 0 }) => others))
  return (
    <div className={styles.card}>
      <p className={styles.item}>
        Resumen de la tarjeta
        <span className={styles.details}>
          <Amount cents={sum(purchases.map(({ cents }) => cents)) + others} />
          {others > 0 && (
            <>
              , con <Amount cents={others} /> de otros
            </>
          )}
        </span>
      </p>
      <button type="button" className={styles.pay} onClick={onPay}>
        Pagar todo
      </button>
    </div>
  )
}

/** Cuándo hay que pagarlo o cobrarlo, contado desde hoy. */
function dueText({ kind, date }: SavedMovement) {
  const now = today()
  const [, month, day] = date.split('-').map(Number)
  const when = monthOf(date) === monthOf(now) ? `${day}` : `${day}/${month}`
  if (kind === 'income') return date < now ? `se esperaba el ${when}` : `día ${day}`
  if (date === now) return 'vence hoy'
  return date < now ? `venció el ${when}` : `vence el ${day}`
}

type ItemProps = { movement: SavedMovement; due?: Day | undefined; company?: string }

function Item({ movement, due, company }: ItemProps) {
  const { kind, status, note } = movement
  const details = [status === 'skipped' && 'Omitido en este mes', ...purchaseDetails(movement)]
  const extra = details.filter(Boolean).join(' · ')
  return (
    <p className={styles.item}>
      {note}
      <span className={styles.details}>
        {extra}
        {extra && due && ' · '}
        {due && (
          <span className={kind === 'expense' && due < today() ? styles.late : undefined}>
            {dueText(movement)}
          </span>
        )}
        {company && (extra || due) && ' · '}
        {company}
      </span>
    </p>
  )
}

type MoneyProps = { movement: SavedMovement; hasSign?: boolean }

/** Lo que entra lleva siempre su signo. Lo que sale, solo entre lo ya resuelto. */
function Money({ movement: { kind, cents }, hasSign = false }: MoneyProps) {
  const sign = kind === 'income' ? '+' : hasSign ? '−' : undefined
  return (
    <span className={styles.amount}>
      <Amount cents={cents} {...(sign && { sign })} />
    </span>
  )
}

type RowButtonProps = { movement: SavedMovement; onClick: () => void; children: string }

function RowButton({ movement, onClick, children }: RowButtonProps) {
  return (
    <button
      type="button"
      className={styles.pay}
      aria-label={`${children} ${movement.note}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

type ConfirmationProps = {
  movement: SavedMovement
  badge: ReactNode
  due: Day | undefined
  /** Cómo se dividió la última vez. */
  split: SplitValues | undefined
  /** El último grupo con el que se dividió algo. */
  lastGroup: SplitValues | undefined
  /** Con quiénes se puede dividir. Sin esto, no se divide. */
  people: SavedPerson[] | undefined
  debts: SavedDebt[]
  onAddPerson: (name: string) => string
  onConfirm: (cents: number, shares?: Shares) => void
  /** Sin esto, no se puede omitir. */
  onSkip: (() => void) | undefined
  onCancel: () => void
}

/** Casi siempre alcanza con confirmar. El teclado se abre solo si se toca el monto para cambiarlo. */
function Confirmation(props: ConfirmationProps) {
  const { movement, badge, due, people, onAddPerson, onConfirm, onSkip, onCancel } = props
  const [amount, setAmount] = useState(moneyToText(movement.cents))
  // Hasta que se la cambia, vale la propuesta.
  const [changedSplit, setChangedSplit] = useState<SplitValues>()
  const [isEditing, setIsEditing] = useState(false)
  const [problem, setProblem] = useState('')
  const id = useId()
  const form = useRef<HTMLFormElement>(null)
  const cents = parseMoney(amount)
  const split = changedSplit ?? props.split ?? noSplit

  // En los de abajo, Confirmar quedaría detrás de la barra.
  useEffect(() => {
    // Sin devolverlo: en Chrome es una promesa, y React la tomaría por la limpieza del efecto.
    form.current?.scrollIntoView({ block: 'nearest' })
    if (form.current && canMove()) fold(form.current, true)
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!cents) return setProblem('Escribí un monto, por ejemplo 12.500')
    if (split.personIds.length === 0) return onConfirm(cents)
    const { shares, problem } = readSplit(cents, split)
    if (problem) setProblem(problem)
    else onConfirm(cents, shares)
  }

  return (
    <form ref={form} className={styles.confirmation} onSubmit={submit} noValidate>
      <div className={styles.line}>
        {badge}
        <Item movement={movement} due={due} />
        {isEditing ? (
          <MoneyInput
            id={id}
            className={`${fields.input} ${styles.input}`}
            autoFocus
            onFocus={(event) => event.target.select()}
            value={amount}
            onChange={setAmount}
            aria-label={`${movement.note}: monto real`}
            aria-invalid={Boolean(problem)}
            aria-describedby={`${id}-problem`}
          />
        ) : (
          <button
            type="button"
            className={styles.change}
            aria-label={`Cambiar el monto, ${formatMoney(movement.cents)}`}
            onClick={() => setIsEditing(true)}
          >
            <Amount cents={movement.cents} />
            <IconPencil aria-hidden="true" size={18} />
          </button>
        )}
      </div>
      {people && (
        <SplitFields
          people={people}
          debts={props.debts}
          onAddPerson={onAddPerson}
          total={cents ?? 0}
          value={split}
          onChange={setChangedSplit}
          canOthersPay
          startsOpen={false}
          lastGroup={props.lastGroup}
        />
      )}
      <Problem id={`${id}-problem`}>{problem}</Problem>
      <div className={styles.buttons}>
        {/* biome-ignore lint/a11y/noAutofocus: el botón que se tocó ya no está, y el foco sigue en lo más probable. */}
        <button type="submit" className={styles.confirm} autoFocus>
          Confirmar
        </button>
        {onSkip && (
          <button
            type="button"
            className={styles.action}
            aria-label="Omitir este mes"
            onClick={onSkip}
          >
            Omitir
          </button>
        )}
        <button type="button" className={styles.close} aria-label="Cancelar" onClick={onCancel}>
          <IconX aria-hidden="true" />
        </button>
      </div>
    </form>
  )
}
