import { IconDots, IconX } from '@tabler/icons-react'
import { type FormEvent, useId, useState } from 'react'
import { flushSync } from 'react-dom'
import type { DebtDraft } from '../movements/draft.ts'
import { MAX_CENTS, MAX_NOTE } from '../movements/movement.ts'
import { AddByName } from '../shared/AddByName.tsx'
import { Badge } from '../shared/Badge.tsx'
import { DateField } from '../shared/DateField.tsx'
import { Disclosure } from '../shared/Disclosure.tsx'
import { type Day, isDay } from '../shared/dates.ts'
import styles from '../shared/fields.module.css'
import { AmountField, Field, focusFirstProblem, Options } from '../shared/fields.tsx'
import { MoneyInput } from '../shared/MoneyInput.tsx'
import { formatMoney, moneyToText, parseMoney } from '../shared/money.ts'
import { SaveBar } from '../shared/SaveBar.tsx'
import { PLACES, TileButton, Tiles } from '../shared/Tiles.tsx'
import { listed } from '../shared/text.ts'
import { type Debt, MAX_PERSON_NAME, type SavedPerson } from './debts.ts'
import { atHand, byUse } from './frequent.ts'
import peopleStyles from './NewDebt.module.css'
import { directions, findNameProblem } from './PersonForm.tsx'
import splitStyles from './SplitFields.module.css'
import { shareOut } from './split.ts'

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
  onSave: (debts: Debt[]) => void
}

/** La fecha está vacía mientras no se la cambie: así un borrador de ayer no se guarda con la de ayer. */
export type DebtFields = { amount: string; note: string } & DebtDraft

const manyDirections: typeof directions = [
  ['owed', 'Me deben'],
  ['owing', 'Les debo'],
]

/** Qué se va a anotar, para verlo antes de guardar. */
function describe(each: number[], names: string[]): string {
  const total = formatMoney(each.reduce((sum, cents) => sum + cents, 0))
  const [first = 0] = each
  return each.every((cents) => cents === first)
    ? `${formatMoney(first)} cada una, ${total} en total`
    : `${listed(names.map((name, index) => `${name} ${formatMoney(each[index] ?? 0)}`))}. En total, ${total}`
}

/** Anotar una deuda desde el botón +, sin pasar antes por la persona. */
export function NewDebt(props: NewDebtProps) {
  const { people, uses, onAddPerson, start, onChange, defaultDate, autoFocus, onSave } = props
  const [values, setValues] = useState(start)
  const { amount, note, personIds = [], isShared = true, amounts = {} } = values
  const { direction = 'owed', date = defaultDate } = values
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

  const toggle = (id: string) =>
    set({
      personIds: personIds.includes(id)
        ? personIds.filter((one) => one !== id)
        : [...personIds, id],
      amounts: Object.fromEntries(Object.entries(amounts).filter(([one]) => one !== id)),
    })

  const cents = parseMoney(amount) ?? 0
  const isMany = personIds.length > 1
  /** Lo que se le anota a cada persona, en el orden en que se eligieron. */
  const even = isMany && isShared ? shareOut(cents, personIds.length) : cents
  const each = personIds.map((id) => {
    const own = isMany ? amounts[id] : undefined
    return own === undefined ? even : (parseMoney(own) ?? 0)
  })
  const problems = {
    amount: cents > 0 && cents <= MAX_CENTS ? undefined : 'Escribí un monto, por ejemplo 12.500',
    person: personIds.length > 0 ? undefined : 'Elegí una persona',
    each: each.every((one) => one > 0 && one <= MAX_CENTS)
      ? undefined
      : 'Escribí cuánto le toca a cada persona',
    date: isDay(date) ? undefined : 'Elegí una fecha',
  }
  const shown: Partial<typeof problems> = wasSubmitted ? problems : {}

  const chosen = personIds.map((id) => people.find((one) => one.id === id)?.name ?? '')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (Object.values(problems).some(Boolean)) return focusFirstProblem(form)
    const sign = direction === 'owed' ? 1 : -1
    onSave(
      personIds.map((personId, index) => ({
        personId,
        cents: sign * (each[index] ?? 0),
        date,
        note: note.trim(),
      })),
    )
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <AmountField
        id={`${id}-amount`}
        value={amount}
        // Los montos ajustados eran del reparto anterior.
        onChange={(amount) => set({ amount, amounts: {} })}
        problem={shown.amount}
        autoFocus={autoFocus}
      />
      <div className={styles.when}>
        <Options
          isJoined
          legend="Quién debe"
          options={isMany ? manyDirections : directions}
          value={direction}
          onChange={(direction) => set({ direction })}
        />
        <DateField
          label="Fecha"
          value={date}
          onChange={(date) => set({ date })}
          problem={shown.date}
        />
      </div>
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
          tiles={(isOpen ? ordered : atHand(ordered, personIds)).map(({ id, name }) => ({
            value: id,
            name,
            icon: name.charAt(0).toUpperCase(),
            tone: 'persona',
          }))}
          value={personIds}
          onChange={toggle}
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
        {isMany && (
          <div className={peopleStyles.shares} data-invalid={Boolean(!shown.amount && shown.each)}>
            <Options
              isJoined
              legend="El monto es"
              options={[
                ['shared', 'Entre todas'],
                ['each', 'Para cada una'],
              ]}
              value={isShared ? 'shared' : 'each'}
              onChange={(next) => set({ isShared: next === 'shared', amounts: {} })}
              problem={shown.amount ? undefined : shown.each}
            />
            {!problems.amount && !problems.each && (
              <p className={peopleStyles.result}>{describe(each, chosen)}</p>
            )}
            <Disclosure isQuiet summary="Ajustar el monto de cada una">
              <div className={splitStyles.shares}>
                {personIds.map((id, index) => (
                  <div key={id}>
                    <Badge tone="persona">{chosen[index]?.charAt(0).toUpperCase()}</Badge>
                    <span className={splitStyles.name}>{chosen[index]}</span>
                    <MoneyInput
                      className={`${styles.input} ${splitStyles.amount}`}
                      aria-label={`Le toca a ${chosen[index]}`}
                      value={amounts[id] ?? (even ? moneyToText(even) : '')}
                      onFocus={(event) => event.target.select()}
                      onChange={(own) => set({ amounts: { ...amounts, [id]: own } })}
                    />
                  </div>
                ))}
              </div>
              {Object.keys(amounts).length > 0 && (
                <button
                  type="button"
                  className={splitStyles.even}
                  onClick={() => set({ amounts: {} })}
                >
                  Volver a montos iguales
                </button>
              )}
            </Disclosure>
          </div>
        )}
      </div>
      <AddByName
        label="Otra persona"
        maxLength={MAX_PERSON_NAME}
        findProblem={(name) => findNameProblem(people, name)}
        onAdd={(name) => set({ personIds: [...personIds, onAddPerson(name)] })}
      />
      <SaveBar />
    </form>
  )
}
