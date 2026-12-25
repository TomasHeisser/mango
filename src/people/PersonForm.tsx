import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { Field, focusFirstProblem, MoneyField, Options } from '../shared/fields.tsx'
import styles from '../shared/ledger.module.css'
import { parseMoney } from '../shared/money.ts'
import { plain } from '../shared/text.ts'
import { MAX_PERSON_NAME, type SavedPerson } from './debts.ts'

export type Direction = 'owed' | 'owing'
export const directions: [Direction, string][] = [
  ['owed', 'Me debe'],
  ['owing', 'Le debo'],
]

type PersonFormProps = {
  people: SavedPerson[]
  /** A quien se le cambia el nombre. Sin esto, es alguien nuevo. */
  initial?: SavedPerson
  /** `cents` es el saldo que ya había, con su signo, o cero. */
  onSave: (name: string, cents: number) => void
  onCancel: () => void
}

export function findNameProblem(people: SavedPerson[], name: string, id?: string) {
  if (!name.trim()) return 'Escribí un nombre'
  const isTaken = people.some((other) => other.id !== id && plain(other.name) === plain(name))
  return isTaken ? 'Ya hay una persona con ese nombre' : undefined
}

export function PersonForm({ people, initial, onSave, onCancel }: PersonFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [direction, setDirection] = useState<Direction>('owed')
  const [amount, setAmount] = useState('')
  const [wasSubmitted, setWasSubmitted] = useState(false)

  const cents = amount.trim() ? parseMoney(amount) : 0
  const nameProblem = findNameProblem(people, name, initial?.id)
  const amountProblem = cents === null ? 'Escribí un monto, por ejemplo 12.500' : undefined

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (nameProblem || cents === null) focusFirstProblem(form)
    else onSave(name.trim(), direction === 'owed' ? cents : -cents)
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Field
        label="Nombre"
        autoComplete="off"
        maxLength={MAX_PERSON_NAME}
        autoFocus
        value={name}
        onChange={(event) => setName(event.target.value)}
        problem={wasSubmitted ? nameProblem : undefined}
      />
      {!initial && (
        <>
          <Options
            legend="Si ya tienen una cuenta pendiente"
            options={directions}
            value={direction}
            onChange={setDirection}
          />
          <MoneyField
            label="Cuánto (opcional)"
            value={amount}
            onChange={setAmount}
            problem={wasSubmitted ? amountProblem : undefined}
          />
        </>
      )}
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
