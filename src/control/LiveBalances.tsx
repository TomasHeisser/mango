import { IconAlertCircle, IconChevronRight, IconCircleCheck } from '@tabler/icons-react'
import { type FocusEvent, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { applyChanges } from '../data/changes.ts'
import { fromHere } from '../navigation/BackLink.tsx'
import { Amount } from '../shared/Amount.tsx'
import { formatShortDay, today } from '../shared/dates.ts'
import { MoneyField } from '../shared/fields.tsx'
import { useHiddenAmounts } from '../shared/hiddenAmounts.ts'
import { warnRejected } from '../shared/notices.ts'
import { useBalances } from './Balances.tsx'
import { Difference } from './Difference.tsx'
import styles from './LiveBalances.module.css'
import type { Control } from './useControl.ts'
import { useMatched } from './useMatched.ts'

/** Cuánto se espera sin escribir para guardar. */
const PAUSE_MS = 800

/**
 * Cuánto hay en efectivo y en el banco, y si coincide con lo anotado. Se guarda solo, y la
 * diferencia se recalcula con cada movimiento nuevo.
 */
export function LiveBalances({ userId, control }: { userId: string; control: Control }) {
  const isHidden = useHiddenAmounts()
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
    latest.current = save
  })
  const written = `${balances.cash.value} ${balances.bank.value}`
  // biome-ignore lint/correctness/useExhaustiveDependencies: cada cambio vuelve a empezar la espera.
  useEffect(() => {
    const timer = setTimeout(() => latest.current(), PAUSE_MS)
    return () => clearTimeout(timer)
  }, [written])
  // Una vez guardado y sin estar escribiendo, se sigue lo que haya en la nube.
  useEffect(() => {
    if (isTyped && isSaved && !isFocused) settle()
  }, [isTyped, isSaved, isFocused, settle])

  if (isHidden) return <p className={styles.hint}>Saldos ocultos. Se muestran con el ojo.</p>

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
  const input = ({ value, onChange }: typeof balances.cash) => ({ value, onChange, ...field })

  return (
    <div className={styles.balances}>
      <div className={styles.fields}>
        <MoneyField label="Efectivo" placeholder="$ 0" {...input(balances.cash)} />
        <MoneyField label="Banco y billeteras" placeholder="$ 0" {...input(balances.bank)} />
      </div>
      <div aria-live="polite">
        {account &&
          (isFirst ? (
            <p className={styles.hint}>
              Al cerrar el mes, lo que tengas va a ser el punto de partida.
            </p>
          ) : (
            <p className={styles.result}>
              {account.difference === 0 ? (
                <>
                  <IconCircleCheck aria-hidden="true" size={20} />
                  <Difference cents={0} />
                </>
              ) : (
                <Link to="/diferencia" state={fromHere} className={`${styles.search} pressable`}>
                  <IconAlertCircle aria-hidden="true" size={20} />
                  <Difference cents={account.difference} />
                  <span className={styles.ask}>Qué puede ser</span>
                  <IconChevronRight aria-hidden="true" size={20} />
                </Link>
              )}
            </p>
          ))}
      </div>
      {/* Con un saldo de otro día la diferencia puede engañar: conviene saber de cuándo es. */}
      {account && date && date < today() && (
        <p className={styles.hint}>Con lo que tenías el {formatShortDay(date)}.</p>
      )}
      {people !== 0 && (
        <p className={styles.hint}>
          <Link to="/personas" state={fromHere}>
            Personas
          </Link>
          : <Amount cents={Math.abs(people)} /> {people > 0 ? 'a tu favor' : 'en contra'}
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
    </div>
  )
}
