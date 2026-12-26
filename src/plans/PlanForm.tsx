import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { type Category, selectable } from '../categories/category.ts'
import { MAX_CENTS } from '../movements/movement.ts'
import { Field, focusFirstProblem, MoneyField, Options, SelectField } from '../shared/fields.tsx'
import styles from '../shared/ledger.module.css'
import { type Currency, moneyToText, parseMoney } from '../shared/money.ts'
import { MAX_PLAN_NAME, type Plan, type SavedPlan } from './plans.ts'

const currencies: [Currency, string][] = [
  ['USD', 'Dólares'],
  ['ARS', 'Pesos'],
]
/** La categoría inicial para pagar deudas, si la persona no la archivó. */
const USUAL = 'deudas'

type PlanFormProps = {
  categories: Category[]
  /** El que se corrige. Su moneda ya no cambia: los pagos están en ella. */
  initial?: SavedPlan
  onSave: (plan: Plan) => void
  onCancel: () => void
}

export function PlanForm({ categories, initial, onSave, onCancel }: PlanFormProps) {
  const options = selectable(categories, 'expense', initial?.categoryId)
  const usual = options.find(({ id }) => id === USUAL) ?? options[0]
  const [name, setName] = useState(initial?.name ?? '')
  const [currency, setCurrency] = useState<Currency>(initial?.currency ?? 'USD')
  const [amount, setAmount] = useState(initial ? moneyToText(initial.total) : '')
  const [categoryId, setCategoryId] = useState(initial?.categoryId ?? usual?.id ?? '')
  const [wasSubmitted, setWasSubmitted] = useState(false)

  const total = parseMoney(amount)
  const isValid = total !== null && total > 0 && total <= MAX_CENTS

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (!name.trim() || !isValid || !categoryId) focusFirstProblem(form)
    else onSave({ name: name.trim(), total, currency, categoryId })
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Field
        label="Nombre"
        autoComplete="off"
        maxLength={MAX_PLAN_NAME}
        autoFocus={!initial}
        value={name}
        onChange={(event) => setName(event.target.value)}
        problem={wasSubmitted && !name.trim() ? 'Escribí un nombre' : undefined}
      />
      {!initial && (
        <Options
          isJoined
          legend="Moneda"
          options={currencies}
          value={currency}
          onChange={setCurrency}
        />
      )}
      <MoneyField
        label={initial ? 'Total' : 'Cuánto debés hoy'}
        value={amount}
        onChange={setAmount}
        problem={wasSubmitted && !isValid ? 'Escribí un monto, por ejemplo 1.500' : undefined}
      />
      <SelectField
        label="Categoría de los pagos"
        options={options.map(({ id, name }) => [id, name] as const)}
        value={categoryId}
        onChange={setCategoryId}
      />
      <div className={styles.buttons}>
        <button type="submit" className={styles.save}>
          Guardar
        </button>
        <button type="button" className={styles.action} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
