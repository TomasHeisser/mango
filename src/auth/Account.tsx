import { IconCloudCheck } from '@tabler/icons-react'
import { Link } from 'react-router'
import { fromHere } from '../navigation/BackLink.tsx'
import { useUnsynced } from '../shared/unsynced.ts'
import styles from './Account.module.css'
import { LeaveButton } from './LeaveButton.tsx'
import type { Session } from './session.ts'

export function Account({ session }: { session: Session }) {
  const isUnsynced = useUnsynced()
  return (
    <section className={styles.account}>
      <h2>Tu cuenta</h2>
      <p className={styles.email}>{session.email}</p>
      {/* Si falta algo, lo dice el aviso que va arriba en todas las pantallas. */}
      {!isUnsynced && (
        <p className={styles.synced}>
          <IconCloudCheck aria-hidden="true" size={20} />
          Todo lo que cargaste está en la nube.
        </p>
      )}
      <LeaveButton className={styles.button} />
      <Link to="/ajustes/eliminar-cuenta" state={fromHere} className={styles.delete}>
        Eliminar mi cuenta
      </Link>
    </section>
  )
}
