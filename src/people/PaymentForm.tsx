import { type FormEvent, useState } from 'react'
import { MAX_CENTS } from '../movements/movement.ts'
import { MoneyField, Options } from '../shared/fields.tsx'
import styles from '../shared/ledger.module.css'
import { moneyToText, parseMoney } from '../shared/money.ts'
import type { PaidBy, SavedPerson } from './debts.ts'
import type { Payment } from './settle.ts'

const methods: [PaidBy, string][] = [
  ['bank', 'Banco'],
  ['cash', 'Efectivo'],
]

type PaymentFormProps = {
  /** El saldo: positivo si me debe. */
  net: number
  /** Si es de dos personas que pagan juntas. */
  isTogether: boolean
  /** De quién puede ser. Con más de una, un pago por menos pregunta de quién se descuenta. */
  people: SavedPerson[]
  onSave: (payment: Payment, personId: string) => void
  onCancel: () => void
}

/** Propone el total, que es lo más común. Con menos, la lista sigue abierta. */
export function PaymentForm({ net, isTogether, people, onSave, onCancel }: PaymentFormProps) {
  const [theyPaid, iPaid]: [string, string] = isTogether
    ? ['Cuánto te pagaron', 'Cuánto les pagaste']
    : ['Cuánto te pagó', 'Cuánto le pagaste']
  const [amount, setAmount] = useState(moneyToText(Math.abs(net)))
  const [method, setMethod] = useState<PaidBy>('bank')
  const [chosen, setChosen] = useState('')
  const [wasSubmitted, setWasSubmitted] = useState(false)

  const cents = parseMoney(amount) ?? 0
  const isValid = cents > 0 && cents <= MAX_CENTS
  const isWhoseAsked = people.length > 1 && isValid && cents !== Math.abs(net)
  const personId = isWhoseAsked ? chosen : (people[0]?.id ?? '')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWasSubmitted(true)
    if (isValid && personId) onSave({ cents, method }, personId)
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <MoneyField
        label={net > 0 ? theyPaid : iPaid}
        onFocus={(event) => event.target.select()}
        value={amount}
        onChange={setAmount}
        problem={wasSubmitted && !isValid ? 'Escribí un monto, por ejemplo 12.500' : undefined}
      />
      {isWhoseAsked && (
        <Options
          legend="De quién se descuenta"
          options={people.map(({ id, name }): [string, string] => [id, name])}
          value={chosen}
          onChange={setChosen}
          problem={wasSubmitted && !chosen ? 'Elegí una persona' : undefined}
        />
      )}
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
