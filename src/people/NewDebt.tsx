import { type FormEvent, useId, useState } from 'react'
import { flushSync } from 'react-dom'
import { type Kind, kindOptions, MAX_CENTS, MAX_NOTE } from '../movements/movement.ts'
import { AddByName } from '../shared/AddByName.tsx'
import { type Day, isDay } from '../shared/dates.ts'
import styles from '../shared/fields.module.css'
import { AmountField, Field, focusFirstProblem, Options } from '../shared/fields.tsx'
import { parseMoney } from '../shared/money.ts'
import { SaveBar } from '../shared/SaveBar.tsx'
import { MAX_PERSON_NAME, type SavedPerson } from './debts.ts'
import peopleStyles from './NewDebt.module.css'
import { type DebtValues, type Direction, directions, findNameProblem } from './PersonForm.tsx'

type NewDebtProps = {
  people: SavedPerson[]
  /** Agrega a alguien y responde su id. */
  onAddPerson: (name: string) => string
  /** Lo que ya se había escrito antes de elegir Deuda. */
  start: { amount: string; note: string }
  defaultDate: Day
  /** Vuelve al formulario de un gasto o un ingreso. */
  onKind: (kind: Kind) => void
  onSave: (personId: string, values: DebtValues) => void
}

/** Anotar una deuda desde el botón +, sin pasar antes por la persona. */
export function NewDebt(props: NewDebtProps) {
  const { people, onAddPerson, start, defaultDate, onKind, onSave } = props
  const [amount, setAmount] = useState(start.amount)
  const [note, setNote] = useState(start.note)
  const [personId, setPersonId] = useState('')
  const [direction, setDirection] = useState<Direction>('owed')
  const [date, setDate] = useState(defaultDate)
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const id = useId()

  const cents = parseMoney(amount)
  const isValid = cents !== null && cents > 0 && cents <= MAX_CENTS
  const problems = {
    amount: isValid ? undefined : 'Escribí un monto, por ejemplo 12.500',
    person: personId ? undefined : 'Elegí una persona',
    date: isDay(date) ? undefined : 'Elegí una fecha',
  }
  const shown: Partial<typeof problems> = wasSubmitted ? problems : {}

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (!isValid || Object.values(problems).some(Boolean)) return focusFirstProblem(form)
    onSave(personId, { cents: direction === 'owed' ? cents : -cents, date, note: note.trim() })
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Options<Kind | 'debt'>
        legend="Tipo"
        options={[...kindOptions, ['debt', 'Deuda']]}
        value="debt"
        onChange={(kind) => kind !== 'debt' && onKind(kind)}
      />
      <AmountField
        id={`${id}-amount`}
        value={amount}
        onChange={setAmount}
        problem={shown.amount}
        autoFocus
      />
      <Field
        label="Descripción"
        autoComplete="off"
        maxLength={MAX_NOTE}
        placeholder="Regalos, entradas…"
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className={peopleStyles.who} data-invalid={Boolean(shown.person)}>
        <Options
          legend="Con quién"
          options={people
            .toSorted((a, b) => a.name.localeCompare(b.name, 'es'))
            .map(({ id, name }): [string, string] => [id, name])}
          value={personId}
          onChange={setPersonId}
          problem={shown.person}
        />
        <AddByName
          label="Otra persona"
          maxLength={MAX_PERSON_NAME}
          findProblem={(name) => findNameProblem(people, name)}
          onAdd={(name) => setPersonId(onAddPerson(name))}
        />
      </div>
      <Options legend="Quién debe" options={directions} value={direction} onChange={setDirection} />
      <Field
        label="Fecha"
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        problem={shown.date}
      />
      <SaveBar />
    </form>
  )
}
