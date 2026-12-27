import { IconDots, IconX } from '@tabler/icons-react'
import { type FormEvent, useId, useState } from 'react'
import { flushSync } from 'react-dom'
import type { DebtDraft } from '../movements/draft.ts'
import { MAX_CENTS, MAX_NOTE } from '../movements/movement.ts'
import { AddByName } from '../shared/AddByName.tsx'
import { DateField } from '../shared/DateField.tsx'
import { type Day, isDay } from '../shared/dates.ts'
import styles from '../shared/fields.module.css'
import { AmountField, Field, focusFirstProblem, Options } from '../shared/fields.tsx'
import { parseMoney } from '../shared/money.ts'
import { SaveBar } from '../shared/SaveBar.tsx'
import { PLACES, TileButton, Tiles } from '../shared/Tiles.tsx'
import { MAX_PERSON_NAME, type SavedPerson } from './debts.ts'
import { atHand, byUse } from './frequent.ts'
import peopleStyles from './NewDebt.module.css'
import { type DebtValues, directions, findNameProblem } from './PersonForm.tsx'

type NewDebtProps = {
  people: SavedPerson[]
  /** Cuántas veces se anotó algo con cada una, para mostrar primero las habituales. */
  uses: Map<string, number>
  /** Agrega a alguien y responde su id. */
  onAddPerson: (name: string) => string
  /** Lo que ya se había escrito, y la persona que se estaba mirando. */
  start: DebtFields
  /** Avisa cada cambio, para no perderlo si se pasa a otra pantalla. */
  onChange: (values: DebtFields) => void
  defaultDate: Day
  /** Abre el teclado en el monto. */
  autoFocus: boolean
  onSave: (personId: string, values: DebtValues) => void
}

/** La fecha está vacía mientras no se la cambie: así un borrador de ayer no se guarda con la de ayer. */
export type DebtFields = { amount: string; note: string } & DebtDraft

/** Anotar una deuda desde el botón +, sin pasar antes por la persona. */
export function NewDebt(props: NewDebtProps) {
  const { people, uses, onAddPerson, start, onChange, defaultDate, autoFocus, onSave } = props
  const [values, setValues] = useState(start)
  const { amount, note, personId = '', direction = 'owed', date = defaultDate } = values
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  // Queda como al abrir: los círculos no cambian de lugar mientras se está por tocar uno.
  const [firstUses] = useState(uses)
  const ordered = byUse(people, firstUses)
  const id = useId()

  function set(changes: Partial<DebtFields>) {
    const next = { ...values, ...changes }
    setValues(next)
    onChange(next)
  }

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
        onChange={(amount) => set({ amount })}
        problem={shown.amount}
        autoFocus={autoFocus}
      />
      <Options
        isJoined
        legend="Quién debe"
        options={directions}
        value={direction}
        onChange={(direction) => set({ direction })}
      />
      <Field
        label="Descripción (opcional)"
        autoComplete="off"
        maxLength={MAX_NOTE}
        value={note}
        onChange={(event) => set({ note: event.target.value })}
      />
      <div className={peopleStyles.who} data-invalid={Boolean(shown.person)}>
        <Tiles
          legend="Con quién"
          name={`${id}-person`}
          tiles={(isOpen ? ordered : atHand(ordered, [personId])).map(({ id, name }) => ({
            value: id,
            name,
            icon: name.charAt(0).toUpperCase(),
            tone: 'persona',
          }))}
          value={personId}
          onChange={(personId) => set({ personId })}
          problem={shown.person}
        >
          {people.length > PLACES && (
            <TileButton
              name={isOpen ? 'Menos' : 'Más'}
              icon={isOpen ? <IconX size={25} /> : <IconDots size={25} />}
              isOpen={isOpen}
              onClick={() => setIsOpen(!isOpen)}
            />
          )}
        </Tiles>
        <AddByName
          label="Otra persona"
          maxLength={MAX_PERSON_NAME}
          findProblem={(name) => findNameProblem(people, name)}
          onAdd={(name) => set({ personId: onAddPerson(name) })}
        />
      </div>
      <div className={styles.when}>
        <DateField
          label="Fecha"
          value={date}
          onChange={(date) => set({ date })}
          problem={shown.date}
        />
      </div>
      <SaveBar />
    </form>
  )
}
