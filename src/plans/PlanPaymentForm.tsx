import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { findProblems, type Method, methodOptions } from '../movements/movement.ts'
import { type Day, isDay, type Month } from '../shared/dates.ts'
import { Field, focusFirstProblem, MoneyField, Options } from '../shared/fields.tsx'
import styles from '../shared/ledger.module.css'
import { parseMoney } from '../shared/money.ts'
import { DollarField } from './DollarField.tsx'
import type { Payment } from './pay.ts'
import type { SavedPlan } from './plans.ts'

type Source = 'pesos' | 'savings'
const sources: [Source, string][] = [
  ['pesos', 'Los compré para esto'],
  ['savings', 'De mis ahorros'],
]

type PlanPaymentFormProps = {
  plan: SavedPlan
  /** Lo que falta pagar, en la moneda del plan. */
  left: number
  /** Cuántos dólares hay ahorrados. */
  savings: number
  defaultDate: Day
  isLocked: (month: Month) => boolean
  onSave: (payment: Payment) => void
  onCancel: () => void
}

export function PlanPaymentForm(props: PlanPaymentFormProps) {
  const { plan, left, savings, defaultDate, isLocked, onSave, onCancel } = props
  const inDollars = plan.currency === 'USD'
  const [source, setSource] = useState<Source>('pesos')
  const [pesos, setPesos] = useState('')
  const [dollars, setDollars] = useState('')
  const [date, setDate] = useState(defaultDate)
  const [method, setMethod] = useState<Method>('bank')
  const [wasSubmitted, setWasSubmitted] = useState(false)

  const isFromSavings = inDollars && savings > 0 && source === 'savings'
  const cents = isFromSavings ? 0 : parseMoney(pesos)
  const usd = inDollars ? parseMoney(dollars) : 0
  const problems = wasSubmitted ? find() : {}

  function find(): { cents?: string; usd?: string; date?: string } {
    const { categoryId } = plan
    const movement = { kind: 'expense', status: 'confirmed', note: '', method } as const
    const found = isFromSavings
      ? isDay(date)
        ? {}
        : { date: 'Elegí una fecha' }
      : findProblems({ ...movement, cents, date, categoryId }, undefined, isLocked)
    const paid = inDollars ? usd : cents
    // Sin decir cuánto falta: los montos pueden estar ocultos.
    const isTooMuch = paid !== null && paid > left && 'Es más de lo que falta pagar'
    if (!inDollars) return isTooMuch ? { ...found, cents: isTooMuch } : found
    if (!usd) return { ...found, usd: 'Escribí cuántos dólares entregaste' }
    if (isTooMuch) return { ...found, usd: isTooMuch }
    if (isFromSavings && usd > savings) return { ...found, usd: 'Es más de lo que tenés ahorrado' }
    return found
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (cents === null || usd === null || Object.keys(find()).length > 0) focusFirstProblem(form)
    else onSave({ date, method, cents, usd, isFromSavings })
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {inDollars && savings > 0 && (
        <Options
          isJoined
          legend="De dónde salieron los dólares"
          options={sources}
          value={source}
          onChange={setSource}
        />
      )}
      {!isFromSavings && (
        <MoneyField
          label={inDollars ? 'Cuántos pesos te costó' : 'Cuánto pagaste'}
          autoFocus
          value={pesos}
          onChange={setPesos}
          problem={problems.cents ?? ''}
        />
      )}
      {inDollars && (
        <DollarField
          label="Cuántos dólares entregaste"
          value={dollars}
          onChange={setDollars}
          cents={cents}
          date={date}
          isBuying
          problem={problems.usd}
        />
      )}
      <Field
        label="Fecha"
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        problem={problems.date ?? ''}
      />
      {!isFromSavings && (
        <Options
          isJoined
          legend="Medio"
          options={methodOptions}
          value={method}
          onChange={setMethod}
        />
      )}
      <div className={styles.buttons}>
        <button type="submit" className={styles.save}>
          Anotar pago
        </button>
        <button type="button" className={styles.action} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
