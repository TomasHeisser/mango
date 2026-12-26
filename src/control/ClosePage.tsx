import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router'
import { useCategories } from '../categories/useCategories.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import { addMonths, formatMonth, monthNameOf, monthOf, today } from '../shared/dates.ts'
import { focusFirstProblem, Options } from '../shared/fields.tsx'
import { Balances, forgetBalances, useBalances } from './Balances.tsx'
import styles from './Control.module.css'
import { closeChanges } from './closeChanges.ts'
import { setLocked } from './locks.ts'
import { type Control, useControl } from './useControl.ts'

export function ClosePage({ userId }: { userId: string }) {
  const control = useControl(userId)

  let content = null
  if (control === 'error') {
    content = <p>No pudimos leer tus cuentas. Cerrá Mango y volvé a abrirlo.</p>
  } else if (control && control.month > monthOf(today())) {
    content = <p>{formatMonth(control.month)} todavía no empezó: no hay nada para cerrar.</p>
  } else if (control) {
    // Al cerrarlo, el mes pasa a ser el siguiente: con otra clave empieza de cero.
    content = <CloseForm key={control.month} userId={userId} control={control} />
  }
  return (
    <Page
      title={control && control !== 'error' ? `Cerrar ${monthNameOf(control.month)}` : 'Cerrar'}
      back="/"
    >
      {content}
    </Page>
  )
}

type Destiny = 'move' | 'drop'

function CloseForm({ userId, control }: { userId: string; control: Control }) {
  const { month, movements, closings, check } = control
  const balances = useBalances(control)
  const categories = useCategories(userId)
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const [dropped, setDropped] = useState<ReadonlySet<string>>(new Set())
  const navigate = useNavigate()

  const next = addMonths(month, 1)
  const pending = movements
    .filter(({ status, date }) => status === 'pending' && monthOf(date) <= month)
    .toSorted((a, b) => a.date.localeCompare(b.date))
  const nameOf = ({ note, categoryId }: (typeof pending)[number]) =>
    note ||
    (Array.isArray(categories) && categories.find(({ id }) => id === categoryId)?.name) ||
    'Sin descripción'

  function choose(id: string, destiny: Destiny) {
    const others = [...dropped].filter((one) => one !== id)
    setDropped(new Set(destiny === 'drop' ? [...others, id] : others))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (!balances.account) return focusFirstProblem(form)
    applyWithUndo(
      userId,
      closeChanges(month, balances.account.closing, pending, dropped),
      { closings, movements, control: check ? [{ ...check, id: 'last' }] : [] },
      `${formatMonth(month)} quedó cerrado`,
    )
    forgetBalances()
    setLocked(month, true)
    navigate(`/?mes=${next}`)
  }

  return (
    <form className={styles.page} onSubmit={submit} noValidate>
      <Balances balances={balances} wasSubmitted={wasSubmitted} />

      {pending.length > 0 && (
        <section className={styles.pending}>
          <h2>Quedó pendiente</h2>
          {pending.map((movement) => (
            <Options<Destiny>
              key={movement.id}
              legend={
                <>
                  {nameOf(movement)} · <Amount cents={movement.cents} />
                </>
              }
              options={[
                ['move', `Pasa a ${monthNameOf(next)}`],
                ['drop', 'Se descarta'],
              ]}
              value={dropped.has(movement.id) ? 'drop' : 'move'}
              onChange={(destiny) => choose(movement.id, destiny)}
            />
          ))}
        </section>
      )}

      {balances.account && (
        <p>
          {formatMonth(next).split(' ')[0]} empieza con{' '}
          <strong>
            <Amount cents={balances.account.real} />
          </strong>
          .
        </p>
      )}
      <button type="submit" className={styles.main}>
        Cerrar {monthNameOf(month)}
      </button>
      <p className={styles.hint}>
        El mes queda bloqueado para no cambiarlo sin querer. Si hace falta, lo podés volver a abrir.
      </p>
    </form>
  )
}
