import type { Access } from './access.ts'
import { isDeletingAccount } from './account.ts'
import { LeaveButton } from './LeaveButton.tsx'
import styles from './SignIn.module.css'

type Reason = Exclude<Access, 'checking' | 'invited' | 'admin'>

const messages: Record<Reason, { title: string; text: string }> = {
  'not-invited': {
    title: 'Todavía no tenés acceso',
    text: 'Esta cuenta no está en la lista de invitados. Pedile acceso a quien te compartió Mango, o salí y entrá con otra cuenta.',
  },
  offline: {
    title: 'Necesitamos conexión',
    text: 'La primera vez en este dispositivo hace falta internet para comprobar tu acceso. Cuando vuelva la conexión, seguimos solos.',
  },
  error: {
    title: 'No pudimos comprobar tu acceso',
    text: 'Puede ser un problema momentáneo. Probá de nuevo en un rato.',
  },
}

export function NoAccess({ reason, email }: { reason: Reason; email: string }) {
  if (isDeletingAccount()) {
    return (
      <main className={styles.main}>
        <p role="status">Eliminando tu cuenta…</p>
      </main>
    )
  }
  const { title, text } = messages[reason]
  return (
    <main className={styles.main}>
      <img src="/icon.svg" alt="" className={styles.icon} />
      <h1>{title}</h1>
      <p className={styles.note}>{text}</p>
      <p className={styles.email}>{email}</p>
      {reason === 'error' && (
        <button type="button" className={styles.button} onClick={() => location.reload()}>
          Reintentar
        </button>
      )}
      <LeaveButton className={styles.secondary} />
    </main>
  )
}
