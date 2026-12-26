import { IconChevronRight } from '@tabler/icons-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import styles from '../shared/ledger.module.css'
import { fromHere } from './BackLink.tsx'

type LinkRowProps = { to: string; name: string; children?: ReactNode }

/** Una fila de una lista que lleva a otra pantalla, con lo que conviene saber antes de entrar. */
export function LinkRow({ to, name, children }: LinkRowProps) {
  return (
    <li>
      <Link to={to} state={fromHere} className={`${styles.row} pressable-row`}>
        <span className={styles.name}>
          {name}
          {children && <span className={styles.details}>{children}</span>}
        </span>
        <IconChevronRight aria-hidden="true" size={20} />
      </Link>
    </li>
  )
}
