import type { ReactNode } from 'react'
import type { Tone } from '../categories/category.ts'
import styles from './Badge.module.css'

/** Un dibujo o una letra al principio de un renglón. Solo acompaña: el nombre siempre está al lado. */
export function Badge({ tone, children }: { tone?: Tone | undefined; children: ReactNode }) {
  return (
    <span className={styles.badge} data-tone={tone} aria-hidden="true">
      {children}
    </span>
  )
}
