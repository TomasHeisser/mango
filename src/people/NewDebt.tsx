import { type FormEvent, useId, useState } from 'react'
import { flushSync } from 'react-dom'
import { MAX_CENTS, MAX_NOTE } from '../movements/movement.ts'
import { AddByName } from '../shared/AddByName.tsx'
import { DateField } from '../shared/DateField.tsx'
import { type Day, isDay } from '../shared/dates.ts'
import styles from '../shared/fields.module.css'
import { AmountField, Field, focusFirstProblem, Options } from '../shared/fields.tsx'
import { parseMoney } from '../shared/money.ts'
import { SaveBar } from '../shared/SaveBar.tsx'
import { Tiles } from '../shared/Tiles.tsx'
import { MAX_PERSON_NAME, type SavedPerson } from './debts.ts'
import peopleStyles from './NewDebt.module.css'
import { type DebtValues, type Direction, directions, findNameProblem } from './PersonForm.tsx'

type NewDebtProps = {
  people: SavedPerson[]
  /** Agrega a alguien y responde su id. */
  onAddPerson: (name: string) => string
  /** Lo que ya se había escrito antes de elegir Deuda, y la persona que se estaba mirando. */
  start: { amount: string; note: string; personId?: string | undefined }
  defaultDate: Day
  /** Abre el teclado en el monto. */
  autoFocus: boolean
  onSave: (personId: string, values: DebtValues) => void
}

/** Anotar una deuda desde el botón +, sin pasar antes por la persona. */
export function NewDebt(props: NewDebtProps) {
  const { people, onAddPerson, start, defaultDate, autoFocus, onSave } = props
  const [amount, setAmount] = useState(start.amount)
  const [note, setNote] = useState(start.note)
  const [personId, setPersonId] = useState(start.personId ?? '')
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
      <AmountField
        id={`${id}-amount`}
        value={amount}
        onChange={setAmount}
        problem={shown.amount}
        autoFocus={autoFocus}
      />
      <div className={peopleStyles.who} data-invalid={Boolean(shown.person)}>
        <Tiles
          legend="Con quién"
          name={`${id}-person`}
          tiles={people
            .toSorted((a, b) => a.name.localeCompare(b.name, 'es'))
            .map(({ id, name }) => ({
              value: id,
              name,
              icon: name.charAt(0).toUpperCase(),
              tone: 'persona',
            }))}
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
      <Options
        isJoined
        legend="Quién debe"
        options={directions}
        value={direction}
        onChange={setDirection}
      />
      <Field
        label="Descripción (opcional)"
        autoComplete="off"
        maxLength={MAX_NOTE}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className={styles.when}>
        <DateField label="Fecha" value={date} onChange={setDate} problem={shown.date} />
      </div>
      <SaveBar />
    </form>
  )
}
