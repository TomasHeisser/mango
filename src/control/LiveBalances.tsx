import { IconAlertCircle, IconChevronRight, IconCircleCheck } from '@tabler/icons-react'
import { type FocusEvent, type Ref, useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router'
import { applyChanges } from '../data/changes.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Amount } from '../shared/Amount.tsx'
import { formatShortDay, today } from '../shared/dates.ts'
import { useHiddenAmounts } from '../shared/hiddenAmounts.ts'
import { MoneyInput } from '../shared/MoneyInput.tsx'
import { moneyToText } from '../shared/money.ts'
import { warnRejected } from '../shared/notices.ts'
import { useBalances } from './Balances.tsx'
import { Difference } from './Difference.tsx'
import styles from './LiveBalances.module.css'
import type { Control } from './useControl.ts'
import { useMatched } from './useMatched.ts'

/** Cuánto se espera sin escribir para guardar. */
const PAUSE_MS = 800
/** Con montos más largos que este no entran los tres en una fila. */
const FITS = 9

type LiveBalancesProps = {
  userId: string
  control: Control
  /** Con cuánto empezó el mes que se mira. */
  opening?: number | undefined
  /** La tarjeta, para llegar a ella desde el número principal. */
  ref?: Ref<HTMLElement>
}

/**
 * Cuánto hay en efectivo y en el banco, y si coincide con lo anotado. Se guarda solo, y la
 * diferencia se recalcula con cada movimiento nuevo.
 */
export function LiveBalances({ userId, control, opening, ref }: LiveBalancesProps) {
  const isHidden = useHiddenAmounts()
  const id = useId()
  const balances = useBalances(control, { acceptsOld: true })
  const { people, card, isFirst, account, isTyped, date, settle } = balances
  const { check } = control
  const [isFocused, setIsFocused] = useState(false)

  const isSaved =
    account !== undefined &&
    check?.date === today() &&
    check.cash === account.closing.cash &&
    check.bank === account.closing.bank

  useMatched(userId, control, account, !isFirst && (isSaved || !isTyped))

  function save() {
    if (!isTyped || !account || isSaved) return
    const { closing, difference } = account
    const { cash, bank } = closing
    const data = { date: today(), cash, bank, difference: isFirst ? null : difference }
    applyChanges(userId, [{ in: 'control', id: 'last', data }]).catch(warnRejected)
  }

  const latest = useRef(save)
  useEffect(() => {
    // Una suma que termina en + está a medio escribir.
    const isHalfway = [balances.cash.value, balances.bank.value].some((text) => /\+\s*$/.test(text))
    latest.current = isHalfway ? () => {} : save
  })
  const written = `${balances.cash.value} ${balances.bank.value}`
  // biome-ignore lint/correctness/useExhaustiveDependencies: cada cambio vuelve a empezar la espera.
  useEffect(() => {
    const timer = setTimeout(() => latest.current(), PAUSE_MS)
    return () => clearTimeout(timer)
  }, [written])
  // Irse a otra pantalla es terminar de escribir. Pasar a otra app no: se puede estar por la mitad.
  useEffect(() => () => latest.current(), [])
  // Una vez guardado y sin estar escribiendo, se sigue lo que haya en la nube.
  useEffect(() => {
    if (isTyped && isSaved && !isFocused) settle()
  }, [isTyped, isSaved, isFocused, settle])

  if (isHidden) return null

  const field = {
    // Se reemplaza el saldo entero: casi nunca se corrige un solo número.
    onFocus: (event: FocusEvent<HTMLInputElement>) => {
      setIsFocused(true)
      event.target.select()
    },
    onBlur: () => {
      setIsFocused(false)
      save()
    },
  }
  const input = ({ value, onChange }: typeof balances.cash) => ({
    value,
    onChange,
    placeholder: 'Anotar',
    ...field,
  })

  const net = moneyToText(people)
  const isLong = [balances.cash.value, balances.bank.value, net].some((text) => text.length > FITS)

  return (
    // Recibe el foco al llegar desde el número principal: así un lector dice dónde se está.
    <section ref={ref} className={styles.balances} tabIndex={-1} aria-label="Control">
      <div className={styles.top}>
        <h2>Control</h2>
        <div aria-live="polite">
          {account && !isFirst && <Verdict cents={account.difference} />}
        </div>
      </div>
      {account && (
        <dl className={styles.real}>
          <dt>Tenés</dt>
          <dd>
            <Amount cents={account.real + account.closing.ahead} />
          </dd>
        </dl>
      )}
      <div className={styles.places} data-long={isLong || undefined}>
        <label className={styles.place} htmlFor={`${id}-cash`}>
          <span>Efectivo</span>
          <MoneyInput id={`${id}-cash`} {...input(balances.cash)} />
        </label>
        <label className={styles.place} htmlFor={`${id}-bank`}>
          <span>Banco</span>
          <MoneyInput id={`${id}-bank`} {...input(balances.bank)} />
        </label>
        <Link to="/personas" state={fromHere} className={`${styles.place} pressable`}>
          <span>Personas</span>
          <strong>{net}</strong>
          {people !== 0 && (
            <span className="visually-hidden">{people > 0 ? 'a tu favor' : 'en contra'}</span>
          )}
        </Link>
      </div>
      {account && isFirst && (
        <p className={styles.hint}>Al cerrar el mes, lo que tengas va a ser el punto de partida.</p>
      )}
      {/* Con un saldo de otro día la diferencia puede engañar: conviene saber de cuándo es. */}
      {account && date && date < today() && (
        <p className={styles.hint}>Con lo que tenías el {formatShortDay(date)}.</p>
      )}
      {opening !== undefined && (
        <p className={styles.hint}>
          Empezaste el mes con <Amount cents={opening} />
        </p>
      )}
      {card !== 0 && (
        <p className={styles.hint}>
          Sin contar <Amount cents={card} /> de otros en la tarjeta
        </p>
      )}
      {account && account.closing.ahead !== 0 && (
        <p className={styles.hint}>
          Incluye <Amount cents={account.closing.ahead} /> ya confirmados de otro mes
        </p>
      )}
    </section>
  )
}

/** Si coincide lo dice, y si no, lleva a buscar qué puede ser. */
function Verdict({ cents }: { cents: number }) {
  if (cents === 0) {
    return (
      <p className={styles.verdict} data-good>
        <IconCircleCheck aria-hidden="true" size={20} />
        La cuenta coincide
      </p>
    )
  }
  return (
    <Link to="/diferencia" state={fromHere} className={`${styles.verdict} pressable`}>
      <IconAlertCircle aria-hidden="true" size={20} />
      <span>
        <Difference cents={cents} />
        <span className="visually-hidden">. Ver qué puede ser</span>
      </span>
      <IconChevronRight aria-hidden="true" size={18} />
    </Link>
  )
}
