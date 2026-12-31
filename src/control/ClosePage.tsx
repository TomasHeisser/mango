import { type FormEvent, useState } from 'react'
import { flushSync } from 'react-dom'
import { useNavigate } from 'react-router'
import type { Category } from '../categories/category.ts'
import { useCategories } from '../categories/useCategories.ts'
import { applyWithUndo } from '../data/withUndo.ts'
import { obstacleTo } from '../movements/actions.ts'
import { Page } from '../navigation/Page.tsx'
import { Amount } from '../shared/Amount.tsx'
import {
  addMonths,
  formatMonth,
  formatNearDay,
  monthNameOf,
  monthOf,
  today,
} from '../shared/dates.ts'
import { focusFirstProblem, Options } from '../shared/fields.tsx'
import { Loading } from '../shared/Loading.tsx'
import { Balances, forgetBalances, useBalances } from './Balances.tsx'
import styles from './Control.module.css'
import { closeChanges } from './closeChanges.ts'
import { findTransfer, methodFor, unexplainedIn } from './clues.ts'
import { leaveAtZero, leftoverCategory, leftoverDay } from './leftover.ts'
import { setLocked } from './locks.ts'
import { type Control, useControl } from './useControl.ts'

export function ClosePage({ userId }: { userId: string }) {
  const control = useControl(userId)
  const categories = useCategories(userId)

  let content = <Loading />
  if (control === 'error') {
    content = <p>No pudimos leer tus cuentas. Cerrá Mango y volvé a abrirlo.</p>
  } else if (control && control.month > monthOf(today())) {
    content = <p>{formatMonth(control.month)} todavía no empezó: no hay nada para cerrar.</p>
  } else if (control && categories) {
    // Al cerrarlo, el mes pasa a ser el siguiente: con otra clave empieza de cero.
    content = (
      <CloseForm
        key={control.month}
        userId={userId}
        control={control}
        // Sin poder leerlas se cierra igual, y la diferencia queda aparte.
        categories={categories === 'error' ? undefined : categories}
      />
    )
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

type CloseFormProps = {
  userId: string
  control: Control
  categories: Category[] | undefined
}

function CloseForm({ userId, control, categories }: CloseFormProps) {
  const { month, movements, debts, closings, check } = control
  const balances = useBalances(control)
  const [isNoted, setIsNoted] = useState(true)
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const [dropped, setDropped] = useState<ReadonlySet<string>>(new Set())
  const navigate = useNavigate()

  const next = addMonths(month, 1)
  const pending = movements
    .filter(({ status, date }) => status === 'pending' && monthOf(date) <= month)
    .toSorted((a, b) => a.date.localeCompare(b.date))
  const nameOf = ({ note, categoryId }: (typeof pending)[number]) =>
    note || categories?.find(({ id }) => id === categoryId)?.name || 'Sin descripción'

  const { account, isFirst } = balances
  // La primera vez no hay con qué comparar.
  const difference = account && !isFirst && categories ? account.difference : 0
  const day = leftoverDay(month, today())

  /** Lo que falta o sobra, anotado como un movimiento más. */
  function noteDifference() {
    if (!account || !categories || difference === 0 || !isNoted) return []
    const unexplained = unexplainedIn(control, account)
    const rest = (unexplained && findTransfer(unexplained)?.rest) ?? unexplained
    return leaveAtZero(difference, categories, methodFor(rest), day)
  }

  function choose(id: string, destiny: Destiny) {
    const others = [...dropped].filter((one) => one !== id)
    setDropped(new Set(destiny === 'drop' ? [...others, id] : others))
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    flushSync(() => setWasSubmitted(true))
    if (!account) return focusFirstProblem(form)
    applyWithUndo(
      userId,
      [...closeChanges(month, account.closing, pending, dropped), ...noteDifference()],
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

      {difference !== 0 && categories && (
        <div className={styles.choice}>
          <Options<'note' | 'aside'>
            legend="Qué hacer con la diferencia"
            options={[
              ['note', difference < 0 ? 'Anotar como gasto' : 'Anotar como ingreso'],
              ['aside', 'Dejarla aparte'],
            ]}
            value={isNoted ? 'note' : 'aside'}
            onChange={(choice) => setIsNoted(choice === 'note')}
            isJoined
          />
          <p className={styles.hint}>
            {isNoted
              ? `Queda en ${leftoverCategory(difference, categories).name}, con fecha ${day === today() ? 'de hoy' : formatNearDay(day)}.`
              : `Queda guardada en el cierre, sin sumarse a los ${difference < 0 ? 'gastos' : 'ingresos'}.`}
          </p>
        </div>
      )}

      {pending.length > 0 && (
        <section className={styles.pending}>
          <h2>Quedó pendiente</h2>
          {pending.map((movement) =>
            obstacleTo(movement, debts) ? (
              <p key={movement.id}>
                {nameOf(movement)} · <Amount cents={movement.cents} /> pasa a {monthNameOf(next)}:
                está dividido, y alguien te debe su parte.
              </p>
            ) : (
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
            ),
          )}
        </section>
      )}

      {account && (
        <p>
          {formatMonth(next).split(' ')[0]} empieza con{' '}
          <strong>
            <Amount cents={account.real} />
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
