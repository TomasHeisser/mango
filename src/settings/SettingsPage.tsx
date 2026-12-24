import { IconChevronRight } from '@tabler/icons-react'
import { Link } from 'react-router'
import { Account } from '../auth/Account.tsx'
import type { Session } from '../auth/session.ts'
import { Page } from '../navigation/Page.tsx'
import styles from './SettingsPage.module.css'

export function SettingsPage({ session }: { session: Session }) {
  return (
    <Page title="Ajustes">
      <Link to="/ajustes/fijos" className={styles.link}>
        <span>
          Fijos
          <span className={styles.details}>Lo que pagás o cobrás todos los meses</span>
        </span>
        <IconChevronRight aria-hidden="true" size={20} />
      </Link>
      <Account session={session} />
    </Page>
  )
}
