import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router'
import { applyChanges } from '../data/changes.ts'
import { Page } from '../navigation/Page.tsx'
import { today } from '../shared/dates.ts'
import { focusFirstProblem } from '../shared/fields.tsx'
import { showNotice, warnRejected } from '../shared/notices.ts'
import { Balances, forgetBalances, useBalances } from './Balances.tsx'
import styles from './Control.module.css'
import { type Control, useControl } from './useControl.ts'

export function ControlPage({ userId }: { userId: string }) {
  const control = useControl(userId)

  return (
    <Page title="Control" back="/">
      {control === 'error' ? (
        <p>No pudimos leer tus cuentas. Cerrá Mango y volvé a abrirlo.</p>
      ) : (
        control && <CheckForm userId={userId} control={control} />
      )}
    </Page>
  )
}

function CheckForm({ userId, control }: { userId: string; control: Control }) {
  const balances = useBalances(control)
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const navigate = useNavigate()

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (!balances.account) return focusFirstProblem(form)
    const { closing, difference } = balances.account
    const { cash, bank } = closing
    const data = { date: today(), cash, bank, difference: balances.isFirst ? null : difference }
    applyChanges(userId, [{ in: 'control', id: 'last', data }]).catch(warnRejected)
    forgetBalances()
    showNotice({ text: 'Control guardado' })
    navigate(`/?mes=${control.month}`)
  }

  return (
    <form className={styles.page} onSubmit={submit} noValidate>
      <Balances balances={balances} wasSubmitted={wasSubmitted} />
      <button type="submit" className={styles.main}>
        Guardar control
      </button>
    </form>
  )
}
