import { type FormEvent, useId, useState } from 'react'
import { CategoryPicker } from '../categories/CategoryPicker.tsx'
import type { Category } from '../categories/category.ts'
import { type Kind, kindOptions, type Method, methodOptions } from '../movements/movement.ts'
import { addMonths, formatMonth, type Month, monthOf, today } from '../shared/dates.ts'
import styles from '../shared/fields.module.css'
import { AmountField, Field, Options, SelectField } from '../shared/fields.tsx'
import { moneyToText, parseMoney } from '../shared/money.ts'
import {
  type Frequency,
  findRecurringProblems,
  frequencies,
  MAX_NAME,
  type Recurring,
} from './recurring.ts'

type RecurringFormProps = {
  categories: Category[]
  /** El fijo que se cambia. Sin esto, el formulario empieza vacío. */
  initial?: Recurring
  /** El lugar que ocupa uno nuevo. */
  order: number
  onSave: (recurring: Recurring) => void
}

const frequencyOptions = frequencies.map(([months, name]) => [String(months), name] as const)

/** Opciones de meses desde uno dado. Safari en Mac no tiene un campo propio para elegir un mes. */
function monthOptions(from: Month, count: number, current: Month | null) {
  const months = Array.from({ length: count }, (_, index) => addMonths(from, index))
  if (current && !months.includes(current)) months.push(current)
  return months.sort().map((month) => [month, formatMonth(month)] as const)
}

export function RecurringForm({ categories, initial, order, onSave }: RecurringFormProps) {
  const thisMonth = monthOf(today())
  const [kind, setKind] = useState<Kind>(initial?.kind ?? 'expense')
  const [name, setName] = useState(initial?.name ?? '')
  const [amount, setAmount] = useState(initial ? moneyToText(initial.cents) : '')
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? '')
  const [every, setEvery] = useState<Frequency>(initial?.every ?? 1)
  const [day, setDay] = useState(initial?.day?.toString() ?? '')
  const [start, setStart] = useState(initial?.start ?? thisMonth)
  const [end, setEnd] = useState(initial?.end ?? null)
  const [method, setMethod] = useState<Method>(initial?.method ?? 'bank')
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const id = useId()

  const cents = parseMoney(amount)
  const recurring = {
    kind,
    name: name.trim(),
    categoryId,
    every,
    day: day.trim() ? Number(day) : null,
    start,
    end,
    method,
    order: initial?.order ?? order,
    paused: initial?.paused ?? false,
  }
  const problems = wasSubmitted ? findRecurringProblems({ ...recurring, cents }) : {}

  function changeKind(next: Kind) {
    setKind(next)
    setCategoryId('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWasSubmitted(true)
    const found = findRecurringProblems({ ...recurring, cents })
    if (cents !== null && Object.keys(found).length === 0) onSave({ ...recurring, cents })
    else if (found.name) document.getElementById(`${id}-name`)?.focus()
    else if (found.cents) document.getElementById(`${id}-amount`)?.focus()
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Options legend="Tipo" options={kindOptions} value={kind} onChange={changeKind} />
      <Field
        id={`${id}-name`}
        label="Nombre"
        autoComplete="off"
        maxLength={MAX_NAME}
        value={name}
        onChange={(event) => setName(event.target.value)}
        problem={problems.name}
      />
      <AmountField
        id={`${id}-amount`}
        value={amount}
        onChange={setAmount}
        problem={problems.cents}
      />
      <CategoryPicker
        key={kind}
        categories={categories}
        kind={kind}
        value={categoryId}
        onChange={setCategoryId}
        problem={problems.categoryId}
      />
      <div className={styles.row}>
        <SelectField
          label="Se repite"
          options={frequencyOptions}
          value={String(every)}
          onChange={(value) => setEvery(Number(value) as Frequency)}
        />
        <Field
          label="Día de vencimiento (opcional)"
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          value={day}
          onChange={(event) => setDay(event.target.value)}
          problem={problems.day}
        />
      </div>
      <div className={styles.row}>
        <SelectField
          label="Primer mes"
          options={monthOptions(addMonths(thisMonth, -12), 25, start)}
          value={start}
          onChange={setStart}
          problem={problems.start}
        />
        <SelectField
          label="Último mes"
          options={[['', 'Sin fin'], ...monthOptions(start, 36, end)]}
          value={end ?? ''}
          onChange={(value) => setEnd(value || null)}
          problem={problems.end}
        />
      </div>
      <Options legend="Medio" options={methodOptions} value={method} onChange={setMethod} />
      <button type="submit" className={styles.save}>
        Guardar
      </button>
    </form>
  )
}
