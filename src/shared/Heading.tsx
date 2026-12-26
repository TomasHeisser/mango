import type { ReactNode } from 'react'
import styles from './Heading.module.css'

/** El título de una sección, con su total a la derecha: se sabe cuánto suma sin recorrerla. */
export function Heading({ children, total }: { children: ReactNode; total?: ReactNode }) {
  return (
    <div className={styles.heading}>
      <h2>{children}</h2>
      {total && <p>{total}</p>}
    </div>
  )
}
