import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { findProblems, type Kind, type Method, methodOptions } from '../movements/movement.ts'
import type { Day, Month } from '../shared/dates.ts'
import { Field, focusFirstProblem, MoneyField, Options } from '../shared/fields.tsx'
import styles from '../shared/ledger.module.css'
import { parseMoney } from '../shared/money.ts'
import { DollarField } from './DollarField.tsx'
import type { Trade } from './trade.ts'

type TradeFormProps = {
  /** Comprar es un gasto y vender un ingreso. */
  kind: Kind
  savings: number
  defaultDate: Day
  isLocked: (month: Month) => boolean
  onSave: (trade: Trade) => void
  onCancel: () => void
}

export function TradeForm(props: TradeFormProps) {
  const { kind, savings, defaultDate, isLocked, onSave, onCancel } = props
  const isBuying = kind === 'expense'
  const [pesos, setPesos] = useState('')
  const [dollars, setDollars] = useState('')
  const [date, setDate] = useState(defaultDate)
  const [method, setMethod] = useState<Method>('bank')
  const [wasSubmitted, setWasSubmitted] = useState(false)

  const cents = parseMoney(pesos)
  const usd = parseMoney(dollars)
  const problems = wasSubmitted ? find() : {}

  function find(): { cents?: string; usd?: string; date?: string } {
    const movement = { kind, status: 'confirmed', note: '', method, categoryId: 'x' } as const
    const found = findProblems({ ...movement, cents, date }, undefined, isLocked)
    if (!usd) return { ...found, usd: 'Escribí cuántos dólares' }
    if (!isBuying && usd > savings) {
      return { ...found, usd: 'Es más de lo que tenés. Si no está bien, corregí primero el total' }
    }
    return found
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (!cents || !usd || Object.keys(find()).length > 0) focusFirstProblem(form)
    else onSave({ kind, cents, usd, date, method })
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <MoneyField
        label={isBuying ? 'Cuántos pesos pagaste' : 'Cuántos pesos recibiste'}
        autoFocus
        value={pesos}
        onChange={setPesos}
        problem={problems.cents ?? ''}
      />
      <DollarField
        label={isBuying ? 'Cuántos dólares compraste' : 'Cuántos dólares vendiste'}
        value={dollars}
        onChange={setDollars}
        cents={cents}
        date={date}
        isBuying={isBuying}
        problem={problems.usd}
      />
      <Field
        label="Fecha"
        type="date"
        value={date}
        onChange={(event) => setDate(event.target.value)}
        problem={problems.date ?? ''}
      />
      <Options
        isJoined
        legend="Medio"
        options={methodOptions}
        value={method}
        onChange={setMethod}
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

type TotalFormProps = { savings: number; onSave: (usd: number) => void; onCancel: () => void }

/** Cuántos dólares hay de verdad: para empezar, o si la cuenta no coincide. */
export function TotalForm({ savings, onSave, onCancel }: TotalFormProps) {
  const [amount, setAmount] = useState('')
  const [problem, setProblem] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const usd = parseMoney(amount)
    if (usd === null) setProblem('Escribí un número, por ejemplo 250')
    else if (usd === savings) onCancel()
    else onSave(usd)
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <MoneyField
        label="Cuántos dólares tenés ahorrados"
        autoFocus
        value={amount}
        onChange={setAmount}
        problem={problem}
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
