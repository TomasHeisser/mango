import { type FormEvent, useId, useState } from 'react'
import { flushSync } from 'react-dom'
import { CategoryPicker } from '../categories/CategoryPicker.tsx'
import type { Category } from '../categories/category.ts'
import { kindOptions, methodOptions } from '../movements/movement.ts'
import type { SavedDebt, SavedPerson } from '../people/debts.ts'
import { SplitFields } from '../people/SplitFields.tsx'
import { noSplit, onlyWith, readSplit, type SplitValues } from '../people/split.ts'
import { addMonths, formatMonth, type Month, monthOf, today } from '../shared/dates.ts'
import styles from '../shared/fields.module.css'
import { AmountField, Field, focusFirstProblem, Options, SelectField } from '../shared/fields.tsx'
import { parseMoney } from '../shared/money.ts'
import { SaveBar } from '../shared/SaveBar.tsx'
import type { RecurringValues } from './draft.ts'
import {
  type Frequency,
  findRecurringProblems,
  frequencies,
  MAX_NAME,
  type Recurring,
  type RecurringProblems,
} from './recurring.ts'
import { splitToText } from './savedSplit.ts'

type RecurringFormProps = {
  categories: Category[]
  /** Cuántas veces se usó cada categoría, para mostrar primero las habituales. */
  uses: Map<string, number>
  /** Con qué empieza el formulario. */
  start: RecurringValues
  onChange: (values: RecurringValues) => void
  /** El fijo que se cambia, si no es uno nuevo. */
  initial?: Recurring
  people: SavedPerson[]
  /** Lo anotado con ellas, para mostrar primero a las habituales. */
  debts: SavedDebt[]
  onAddPerson: (name: string) => string
  /** Cómo se dividió la última vez, si todavía no se guardó con quién. */
  usualSplit: SplitValues | undefined
  /** El último grupo con el que se dividió algo. */
  lastGroup: SplitValues | undefined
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

export function RecurringForm(props: RecurringFormProps) {
  const { categories, uses, people, start, initial, order, onChange, onSave } = props
  const thisMonth = monthOf(today())
  const [values, setValues] = useState(start)
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const id = useId()

  const { kind, name, amount, categoryId, every, day, end, method } = values
  const firstMonth = values.start ?? thisMonth
  const cents = parseMoney(amount)
  const recurring = {
    kind,
    name: name.trim(),
    categoryId,
    every,
    day: day.trim() ? Number(day) : null,
    start: firstMonth,
    end,
    method,
    order: initial?.order ?? order,
    paused: initial?.paused ?? false,
    ...(values.split && { split: splitToText(values.split) }),
  }
  const split = onlyWith(values.split ?? props.usualSplit, people)
  const problems = wasSubmitted ? find() : {}

  function find(): RecurringProblems & { split?: string } {
    const found = findRecurringProblems({ ...recurring, cents })
    if (kind === 'income' || !split || !cents || found.cents) return found
    const { problem } = readSplit(cents, split)
    return problem ? { ...found, split: problem } : found
  }

  function set(changes: Partial<RecurringValues>) {
    const next = { ...values, ...changes }
    setValues(next)
    onChange(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (cents !== null && Object.keys(find()).length === 0) onSave({ ...recurring, cents })
    else focusFirstProblem(form)
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Options
        isJoined
        legend="Tipo"
        options={kindOptions}
        value={kind}
        onChange={(next) => next !== kind && set({ kind: next, categoryId: '' })}
      />
      <Field
        label="Nombre"
        autoComplete="off"
        maxLength={MAX_NAME}
        value={name}
        onChange={(event) => set({ name: event.target.value })}
        problem={problems.name}
      />
      <AmountField
        id={`${id}-amount`}
        value={amount}
        onChange={(amount) => set({ amount })}
        problem={problems.cents}
      />
      <CategoryPicker
        key={kind}
        categories={categories}
        uses={uses}
        kind={kind}
        value={categoryId}
        onChange={(categoryId) => set({ categoryId })}
        problem={problems.categoryId}
      />
      {/* Es una propuesta: la deuda se anota al pagarlo, y ahí se dice quién pagó. */}
      {kind === 'expense' && (
        <SplitFields
          people={people}
          debts={props.debts}
          onAddPerson={props.onAddPerson}
          total={cents ?? 0}
          value={split ?? noSplit}
          onChange={(split) => set({ split })}
          canOthersPay={false}
          lastGroup={props.lastGroup}
          problem={problems.split}
        />
      )}
      <div className={styles.pair}>
        <SelectField
          label="Se repite"
          options={frequencyOptions}
          value={String(every)}
          onChange={(value) => set({ every: Number(value) as Frequency })}
        />
        <Field
          label="Día del mes (opcional)"
          inputMode="numeric"
          autoComplete="off"
          maxLength={2}
          value={day}
          onChange={(event) => set({ day: event.target.value })}
          problem={problems.day}
        />
      </div>
      <SelectField
        label="Primer mes"
        options={monthOptions(addMonths(thisMonth, -12), 25, firstMonth)}
        value={firstMonth}
        onChange={(start) => set({ start })}
        problem={problems.start}
      />
      <SelectField
        label="Último mes"
        options={[['', 'Sin fin'], ...monthOptions(firstMonth, 36, end)]}
        value={end ?? ''}
        onChange={(value) => set({ end: value || null })}
        problem={problems.end}
      />
      <Options
        isJoined
        legend="Medio"
        options={methodOptions}
        value={method}
        onChange={(method) => set({ method })}
      />
      <SaveBar />
    </form>
  )
}
