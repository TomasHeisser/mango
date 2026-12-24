import { type FormEvent, useId, useState } from 'react'
import type { Movement } from '../movements/movement.ts'
import { type SavedMovement, updateMovement } from '../movements/store.ts'
import { confirmationDate, dueDate, type SavedRecurring } from '../recurring/recurring.ts'
import { updateRecurring } from '../recurring/store.ts'
import { Amount } from '../shared/Amount.tsx'
import { monthOf, today } from '../shared/dates.ts'
import fields from '../shared/fields.module.css'
import { Problem } from '../shared/fields.tsx'
import { moneyToText, parseMoney } from '../shared/money.ts'
import { showNotice, warnRejected } from '../shared/notices.ts'
import styles from './Pending.module.css'

type PendingProps = { userId: string; movements: SavedMovement[]; recurring: SavedRecurring[] }

/** Lo previsto para el mes y lo que ya se resolvió, en el orden definido en Fijos. */
export function Pending({ userId, movements, recurring }: PendingProps) {
  const [editingId, setEditingId] = useState<string>()

  const sourceOf = ({ recurringId }: SavedMovement) =>
    recurring.find(({ id }) => id === recurringId)
  const position = (movement: SavedMovement) => {
    const source = sourceOf(movement)
    // Los de un fijo que ya no existe van al final.
    return source ? recurring.indexOf(source) : recurring.length
  }
  const sorted = [...movements].sort((a, b) => position(a) - position(b))
  const pending = sorted.filter(({ status }) => status === 'pending')
  const done = sorted.filter(({ status, recurringId }) => status !== 'pending' && recurringId)

  function change(movement: SavedMovement, next: Partial<Movement>, text: string) {
    updateMovement(userId, movement.id, next).catch(warnRejected)
    showNotice({ text: `${movement.note} ${text}` })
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

  function undo(movement: SavedMovement) {
    const source = sourceOf(movement)
    const date = source ? dueDate(source, monthOf(movement.date)) : movement.date
    change(movement, { status: 'pending', date }, 'vuelve a pendientes')
  }

  return (
    <>
      {pending.length > 0 && (
        <section className={styles.section}>
          <h2>Pendientes</h2>
          <ul className={styles.list}>
            {pending.map((movement) => (
              <li key={movement.id}>
                {movement.id === editingId ? (
                  <Confirmation
                    movement={movement}
                    onConfirm={(cents) => confirm(movement, cents)}
                    onSkip={() => change(movement, { status: 'skipped' }, 'omitido en este mes')}
                    onCancel={() => setEditingId(undefined)}
                  />
                ) : (
                  <>
                    <Item
                      movement={movement}
                      detail={sourceOf(movement)?.day && ` · día ${Number(movement.date.slice(8))}`}
                    />
                    <Action movement={movement} onClick={() => setEditingId(movement.id)}>
                      {movement.kind === 'expense' ? 'Pagar' : 'Cobrar'}
                    </Action>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
      {done.length > 0 && (
        <section className={styles.section}>
          <h2>Listos</h2>
          <ul className={styles.list}>
            {done.map((movement) => (
              <li key={movement.id}>
                <Item movement={movement} />
                <Action movement={movement} onClick={() => undo(movement)}>
                  Deshacer
                </Action>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

function Item({ movement, detail }: { movement: SavedMovement; detail?: string | 0 | null }) {
  const { kind, status, cents, note } = movement
  return (
    <p className={styles.item}>
      {note}
      <span className={styles.details}>
        {status === 'skipped' ? (
          'Omitido en este mes'
        ) : (
          <Amount cents={cents} sign={kind === 'expense' ? '−' : '+'} />
        )}
        {detail}
      </span>
    </p>
  )
}

type ActionProps = { movement: SavedMovement; onClick: () => void; children: string }

function Action({ movement, onClick, children }: ActionProps) {
  return (
    <button
      type="button"
      className={styles.action}
      aria-label={`${children} ${movement.note}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

type ConfirmationProps = {
  movement: SavedMovement
  onConfirm: (cents: number) => void
  onSkip: () => void
  onCancel: () => void
}

/** Permite ajustar el monto antes de confirmar. */
function Confirmation({ movement, onConfirm, onSkip, onCancel }: ConfirmationProps) {
  const [amount, setAmount] = useState(moneyToText(movement.cents))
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
      <label htmlFor={id}>{movement.note}: monto real</label>
      <input
        id={id}
        className={fields.input}
        inputMode="decimal"
        autoComplete="off"
        // biome-ignore lint/a11y/noAutofocus: aparece al tocar Pagar, para corregir el monto.
        autoFocus
        onFocus={(event) => event.target.select()}
        value={amount}
        onChange={(event) => setAmount(event.target.value)}
        aria-invalid={Boolean(problem)}
        aria-describedby={`${id}-problem`}
      />
      <Problem id={`${id}-problem`}>{problem}</Problem>
      <div className={styles.buttons}>
        <button type="submit" className={styles.confirm}>
          Confirmar
        </button>
        <button type="button" className={styles.action} onClick={onSkip}>
          Omitir este mes
        </button>
        <button type="button" className={styles.action} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
