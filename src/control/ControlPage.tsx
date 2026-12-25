import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useNavigate } from 'react-router'
import { applyChanges } from '../data/changes.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Page } from '../navigation/Page.tsx'
import { netOf } from '../people/debts.ts'
import { Amount } from '../shared/Amount.tsx'
import { monthNameOf, today } from '../shared/dates.ts'
import { focusFirstProblem, MoneyField } from '../shared/fields.tsx'
import { moneyToText, parseMoney } from '../shared/money.ts'
import { showNotice, warnRejected } from '../shared/notices.ts'
import styles from './Control.module.css'
import { accountOf, MAX_BALANCE, openingOf } from './closing.ts'
import { Difference } from './Difference.tsx'
import { type Control, useControl } from './useControl.ts'

export function ControlPage({ userId }: { userId: string }) {
  const control = useControl(userId)

  return (
    <Page title="Control" back="/">
      {control === 'error' ? (
        <p>No pudimos leer tus cuentas. Cerrá Mango y volvé a abrirlo.</p>
      ) : (
        control && <Balances userId={userId} control={control} />
      )}
    </Page>
  )
}

const isValid = (cents: number | null): cents is number => cents !== null && cents <= MAX_BALANCE

function Balances({ userId, control }: { userId: string; control: Control }) {
  const { closings, debts, movements, month, check } = control
  // Lo de otro día ya no sirve: con un saldo viejo la diferencia engañaría.
  const recent = check?.date === today() ? check : undefined
  const [cash, setCash] = useState(recent ? moneyToText(recent.cash) : '')
  const [bank, setBank] = useState(recent ? moneyToText(recent.bank) : '')
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const navigate = useNavigate()

  const cashCents = parseMoney(cash)
  const bankCents = parseMoney(bank)
  const people = netOf(debts)
  const isFirst = !openingOf(month, closings, movements)
  const account =
    isValid(cashCents) && isValid(bankCents)
      ? accountOf(month, closings, movements, { cash: cashCents, bank: bankCents, people, card: 0 })
      : undefined
  const problem = (cents: number | null) =>
    wasSubmitted && !isValid(cents) ? 'Escribí cuánto hay, o 0 si no hay nada' : undefined

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (!account) return focusFirstProblem(form)
    const { cash, bank } = account.closing
    const difference = isFirst ? null : account.difference
    applyChanges(userId, [
      { in: 'control', id: 'last', data: { date: today(), cash, bank, difference } },
    ]).catch(warnRejected)
    showNotice({ text: 'Control guardado' })
    navigate(`/?mes=${month}`)
  }

  return (
    <form className={styles.page} onSubmit={submit} noValidate>
      <p className={styles.hint}>Escribí cuánta plata tenés ahora.</p>
      <MoneyField
        label="Efectivo"
        autoFocus
        value={cash}
        onChange={setCash}
        problem={problem(cashCents)}
      />
      <MoneyField label="Banco" value={bank} onChange={setBank} problem={problem(bankCents)} />

      <dl className={styles.rows}>
        <div>
          <dt>
            <Link to="/personas" state={fromHere}>
              Personas
            </Link>
          </dt>
          <dd>
            <Amount cents={people} />
          </dd>
        </div>
        {account && account.closing.ahead !== 0 && (
          <div>
            <dt>Ya confirmado de los meses siguientes</dt>
            <dd>
              <Amount cents={-account.closing.ahead} />
            </dd>
          </div>
        )}
        {account && (
          <div>
            <dt>Tenés</dt>
            <dd>
              <Amount cents={account.real} />
            </dd>
          </div>
        )}
        {account && !isFirst && (
          <div>
            <dt>Deberías tener</dt>
            <dd>
              <Amount cents={account.expected} />
            </dd>
          </div>
        )}
      </dl>

      <div className={styles.result} aria-live="polite">
        {!account ? (
          <p className={styles.hint}>Completá los dos para ver si falta o sobra plata.</p>
        ) : isFirst ? (
          <p className={styles.hint}>
            Es tu primer control, así que todavía no hay con qué comparar. Al cerrar{' '}
            {monthNameOf(month)}, lo que tengas va a ser el punto de partida.
          </p>
        ) : (
          <>
            <strong>
              <Difference cents={account.difference} />
            </strong>
            <p className={styles.hint}>
              {account.difference < 0
                ? 'Puede haber un gasto sin anotar.'
                : account.difference > 0
                  ? 'Puede haber un ingreso sin anotar, o un gasto anotado de más.'
                  : 'Está todo anotado.'}
            </p>
          </>
        )}
      </div>
      <button type="submit" className={styles.main}>
        Guardar control
      </button>
    </form>
  )
}
