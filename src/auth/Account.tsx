import { Link } from 'react-router'
import { fromHere } from '../navigation/BackLink.tsx'
import styles from './Account.module.css'
import { LeaveButton } from './LeaveButton.tsx'
import type { Session } from './session.ts'

export function Account({ session }: { session: Session }) {
  return (
    <section className={styles.account}>
      <h2>Tu cuenta</h2>
      <p className={styles.email}>{session.email}</p>
      <LeaveButton className={styles.button} />
      <Link to="/ajustes/eliminar-cuenta" state={fromHere} className={styles.delete}>
        Eliminar mi cuenta
      </Link>
    </section>
  )
}
