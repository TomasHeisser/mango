import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { MAX_CENTS, MAX_NOTE } from '../movements/movement.ts'
import { DateField } from '../shared/DateField.tsx'
import { type Day, isDay } from '../shared/dates.ts'
import { Field, focusFirstProblem, MoneyField, Options } from '../shared/fields.tsx'
import styles from '../shared/ledger.module.css'
import { moneyToText, parseMoney } from '../shared/money.ts'
import type { SavedDebt } from './debts.ts'
import { type DebtValues, type Direction, directions } from './PersonForm.tsx'

type DebtFormProps = {
  defaultDate: Day
  initial?: SavedDebt
  onSave: (values: DebtValues) => void
  onCancel: () => void
  onRemove?: () => void
}

/** Una deuda que no sale de un gasto, como un préstamo. */
export function DebtForm({ defaultDate, initial, onSave, onCancel, onRemove }: DebtFormProps) {
  const [direction, setDirection] = useState<Direction>(
    initial && initial.cents < 0 ? 'owing' : 'owed',
  )
  const [amount, setAmount] = useState(initial ? moneyToText(Math.abs(initial.cents)) : '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [date, setDate] = useState(initial?.date ?? defaultDate)
  const [wasSubmitted, setWasSubmitted] = useState(false)

  const cents = parseMoney(amount)
  const isValid = cents !== null && cents > 0 && cents <= MAX_CENTS

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (!isValid || !isDay(date)) focusFirstProblem(form)
    else onSave({ cents: direction === 'owed' ? cents : -cents, date, note: note.trim() })
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Options
        isJoined
        legend="Quién debe"
        options={directions}
        value={direction}
        onChange={setDirection}
      />
      <MoneyField
        label="Monto"
        autoFocus={!initial}
        value={amount}
        onChange={setAmount}
        problem={wasSubmitted && !isValid ? 'Escribí un monto, por ejemplo 12.500' : undefined}
      />
      <Field
        label="Descripción (opcional)"
        autoComplete="off"
        maxLength={MAX_NOTE}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <DateField
        label="Fecha"
        value={date}
        onChange={setDate}
        problem={wasSubmitted && !isDay(date) ? 'Elegí una fecha' : undefined}
      />
      <div className={styles.buttons}>
        <button type="submit" className={styles.save}>
          Guardar
        </button>
        <button type="button" className={styles.action} onClick={onCancel}>
          Cancelar
        </button>
        {onRemove && (
          <button
            type="button"
            className={`${styles.action} ${styles.last} ${styles.danger}`}
            onClick={onRemove}
          >
            Borrar
          </button>
        )}
      </div>
    </form>
  )
}
