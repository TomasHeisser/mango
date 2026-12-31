import { type CSSProperties, useEffect, useMemo, useState } from 'react'
import { Amount } from './Amount.tsx'
import { useHiddenAmounts } from './hiddenAmounts.ts'
import { formatMoney } from './money.ts'
import styles from './RollingAmount.module.css'

type RollingAmountProps = {
  cents: number
  /** De qué es el monto, por ejemplo el mes. Si se vuelve a ver el mismo, gira desde el anterior. */
  of: string
}

// Lo último que se vio de cada uno, hasta cerrar la app: al volver de cargar un gasto se ve cuánto bajó.
const seen = new Map<string, number>()

/**
 * Un monto que gira sus números cuando cambia, para ver el efecto de lo que se acaba de anotar. Es
 * solo para el principal de la pantalla y el que lo acompaña.
 */
export function RollingAmount({ cents, of }: RollingAmountProps) {
  const isHidden = useHiddenAmounts()
  const text = formatMoney(cents)
  const [start, setStart] = useState(() => seen.get(of))
  useEffect(() => {
    const frame = requestAnimationFrame(() => setStart(undefined))
    return () => cancelAnimationFrame(frame)
  }, [])
  useEffect(() => {
    seen.set(of, cents)
  }, [of, cents])

  const drawn = formatMoney(start ?? cents)
  const letters = useMemo(() => {
    const all = [...drawn]
    // Se cuentan desde el final: las unidades siguen siendo la misma pieza aunque se sume un número.
    return all.map((letter, index) => ({ letter, place: all.length - index }))
  }, [drawn])

  if (isHidden) return <Amount cents={cents} isPrivate />
  return (
    <>
      <span className="visually-hidden">{text}</span>
      {/* Los dibuja el estilo, así no se leen ni se copian dos veces. */}
      <span aria-hidden="true">
        {letters.map(({ letter, place }) =>
          /\d/.test(letter) ? (
            <span
              key={place}
              className={styles.digit}
              style={{ '--digit': letter } as CSSProperties}
            />
          ) : (
            <span key={`${place}${letter}`} className={styles.letter} data-letter={letter} />
          ),
        )}
      </span>
    </>
  )
}
