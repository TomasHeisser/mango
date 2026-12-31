import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { MAX_CENTS, MAX_NOTE } from '../movements/movement.ts'
import { DateField } from '../shared/DateField.tsx'
import { type Day, isDay } from '../shared/dates.ts'
import { Field, focusFirstProblem, MoneyField, Options, SelectField } from '../shared/fields.tsx'
import styles from '../shared/ledger.module.css'
import { parseMoney } from '../shared/money.ts'
import { plain } from '../shared/text.ts'

import { type Direction, MAX_PERSON_NAME, type Person, type SavedPerson } from './debts.ts'
import type { PersonValues } from './draft.ts'

import { byName, partnerOf } from './partners.ts'
import { readPhone } from './phone.ts'

export const directions: [Direction, string][] = [
  ['owed', 'Me debe'],
  ['owing', 'Le debo'],
]

/** Una anotación nueva. El monto es positivo si me debe. */
export type DebtValues = { cents: number; date: Day; note: string }

type PersonFormProps = {
  people: SavedPerson[]
  /** Con qué empieza el formulario. */
  start: PersonValues
  onChange: (values: PersonValues) => void
  /** Abre el teclado en el nombre. */
  autoFocus?: boolean
  /** A quien se corrige. Sin esto, es alguien nuevo. */
  initial?: SavedPerson
  /** Para la primera deuda, que se puede anotar al agregar a alguien. */
  defaultDate?: Day
  onSave: (person: Person, debt: DebtValues | undefined) => void
  onCancel: () => void
  onRemove?: (() => void) | undefined
}

export function findNameProblem(people: SavedPerson[], name: string, id?: string) {
  if (!name.trim()) return 'Escribí un nombre'
  const isTaken = people.some((other) => other.id !== id && plain(other.name) === plain(name))
  return isTaken ? 'Ya hay una persona con ese nombre' : undefined
}

export function PersonForm(props: PersonFormProps) {
  const { people, start, initial, defaultDate = '', autoFocus = false } = props
  const { onChange, onSave, onCancel, onRemove } = props
  const [values, setValues] = useState(start)
  const [wasSubmitted, setWasSubmitted] = useState(false)

  const { name, phone: phoneText, partnerId, direction, amount, note } = values
  const date = values.date ?? defaultDate
  const phone = readPhone(phoneText)
  const cents = amount.trim() ? parseMoney(amount) : 0
  const problems = {
    name: findNameProblem(people, name, initial?.id),
    phone:
      phoneText.trim() && !phone
        ? 'Escribilo con el código de área, por ejemplo 11 5555-1234'
        : undefined,
    amount:
      cents === null || cents > MAX_CENTS ? 'Escribí un monto, por ejemplo 12.500' : undefined,
    date: cents && !isDay(date) ? 'Elegí una fecha' : undefined,
  }
  const shown: Partial<typeof problems> = wasSubmitted ? problems : {}

  function set(changes: Partial<PersonValues>) {
    const next = { ...values, ...changes }
    setValues(next)
    onChange(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (Object.values(problems).some(Boolean)) return focusFirstProblem(form)
    onSave(
      { name: name.trim(), ...(phone && { phone }), ...(partnerId && { partnerId }) },
      cents ? { cents: direction === 'owed' ? cents : -cents, date, note: note.trim() } : undefined,
    )
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Field
        label="Nombre"
        autoComplete="off"
        maxLength={MAX_PERSON_NAME}
        autoFocus={autoFocus}
        value={name}
        onChange={(event) => set({ name: event.target.value })}
        problem={shown.name}
      />
      <Field
        label="WhatsApp, con código de área (opcional)"
        type="tel"
        autoComplete="off"
        maxLength={30}
        value={phoneText}
        onChange={(event) => set({ phone: event.target.value })}
        problem={shown.phone}
      />
      {initial && people.length > 1 && (
        <SelectField
          label="Paga junto con (opcional)"
          options={[
            ['', 'Nadie'],
            ...people
              .filter(({ id }) => id !== initial.id)
              .toSorted(byName)
              .map((one): [string, string] => {
                const other = partnerOf(one, people)
                const isTaken = other && other.id !== initial.id
                return [one.id, isTaken ? `${one.name} (hoy, con ${other.name})` : one.name]
              }),
          ]}
          value={partnerId}
          onChange={(partnerId) => set({ partnerId })}
        />
      )}
      {!initial && (
        <>
          <Options
            legend="Primera deuda (opcional)"
            options={directions}
            value={direction}
            onChange={(direction) => set({ direction })}
          />
          <MoneyField
            label="Monto"
            value={amount}
            onChange={(amount) => set({ amount })}
            problem={shown.amount}
          />
          <Field
            label="Descripción (opcional)"
            autoComplete="off"
            maxLength={MAX_NOTE}
            value={note}
            onChange={(event) => set({ note: event.target.value })}
          />
          <DateField
            label="Fecha"
            value={date}
            onChange={(date) => set({ date })}
            problem={shown.date}
          />
        </>
      )}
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
            Borrar persona
          </button>
        )}
      </div>
    </form>
  )
}
