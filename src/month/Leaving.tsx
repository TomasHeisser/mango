import { IconCircleCheckFilled } from '@tabler/icons-react'
import { type ReactNode, useEffect, useEffectEvent, useRef } from 'react'
import styles from './Pending.module.css'

/** Lo justo para ver que quedó listo, y después las demás ocupan su lugar. */
const SHOWN_MS = 280
const LEAVING_MS = 420
const UNFOLD_MS = 240
// Frena de a poco, como las listas del iPhone.
const EASING = 'cubic-bezier(0.32, 0.72, 0, 1)'

/** Si se puede animar: hay quien prefiere menos movimiento. */
export const canLeave = () =>
  typeof Element.prototype.animate === 'function' &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches

/** Abre algo en su lugar: lo de abajo se corre en vez de saltar. */
export function unfold(element: HTMLElement) {
  element.animate(
    [
      { height: '0px', opacity: 0, overflow: 'clip' },
      { height: `${element.offsetHeight}px`, opacity: 1, overflow: 'clip' },
    ],
    { duration: UNFOLD_MS, easing: EASING },
  )
}

type LeavingProps = { isDone: boolean; badge: ReactNode; children: ReactNode; onGone: () => void }

/**
 * Lo que ya se resolvió, mientras se va: se tilda, se eleva y los demás ocupan su lugar. Es solo un
 * dibujo: el cambio ya se guardó y se puede seguir tocando lo demás.
 */
export function Leaving({ isDone, badge, children, onGone }: LeavingProps) {
  const row = useRef<HTMLLIElement>(null)
  const finish = useEffectEvent(onGone)

  useEffect(() => {
    const element = row.current
    if (!element) return
    const width = `${element.offsetWidth}px`
    const up = 'translateY(-14px) scale(0.96)'
    const animation = element.animate(
      [
        { width, opacity: 1, transform: 'none' },
        { width, opacity: 0, transform: up, offset: 0.4 },
        // También el espacio que la separaba de la siguiente.
        { width: '0px', marginRight: 'calc(-1 * var(--space-2))', opacity: 0, transform: up },
      ],
      {
        delay: isDone ? SHOWN_MS : 0,
        duration: LEAVING_MS,
        easing: EASING,
        fill: 'forwards',
      },
    )
    animation.onfinish = () => finish()
    return () => animation.cancel()
  }, [isDone])

  return (
    <li ref={row} aria-hidden="true" inert>
      <div className={styles.piece}>
        {isDone ? <IconCircleCheckFilled className={styles.check} size={36} /> : badge}
        {children}
      </div>
    </li>
  )
}
