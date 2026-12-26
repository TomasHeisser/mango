import { type FormEvent, useState } from 'react'
import { MAX_CENTS } from '../movements/movement.ts'
import { MoneyField, Options } from '../shared/fields.tsx'
import styles from '../shared/ledger.module.css'
import { moneyToText, parseMoney } from '../shared/money.ts'
import type { PaidBy } from './debts.ts'
import type { Payment } from './settle.ts'

const methods: [PaidBy, string][] = [
  ['bank', 'Banco'],
  ['cash', 'Efectivo'],
]

type PaymentFormProps = {
  /** El saldo: positivo si me debe. */
  net: number
  onSave: (payment: Payment) => void
  onCancel: () => void
}

/** Propone el total, que es lo más común. Con menos, la lista sigue abierta. */
export function PaymentForm({ net, onSave, onCancel }: PaymentFormProps) {
  const [amount, setAmount] = useState(moneyToText(Math.abs(net)))
  const [method, setMethod] = useState<PaidBy>('bank')
  const [problem, setProblem] = useState<string>()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const cents = parseMoney(amount)
    if (cents && cents <= MAX_CENTS) onSave({ cents, method })
    else setProblem('Escribí un monto, por ejemplo 12.500')
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <MoneyField
        label={net > 0 ? 'Cuánto te pagó' : 'Cuánto le pagaste'}
        onFocus={(event) => event.target.select()}
        value={amount}
        onChange={setAmount}
        problem={problem}
      />
      <Options isJoined legend="Medio" options={methods} value={method} onChange={setMethod} />
      <div className={styles.buttons}>
        {/* biome-ignore lint/a11y/noAutofocus: casi siempre pagan todo, así que alcanza con confirmar. */}
        <button type="submit" className={styles.save} autoFocus>
          Anotar pago
        </button>
        <button type="button" className={styles.action} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
