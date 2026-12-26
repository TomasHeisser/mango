import type { ReactNode } from 'react'
import styles from './Badge.module.css'

/** Un dibujo o una letra al principio de un renglón. Solo acompaña: el nombre siempre está al lado. */
export function Badge({ children }: { children: ReactNode }) {
  return (
    <span className={styles.badge} aria-hidden="true">
      {children}
    </span>
  )
}
