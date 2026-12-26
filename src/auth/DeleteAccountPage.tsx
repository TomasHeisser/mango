import { type FormEvent, useState } from 'react'
import { DownloadButton } from '../data/DownloadButton.tsx'
import { Page } from '../navigation/Page.tsx'
import { Field } from '../shared/fields.tsx'
import { confirmIdentity, deleteAccount } from './account.ts'
import styles from './DeleteAccountPage.module.css'
import type { Session } from './session.ts'
import { signInError } from './signInError.ts'

const WORD = 'ELIMINAR'

/** Borra todo, sin vuelta atrás. Por eso, a diferencia del resto de la app, pregunta antes. */
export function DeleteAccountPage({ session, isAdmin }: { session: Session; isAdmin: boolean }) {
  return (
    <Page title="Eliminar mi cuenta" back="/ajustes">
      {isAdmin ? (
        <p className={styles.text}>
          Administrás Mango. Si eliminás tu cuenta, nadie más podría invitar ni quitar el acceso,
          así que no se puede hacer desde acá. Primero dale el rol a otra persona y quitate el tuyo
          desde la consola de Firebase.
        </p>
      ) : (
        <DeleteAccount session={session} />
      )}
    </Page>
  )
}

function DeleteAccount({ session: { userId, email } }: { session: Session }) {
  const [word, setWord] = useState('')
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const [step, setStep] = useState<'asking' | 'confirming' | 'deleting'>('asking')
  const [error, setError] = useState<string | null>(null)
  const isConfirmed = word.trim().toUpperCase() === WORD

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWasSubmitted(true)
    setError(null)
    if (!isConfirmed) return
    setStep('confirming')
    try {
      await confirmIdentity(email)
    } catch (cause) {
      setError(signInError(cause))
      setStep('asking')
      return
    }
    setStep('deleting')
    try {
      // Al terminar se cierra la sesión y la app vuelve sola al ingreso.
      await deleteAccount(userId, email)
    } catch {
      setError('No se terminó de eliminar. Revisá tu conexión y volvé a intentarlo.')
      setStep('asking')
    }
  }

  return (
    <div className={styles.page}>
      <p className={styles.text}>
        <strong>Se borra todo y no se puede deshacer:</strong> movimientos, controles, personas,
        planes, fijos, categorías y etiquetas. También tu acceso: para volver a usar Mango te tienen
        que invitar otra vez.
      </p>
      <section className={styles.section}>
        <h2>Antes, guardá una copia</h2>
        <p className={styles.details}>
          Es un Excel con todo lo que cargaste. Si volvés, sirve para recuperarlo.
        </p>
        <DownloadButton userId={userId}>Descargar en Excel</DownloadButton>
      </section>
      <form className={styles.section} onSubmit={submit} noValidate>
        <h2>Eliminar {email}</h2>
        <Field
          label={`Para confirmar, escribí ${WORD}`}
          autoComplete="off"
          autoCapitalize="characters"
          value={word}
          onChange={(event) => setWord(event.target.value)}
          problem={wasSubmitted && !isConfirmed ? `Escribí ${WORD}` : undefined}
          disabled={step !== 'asking'}
        />
        <p className={styles.details}>Después Google te va a pedir que confirmes tu cuenta.</p>
        <button type="submit" className={styles.delete} disabled={step !== 'asking'}>
          {step === 'asking' && 'Eliminar mi cuenta'}
          {step === 'confirming' && 'Esperando a Google…'}
          {step === 'deleting' && 'Eliminando… No cierres Mango'}
        </button>
        <p role="alert" className={styles.error}>
          {error}
        </p>
      </form>
    </div>
  )
}
