import { useCallback, useSyncExternalStore } from 'react'
import { Link } from 'react-router'
import { fromHere } from '../navigation/BackLink.tsx'
import { netOf } from '../people/debts.ts'
import { Amount } from '../shared/Amount.tsx'
import { type Day, monthNameOf, today } from '../shared/dates.ts'
import { MoneyField } from '../shared/fields.tsx'
import { moneyToText, parseMoney } from '../shared/money.ts'
import styles from './Control.module.css'
import { accountOf, BALANCE_PROBLEM, cardOf, isBalance, openingOf } from './closing.ts'
import { Difference } from './Difference.tsx'
import type { Control } from './useControl.ts'

// Vive en memoria: alcanza para ir a mirar Personas y volver, y no deja montos en el equipo.
let written: { day: Day; cash: string; bank: string } | undefined
const listeners = new Set<() => void>()

/** Lo que se escribe en el control cambia a la vez el número principal del mes. */
function write(next: typeof written) {
  written = next
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Después de guardar, lo escrito ya no hace falta. */
export function forgetBalances() {
  write(undefined)
}

/**
 * Lo que se escribe que hay, y la cuenta que resulta. Lo de otro día sirve solo si se lo pide: para
 * cerrar un mes hace falta el saldo de hoy.
 */
export function useBalances(control: Control, { acceptsOld = false } = {}) {
  const { closings, debts, movements, month, check } = control
  const last = useSyncExternalStore(subscribe, () => written)
  const typed = last?.day === today() ? last : undefined
  const saved = check && (acceptsOld || check.date === today()) ? check : undefined
  const cash = typed?.cash ?? (saved ? moneyToText(saved.cash) : '')
  const bank = typed?.bank ?? (saved ? moneyToText(saved.bank) : '')

  function change(next: { cash?: string; bank?: string }) {
    write({ day: today(), cash, bank, ...next })
  }

  /** Deja lo escrito y vuelve a lo guardado. */
  const settle = useCallback(forgetBalances, [])

  const cashCents = parseMoney(cash)
  const bankCents = parseMoney(bank)
  const people = netOf(debts)
  const card = cardOf(movements)
  return {
    month,
    isTyped: typed !== undefined,
    /** De qué día son los saldos. */
    date: typed?.day ?? saved?.date,
    settle,
    people,
    card,
    /** Sin ningún cierre anterior no hay con qué comparar. */
    isFirst: !openingOf(month, closings, movements),
    cash: {
      value: cash,
      onChange: (value: string) => change({ cash: value }),
      isValid: isBalance(cashCents),
    },
    bank: {
      value: bank,
      onChange: (value: string) => change({ bank: value }),
      isValid: isBalance(bankCents),
    },
    account:
      isBalance(cashCents) && isBalance(bankCents)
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
    problem: wasSubmitted && !isValid ? BALANCE_PROBLEM : undefined,
  })

  return (
    <>
      <p className={styles.hint}>Escribí cuánta plata tenés ahora.</p>
      <MoneyField label="Efectivo" autoFocus={!balances.cash.value} {...field(balances.cash)} />
      <MoneyField label="Banco y billeteras" {...field(balances.bank)} />

      <dl className={styles.rows}>
        <div>
          <dt>
            <Link to="/personas" state={fromHere} className={styles.link}>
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
