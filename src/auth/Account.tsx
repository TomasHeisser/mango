import styles from './Account.module.css'
import { leave, type Session } from './session.ts'

export function Account({ session }: { session: Session }) {
  return (
    <section className={styles.account}>
      <h2>Tu cuenta</h2>
      <p className={styles.email}>{session.email}</p>
      <button type="button" className={styles.button} onClick={leave}>
        Salir
      </button>
    </section>
  )
}
