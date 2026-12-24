import { IconChevronRight } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import styles from './Disclosure.module.css'

type DisclosureProps = {
  summary: ReactNode
  /** Si empieza desplegado. Después, solo cambia al tocarlo. */
  startsOpen?: boolean
  /** Menos llamativo, para lo que ya no hay que mirar. */
  isQuiet?: boolean
  children: ReactNode
}

/** Algo que se despliega y se pliega al tocar su título. */
export function Disclosure({ summary, startsOpen, isQuiet, children }: DisclosureProps) {
  return (
    <details className={styles.disclosure} open={startsOpen}>
      <summary className={`${styles.summary} ${isQuiet ? styles.quiet : ''} pressable-row`}>
        <IconChevronRight aria-hidden="true" size={20} />
        <span>{summary}</span>
      </summary>
      {children}
    </details>
  )
}
