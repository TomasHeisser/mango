import { type FormEvent, useId, useState } from 'react'
import { flushSync } from 'react-dom'
import { CategoryPicker } from '../categories/CategoryPicker.tsx'
import { type Category, selectable } from '../categories/category.ts'
import { type Day, type Month, monthOf } from '../shared/dates.ts'
import styles from '../shared/fields.module.css'
import { AmountField, Field, focusFirstProblem, Options } from '../shared/fields.tsx'
import { moneyToText, parseMoney } from '../shared/money.ts'
import { SaveBar } from '../shared/SaveBar.tsx'
import type { FormValues } from './draft.ts'
import { findProblems, kindOptions, MAX_NOTE, type Movement, methodOptions } from './movement.ts'
import { type Past, suggestCategory, suggestNotes } from './suggest.ts'

type MovementFormProps = {
  categories: Category[]
  /** Cuántas veces se usó cada categoría, para mostrar primero las habituales. */
  uses?: Map<string, number>
  /** Movimientos anteriores, para sugerir a partir de la descripción. */
  history?: Past[]
  defaultDate: Day
  /** Un mes cerrado no acepta movimientos. */
  isLocked?: (month: Month) => boolean
  /** El movimiento que se corrige. Sin esto, el formulario empieza vacío. */
  initial?: Movement
  /** Lo que había quedado a medio cargar. */
  draft?: FormValues | undefined
  onChange?: (values: FormValues) => void
  onSave: (movement: Movement) => void
}

const emptyValues: FormValues = {
  kind: 'expense',
  amount: '',
  categoryId: '',
  note: '',
  method: 'bank',
}

export function MovementForm({
  categories,
  uses,
  history = [],
  defaultDate,
  isLocked,
  initial,
  draft,
  onChange,
  onSave,
}: MovementFormProps) {
  const [values, setValues] = useState<FormValues>(
    () => draft ?? (initial ? { ...initial, amount: moneyToText(initial.cents) } : emptyValues),
  )
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const id = useId()

  const { kind, amount, note, method } = values
  // Solo mientras no se elija una: la sugerencia nunca cambia lo que ya se decidió.
  const suggested = values.categoryId
    ? undefined
    : suggestCategory(note, history, selectable(categories, kind))
  const categoryId = values.categoryId || suggested || ''
  const date = values.date ?? defaultDate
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
  const problems = wasSubmitted
    ? findProblems({ ...movement, cents }, recurringMonth, isLocked)
    : {}

  function set(changes: Partial<FormValues>) {
    const next = { ...values, ...changes }
    setValues(next)
    onChange?.(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    // Los problemas tienen que estar en la pantalla para poder ir al primero.
    flushSync(() => setWasSubmitted(true))
    const found = findProblems({ ...movement, cents }, recurringMonth, isLocked)
    if (cents !== null && Object.keys(found).length === 0) onSave({ ...movement, cents })
    else focusFirstProblem(form)
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Options
        legend="Tipo"
        options={kindOptions}
        value={kind}
        // Las categorías de gastos y de ingresos son distintas.
        onChange={(kind) => set({ kind, categoryId: '' })}
      />

      <AmountField
        id={`${id}-amount`}
        value={amount}
        onChange={(amount) => set({ amount })}
        problem={problems.cents}
        autoFocus={!initial}
      />

      <Field
        label="Descripción (opcional)"
        autoComplete="off"
        maxLength={MAX_NOTE}
        value={note}
        onChange={(event) => set({ note: event.target.value })}
        completions={suggestNotes(note, history, kind)}
      />

      <CategoryPicker
        key={kind}
        categories={categories}
        kind={kind}
        value={categoryId}
        onChange={(categoryId) => set({ categoryId })}
        uses={uses}
        suggested={suggested}
        problem={problems.categoryId}
      />

      <div className={styles.row}>
        <Field
          label="Fecha"
          type="date"
          value={date}
          onChange={(event) => set({ date: event.target.value })}
          problem={problems.date}
        />
        <Options
          legend="Medio"
          options={methodOptions}
          value={method}
          onChange={(method) => set({ method })}
        />
      </div>

      <SaveBar />
    </form>
  )
}
