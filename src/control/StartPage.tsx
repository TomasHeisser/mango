import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useNavigate } from 'react-router'
import { saving } from '../data/change.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { Page } from '../navigation/Page.tsx'
import { Drafted } from '../shared/Drafted.tsx'
import styles from '../shared/fields.module.css'
import { focusFirstProblem, MoneyField } from '../shared/fields.tsx'
import { Loading } from '../shared/Loading.tsx'
import { moneyToText, parseMoney } from '../shared/money.ts'
import { SaveBar } from '../shared/SaveBar.tsx'
import controlStyles from './Control.module.css'
import { BALANCE_PROBLEM, correctStart, isBalance, startOf } from './closing.ts'
import { useClosings } from './useClosings.ts'

const SETTINGS = '/ajustes'

/** Corregir con cuánta plata se empezó a usar Mango. */
export function StartPage({ userId }: { userId: string }) {
  const closings = useClosings(userId)
  const navigate = useNavigate()
  const { state } = useLocation()
  const start = Array.isArray(closings) ? startOf(closings) : undefined

  function save(cash: number, bank: number) {
    if (!start || !Array.isArray(closings)) return
    const changes = [saving('closings', correctStart(start, cash, bank))]
    applyWithUndo(userId, changes, { closings }, 'Saldo inicial corregido')
    if (state?.cameFromApp) navigate(-1)
    else navigate(SETTINGS)
  }

  return (
    <Page title="Saldo inicial" back={SETTINGS}>
      {!closings && <Loading />}
      {closings === 'error' && <p>No pudimos leer tu saldo. Cerrá Mango y volvé a abrirlo.</p>}
      {Array.isArray(closings) && !start && (
        <p>
          Se puede corregir mientras no haya otro mes cerrado. Desde ahí la cuenta sigue con lo que
          tenías al cerrar.
        </p>
      )}
      {start && (
        <Drafted
          userId={userId}
          id="saldo-inicial"
          original={{ cash: moneyToText(start.cash), bank: moneyToText(start.bank) }}
        >
          {({ draft, original, onChange, saving }) => (
            <StartForm
              start={draft ?? original}
              onChange={onChange}
              onSave={saving(save)}
              hasPeople={start.people !== 0}
            />
          )}
        </Drafted>
      )}
    </Page>
  )
}

type StartValues = { cash: string; bank: string }
type StartFormProps = {
  start: StartValues
  onChange: (values: StartValues) => void
  onSave: (cash: number, bank: number) => void
  /** Si al empezar ya había deudas anotadas. */
  hasPeople: boolean
}

function StartForm({ start, onChange, onSave, hasPeople }: StartFormProps) {
  const [values, setValues] = useState(start)
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const [cash, bank] = [parseMoney(values.cash), parseMoney(values.bank)]
  const problemOf = (cents: number | null) =>
    wasSubmitted && !isBalance(cents) ? BALANCE_PROBLEM : undefined

  function set(changes: Partial<StartValues>) {
    const next = { ...values, ...changes }
    setValues(next)
    onChange(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (isBalance(cash) && isBalance(bank)) onSave(cash, bank)
    else focusFirstProblem(form)
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <p className={controlStyles.hint}>
        Es la plata que tenías al empezar a usar Mango. Al corregirla cambia cuánto deberías tener.
        Tus movimientos quedan igual{hasPeople && ', y lo que ya te debían o debías también'}.
      </p>
      <MoneyField
        label="Efectivo"
        value={values.cash}
        onChange={(cash) => set({ cash })}
        problem={problemOf(cash)}
      />
      <MoneyField
        label="Banco y billeteras"
        value={values.bank}
        onChange={(bank) => set({ bank })}
        problem={problemOf(bank)}
      />
      <SaveBar />
    </form>
  )
}
