import { IconPencil, IconX } from '@tabler/icons-react'
import { type FormEvent, type ReactNode, useId, useState } from 'react'
import { CategoryBadge } from '../categories/CategoryBadge.tsx'
import type { Category } from '../categories/category.ts'
import type { SavedClosing } from '../control/closing.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { type Movement, purchaseDetails } from '../movements/movement.ts'
import { divisionOf, isShared, unpay } from '../movements/purchase.ts'
import { type SavedMovement, updateMovement, updateMovements } from '../movements/store.ts'
import type { SavedDebt } from '../people/debts.ts'
import { confirmationDate, dueDate, type SavedRecurring } from '../recurring/recurring.ts'
import { updateRecurring } from '../recurring/store.ts'
import { Amount } from '../shared/Amount.tsx'
import { Disclosure } from '../shared/Disclosure.tsx'
import { type Day, monthOf, today } from '../shared/dates.ts'
import { Empty } from '../shared/Empty.tsx'
import fields from '../shared/fields.module.css'
import { Problem } from '../shared/fields.tsx'
import { Heading } from '../shared/Heading.tsx'
import { MoneyInput } from '../shared/MoneyInput.tsx'
import { formatMoney, moneyToText, parseMoney } from '../shared/money.ts'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { canLeave, Leaving } from './Leaving.tsx'
import styles from './Pending.module.css'

type Leaver = { movement: SavedMovement; isDone: boolean }

type PendingProps = {
  userId: string
  movements: SavedMovement[]
  categories: Category[]
  recurring: SavedRecurring[]
  /** Lo que se dividió con otras personas, para no dejarlo anotado al deshacer un pago. */
  debts: SavedDebt[]
  closings: SavedClosing[]
  /** En un mes cerrado se ve lo que se resolvió, sin cambiarlo. */
  isLocked: boolean
}

/** Lo previsto para el mes y lo que ya se resolvió, en el orden definido en Fijos. */
export function Pending(props: PendingProps) {
  const { userId, movements, categories, recurring, debts, closings, isLocked } = props
  const [editingId, setEditingId] = useState<string>()
  // Lo que se acaba de resolver, mientras su fila se va.
  const [leaving, setLeaving] = useState<Leaver[]>([])
  const leave = (movements: SavedMovement[], isDone: boolean) =>
    canLeave() &&
    setLeaving((all) => [...all, ...movements.map((movement) => ({ movement, isDone }))])

  const badge = ({ categoryId }: SavedMovement) => (
    <CategoryBadge category={categories.find(({ id }) => id === categoryId)} />
  )
  const sourceOf = ({ recurringId }: SavedMovement) =>
    recurring.find(({ id }) => id === recurringId)
  const position = (movement: SavedMovement) => {
    const source = sourceOf(movement)
    // Los de un fijo que ya no existe van al final.
    return source ? recurring.indexOf(source) : recurring.length
  }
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

  function change(movement: SavedMovement, next: Partial<Movement>, text: string) {
    updateMovement(userId, movement.id, next).catch(warnRejected)
    if (movement.status === 'pending') leave([movement], next.status === 'confirmed')
    const { status, cents, date } = movement
    showNotice({
      text: `${movement.note} ${text}`,
      action: {
        label: 'Deshacer',
        run: () => updateMovement(userId, movement.id, { status, cents, date }).catch(warnRejected),
      },
    })
    setEditingId(undefined)
  }

  function confirm(movement: SavedMovement, cents: number) {
    const date = confirmationDate(movement.date, today())
    const text = movement.kind === 'expense' ? 'pagado' : 'cobrado'
    change(movement, { status: 'confirmed', cents, date }, text)
    const source = sourceOf(movement)
    // El próximo mes se propone este monto. Si no se pudiera guardar, solo habría que ajustarlo.
    if (source && source.cents !== cents) {
      updateRecurring(userId, source.id, { cents }).catch(() => {})
    }
  }

  /** Las compras del resumen se pagan juntas, así que también se confirman juntas. */
  function payCard() {
    const paid = new Map(
      card.map(({ id, date }) => [
        id,
        { status: 'confirmed' as const, date: confirmationDate(date, today()) },
      ]),
    )
    updateMovements(userId, paid).catch(warnRejected)
    leave(card, true)
    const before = new Map(card.map(({ id, date }) => [id, { status: 'pending' as const, date }]))
    showNotice({
      text: 'Resumen pagado',
      action: {
        label: 'Deshacer',
        run: () => updateMovements(userId, before).catch(warnRejected),
      },
    })
  }

  function undo(movement: SavedMovement) {
    const source = sourceOf(movement)
    const date = source ? dueDate(source, monthOf(movement.date)) : movement.date
    if (!isShared(movement, debts)) {
      change(movement, { status: 'pending', date }, 'vuelve a pendientes')
      return
    }
    applyWithUndo(
      userId,
      unpay(movement, date, source ?? movement, debts, closings),
      { movements: [movement], debts, closings },
      `${movement.note} vuelve a pendientes`,
    )
  }

  if (rows.length === 0 && done.length === 0) return null
  return (
    <div className={styles.pending}>
      {kindsOf(rows).map((kind) => (
        <section key={kind}>
          <Heading total={<Amount cents={sumOf(pending.filter((one) => one.kind === kind))} />}>
            {kind === 'expense' ? 'Falta pagar' : 'Falta cobrar'}
          </Heading>
          {kind === 'expense' && card.length > 1 && !isLocked && (
            <Card purchases={card} onPay={payCard} />
          )}
          <ul className={styles.list}>
            {rows
              .filter((movement) => movement.kind === kind)
              .map((movement) => {
                const due = sourceOf(movement)?.day ? movement.date : undefined
                const leaver = leavers.find((one) => one.movement === movement)
                if (leaver) {
                  return (
                    <Leaving
                      key={`${movement.id}-leaving`}
                      isDone={leaver.isDone}
                      onGone={() => setLeaving((all) => all.filter((one) => one !== leaver))}
                    >
                      {!leaver.isDone && badge(movement)}
                      <Item movement={movement} />
                      <div className={styles.end}>
                        <Money movement={movement} />
                      </div>
                    </Leaving>
                  )
                }
                return (
                  <li key={movement.id}>
                    {movement.id === editingId ? (
                      <Confirmation
                        movement={movement}
                        badge={badge(movement)}
                        due={due}
                        onConfirm={(cents) => confirm(movement, cents)}
                        onSkip={() =>
                          change(movement, { status: 'skipped' }, 'omitido en este mes')
                        }
                        onCancel={() => setEditingId(undefined)}
                      />
                    ) : (
                      <>
                        {badge(movement)}
                        <Item movement={movement} due={due} />
                        <div className={styles.end}>
                          <Money movement={movement} />
                          {!isLocked && (
                            <Action movement={movement} onClick={() => setEditingId(movement.id)}>
                              {movement.kind === 'expense' ? 'Pagar' : 'Cobrar'}
                            </Action>
                          )}
                        </div>
                      </>
                    )}
                  </li>
                )
              })}
          </ul>
        </section>
      ))}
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
                  {/* Si alguien ya saldó su parte, deshacerlo cambiaría una cuenta cerrada. */}
                  {!isLocked && divisionOf(movement, debts) !== 'fixed' && (
                    <Action movement={movement} onClick={() => undo(movement)}>
                      Deshacer
                    </Action>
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

/** Lo que falta pagar va antes que lo que falta cobrar: es lo que tiene fecha. */
const kindsOf = (movements: SavedMovement[]) =>
  (['expense', 'income'] as const).filter((kind) => movements.some((one) => one.kind === kind))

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

function Item({ movement, due }: { movement: SavedMovement; due?: Day | undefined }) {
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
      </span>
    </p>
  )
}

type MoneyProps = { movement: SavedMovement; hasSign?: boolean }

/** El signo va solo donde se mezclan gastos e ingresos. */
function Money({ movement: { kind, cents }, hasSign = false }: MoneyProps) {
  return (
    <span className={styles.amount}>
      <Amount cents={cents} {...(hasSign && { sign: kind === 'expense' ? '−' : '+' })} />
    </span>
  )
}

type ActionProps = { movement: SavedMovement; onClick: () => void; children: string }

function Action({ movement, onClick, children }: ActionProps) {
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
  onConfirm: (cents: number) => void
  onSkip: () => void
  onCancel: () => void
}

/** Casi siempre alcanza con confirmar. El teclado se abre solo si se toca el monto para cambiarlo. */
function Confirmation(props: ConfirmationProps) {
  const { movement, badge, due, onConfirm, onSkip, onCancel } = props
  const [amount, setAmount] = useState(moneyToText(movement.cents))
  const [isEditing, setIsEditing] = useState(false)
  const [problem, setProblem] = useState('')
  const id = useId()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cents = parseMoney(amount)
    if (cents) onConfirm(cents)
    else setProblem('Escribí un monto, por ejemplo 12.500')
  }

  return (
    <form className={styles.confirmation} onSubmit={submit} noValidate>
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
      <Problem id={`${id}-problem`}>{problem}</Problem>
      <div className={styles.buttons}>
        {/* biome-ignore lint/a11y/noAutofocus: el botón que se tocó ya no está, y el foco sigue en lo más probable. */}
        <button type="submit" className={styles.confirm} autoFocus>
          Confirmar
        </button>
        <button
          type="button"
          className={styles.action}
          aria-label="Omitir este mes"
          onClick={onSkip}
        >
          Omitir
        </button>
        <button type="button" className={styles.close} aria-label="Cancelar" onClick={onCancel}>
          <IconX aria-hidden="true" />
        </button>
      </div>
    </form>
  )
}
