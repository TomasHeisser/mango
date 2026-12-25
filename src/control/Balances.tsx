import { useState } from 'react'
import { Link } from 'react-router'
import { fromHere } from '../navigation/BackLink.tsx'
import { netOf } from '../people/debts.ts'
import { Amount } from '../shared/Amount.tsx'
import { monthNameOf, today } from '../shared/dates.ts'
import { MoneyField } from '../shared/fields.tsx'
import { moneyToText, parseMoney } from '../shared/money.ts'
import styles from './Control.module.css'
import { accountOf, cardOf, MAX_BALANCE, openingOf } from './closing.ts'
import { Difference } from './Difference.tsx'
import type { Control } from './useControl.ts'

const isValid = (cents: number | null): cents is number => cents !== null && cents <= MAX_BALANCE

/** Lo que se escribe que hay, y la cuenta que resulta. */
export function useBalances({ closings, debts, movements, month, check }: Control) {
  // Lo de otro día ya no sirve: con un saldo viejo la diferencia engañaría.
  const recent = check?.date === today() ? check : undefined
  const [cash, setCash] = useState(recent ? moneyToText(recent.cash) : '')
  const [bank, setBank] = useState(recent ? moneyToText(recent.bank) : '')

  const cashCents = parseMoney(cash)
  const bankCents = parseMoney(bank)
  const people = netOf(debts)
  const card = cardOf(movements)
  return {
    month,
    people,
    card,
    /** Sin ningún cierre anterior no hay con qué comparar. */
    isFirst: !openingOf(month, closings, movements),
    cash: { value: cash, onChange: setCash, isValid: isValid(cashCents) },
    bank: { value: bank, onChange: setBank, isValid: isValid(bankCents) },
    account:
      isValid(cashCents) && isValid(bankCents)
        ? accountOf(month, closings, movements, {
            cash: cashCents,
            bank: bankCents,
            people,
            card,
          })
        : undefined,
  }
}

type BalancesProps = { balances: ReturnType<typeof useBalances>; wasSubmitted: boolean }

/** Los campos para escribir cuánto hay y, a medida que se completan, la comparación. */
export function Balances({ balances, wasSubmitted }: BalancesProps) {
  const { month, people, card, isFirst, account } = balances
  const field = ({ isValid, ...input }: typeof balances.cash) => ({
    ...input,
    problem: wasSubmitted && !isValid ? 'Escribí cuánto hay, o 0 si no hay nada' : undefined,
  })

  return (
    <>
      <p className={styles.hint}>Escribí cuánta plata tenés ahora.</p>
      <MoneyField label="Efectivo" autoFocus {...field(balances.cash)} />
      <MoneyField label="Banco" {...field(balances.bank)} />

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
        {card !== 0 && (
          <div>
            <dt>Tarjeta, parte de otros</dt>
            <dd>
              <Amount cents={-card} />
            </dd>
          </div>
        )}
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
    </>
  )
}
