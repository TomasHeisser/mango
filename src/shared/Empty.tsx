import type { ReactNode } from 'react'
import styles from './Empty.module.css'

/** Cuando no hay nada para mostrar. El mango va solo acá y al entrar: en todas partes cansaría. */
export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className={styles.empty}>
      <svg viewBox="100 64 316 360" aria-hidden="true">
        <path
          className={styles.fruit}
          d="M286 150c78-6 124 50 118 126-7 84-78 142-160 142-86 0-140-54-136-122 4-62 52-92 96-108 34-12 52-35 82-38Z"
        />
        <path
          className={styles.stem}
          d="M280 158c-9 0-16-7-15-16 2-22 9-40 21-55 5-7 15-8 22-3s8 15 3 22c-8 11-14 23-16 38-1 8-7 14-15 14Z"
        />
        <path className={styles.leaf} d="M300 118c20-42 62-58 112-46-14 46-60 70-112 46Z" />
      </svg>
      <p>{children}</p>
    </div>
  )
}
