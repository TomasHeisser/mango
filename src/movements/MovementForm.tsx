import { type FormEvent, useId, useState } from 'react'
import { flushSync } from 'react-dom'
import { CategoryPicker } from '../categories/CategoryPicker.tsx'
import type { Category } from '../categories/category.ts'
import { type Day, monthOf } from '../shared/dates.ts'
import styles from '../shared/fields.module.css'
import { AmountField, Field, focusFirstProblem, Options } from '../shared/fields.tsx'
import { moneyToText, parseMoney } from '../shared/money.ts'
import {
  findProblems,
  type Kind,
  kindOptions,
  MAX_NOTE,
  type Method,
  type Movement,
  methodOptions,
} from './movement.ts'

type MovementFormProps = {
  categories: Category[]
  /** Cuántas veces se usó cada categoría, para mostrar primero las habituales. */
  uses?: Map<string, number>
  defaultDate: Day
  /** El movimiento que se corrige. Sin esto, el formulario empieza vacío. */
  initial?: Movement
  onSave: (movement: Movement) => void
}

export function MovementForm({
  categories,
  uses,
  defaultDate,
  initial,
  onSave,
}: MovementFormProps) {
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
  const recurringMonth = initial?.recurringId ? monthOf(initial.date) : undefined
  // Los problemas se muestran recién al intentar guardar, no mientras se completa.
  const problems = wasSubmitted ? findProblems({ ...movement, cents }, recurringMonth) : {}

  function changeKind(next: Kind) {
    setKind(next)
    // Las categorías de gastos y de ingresos son distintas.
    setCategoryId('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    // Los problemas tienen que estar en la pantalla para poder ir al primero.
    flushSync(() => setWasSubmitted(true))
    const found = findProblems({ ...movement, cents }, recurringMonth)
    if (cents !== null && Object.keys(found).length === 0) onSave({ ...movement, cents })
    else focusFirstProblem(form)
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Options legend="Tipo" options={kindOptions} value={kind} onChange={changeKind} />

      <AmountField
        id={`${id}-amount`}
        value={amount}
        onChange={setAmount}
        problem={problems.cents}
        autoFocus={!initial}
      />

      <CategoryPicker
        key={kind}
        categories={categories}
        kind={kind}
        value={categoryId}
        onChange={setCategoryId}
        uses={uses}
        problem={problems.categoryId}
      />

      <Field
        label="Descripción (opcional)"
        autoComplete="off"
        maxLength={MAX_NOTE}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />

      <div className={styles.row}>
        <Field
          label="Fecha"
          type="date"
          value={date}
          onChange={(event) => setDate(event.target.value)}
          problem={problems.date}
        />
        <Options legend="Medio" options={methodOptions} value={method} onChange={setMethod} />
      </div>

      <button type="submit" className={styles.save}>
        Guardar
      </button>
    </form>
  )
}
