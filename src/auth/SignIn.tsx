import { useEffect, useState } from 'react'
import { forgetFarewell, readFarewell } from './account.ts'
import { hasLeftovers } from './leftovers.ts'
import styles from './SignIn.module.css'
import { enterWithGoogle } from './session.ts'
import { signInError } from './signInError.ts'

export function SignIn() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [farewell] = useState(readFarewell)
  useEffect(forgetFarewell, [])

  async function enter() {
    setBusy(true)
    setError(null)
    try {
      await enterWithGoogle()
    } catch (cause) {
      setError(signInError(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className={styles.main}>
      <img src="/icon.svg" alt="" className={styles.icon} />
      <h1>Mango</h1>
      {farewell ? (
        <p role="status" className={styles.note}>
          Se borraron tus datos y tu acceso.
          {farewell === 'partial' &&
            ' Quedó registrado solo tu email: pedile a quien te invitó que lo quite.'}
        </p>
      ) : (
        <p className={styles.note}>Tus gastos, tus saldos y quién le debe a quién.</p>
      )}
      {hasLeftovers() && (
        <p role="status" className={styles.note}>
          En este dispositivo puede haber cambios sin sincronizar. Para no perderlos, entrá con la
          misma cuenta que antes.
        </p>
      )}
      <button type="button" className={styles.button} onClick={enter} disabled={busy}>
        {busy ? 'Esperando a Google…' : 'Entrar con Google'}
      </button>
      <p role="alert" className={styles.error}>
        {error}
      </p>
    </main>
  )
}
