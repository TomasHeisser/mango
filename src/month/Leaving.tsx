import { IconCircleCheckFilled } from '@tabler/icons-react'
import { type ReactNode, useEffect, useEffectEvent, useRef } from 'react'
import styles from './Pending.module.css'

/** Lo justo para ver que quedó listo, y después las demás ocupan su lugar. */
const SHOWN_MS = 280
const LEAVING_MS = 320
// Frena de a poco, como las listas del iPhone.
const EASING = 'cubic-bezier(0.32, 0.72, 0, 1)'

/** Si se puede animar: hay quien prefiere menos movimiento. */
export const canLeave = () =>
  typeof Element.prototype.animate === 'function' &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches

type LeavingProps = { isDone: boolean; children: ReactNode; onGone: () => void }

/**
 * Una fila que ya se resolvió, mientras se va. Es solo un dibujo: el cambio ya se guardó y se puede
 * seguir tocando lo demás.
 */
export function Leaving({ isDone, children, onGone }: LeavingProps) {
  const row = useRef<HTMLLIElement>(null)
  const finish = useEffectEvent(onGone)

  useEffect(() => {
    const element = row.current
    if (!element) return
    const full = { height: `${element.offsetHeight}px`, opacity: 1 }
    const gone = { height: '0px', minHeight: '0px', paddingBlock: '0px', opacity: 0 }
    const animation = element.animate([full, gone], {
      delay: isDone ? SHOWN_MS : 0,
      duration: LEAVING_MS,
      easing: EASING,
      fill: 'forwards',
    })
    animation.onfinish = () => finish()
    return () => animation.cancel()
  }, [isDone])

  return (
    <li ref={row} className={styles.leaving} aria-hidden="true" inert>
      {isDone && <IconCircleCheckFilled className={styles.check} size={36} />}
      {children}
    </li>
  )
}
