import { type FormEvent, type ReactNode, useId, useState } from 'react'
import { type Category, selectable } from '../categories/category.ts'
import type { Day } from '../shared/dates.ts'
import { moneyToText, parseMoney } from '../shared/money.ts'
import styles from './MovementForm.module.css'
import { findProblems, type Kind, MAX_NOTE, type Method, type Movement } from './movement.ts'

type MovementFormProps = {
  categories: Category[]
  defaultDate: Day
  /** El movimiento que se corrige. Sin esto, el formulario empieza vacío. */
  initial?: Movement
  onSave: (movement: Movement) => void
}

const kinds: [Kind, string][] = [
  ['expense', 'Gasto'],
  ['income', 'Ingreso'],
]
const methods: [Method, string][] = [
  ['bank', 'Banco'],
  ['cash', 'Efectivo'],
]

export function MovementForm({ categories, defaultDate, initial, onSave }: MovementFormProps) {
  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'expense')
  const [amount, setAmount] = useState(initial ? moneyToText(initial.cents) : '')
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [date, setDate] = useState(initial?.date ?? defaultDate)
  const [method, setMethod] = useState<Method>(initial?.method ?? 'bank')
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const id = useId()

  const cents = parseMoney(amount)
  const movement = {
    kind,
    status: initial?.status ?? 'confirmed',
    date,
    categoryId,
    note: note.trim(),
    method,
  }
  // Los problemas se muestran recién al intentar guardar, no mientras se completa.
  const problems = wasSubmitted ? findProblems({ ...movement, cents }) : {}

  function changeKind(next: Kind) {
    setKind(next)
    // Las categorías de gastos y de ingresos son distintas.
    setCategoryId('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWasSubmitted(true)
    const found = findProblems({ ...movement, cents })
    if (cents !== null && Object.keys(found).length === 0) onSave({ ...movement, cents })
    else if (found.cents) document.getElementById(`${id}-amount`)?.focus()
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Options legend="Tipo" options={kinds} value={kind} onChange={changeKind} />

      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${id}-amount`}>
          Monto
        </label>
        <div className={styles.amount}>
          <span aria-hidden="true">$</span>
          <input
            id={`${id}-amount`}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0"
            // biome-ignore lint/a11y/noAutofocus: es la única tarea de la pantalla y ahorra un toque.
            autoFocus={!initial}
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
            aria-invalid={Boolean(problems.cents)}
            aria-describedby={`${id}-amount-problem`}
          />
        </div>
        <Problem id={`${id}-amount-problem`}>{problems.cents}</Problem>
      </div>

      <div>
        <Options
          legend="Categoría"
          options={selectable(categories, kind, initial?.categoryId).map((category) => [
            category.id,
            category.name,
          ])}
          value={categoryId}
          onChange={setCategoryId}
        />
        <Problem>{problems.categoryId}</Problem>
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor={`${id}-note`}>
          Descripción (opcional)
        </label>
        <input
          id={`${id}-note`}
          className={styles.input}
          autoComplete="off"
          maxLength={MAX_NOTE}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
      </div>

      <div className={styles.row}>
        <div className={styles.field}>
          <label className={styles.label} htmlFor={`${id}-date`}>
            Fecha
          </label>
          <input
            id={`${id}-date`}
            className={styles.input}
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            aria-invalid={Boolean(problems.date)}
            aria-describedby={`${id}-date-problem`}
          />
          <Problem id={`${id}-date-problem`}>{problems.date}</Problem>
        </div>
        <Options legend="Medio" options={methods} value={method} onChange={setMethod} />
      </div>

      <button type="submit" className={styles.save}>
        Guardar
      </button>
    </form>
  )
}

type OptionsProps<Value extends string> = {
  legend: string
  options: [Value, string][]
  value: Value | ''
  onChange: (value: Value) => void
}

/** Botones donde se elige uno solo. Son radios, así funcionan con las flechas del teclado. */
function Options<Value extends string>({ legend, options, value, onChange }: OptionsProps<Value>) {
  const name = useId()
  return (
    <fieldset className={styles.options}>
      <legend className={styles.label}>{legend}</legend>
      {options.map(([option, label]) => (
        <label key={option} className={styles.option}>
          <input
            className={styles.radio}
            type="radio"
            name={name}
            checked={option === value}
            onChange={() => onChange(option)}
          />
          {label}
        </label>
      ))}
    </fieldset>
  )
}

function Problem({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <p id={id} className={styles.problem} role="alert">
      {children}
    </p>
  )
}
