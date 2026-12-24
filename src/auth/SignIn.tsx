import { useState } from 'react'
import styles from './SignIn.module.css'
import { enterWithGoogle } from './session.ts'
import { signInError } from './signInError.ts'

export function SignIn() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
      <p className={styles.note}>Tus gastos, tus saldos y quién le debe a quién.</p>
      <button type="button" className={styles.button} onClick={enter} disabled={busy}>
        {busy ? 'Esperando a Google…' : 'Entrar con Google'}
      </button>
      <p role="alert" className={styles.error}>
        {error}
      </p>
    </main>
  )
}
