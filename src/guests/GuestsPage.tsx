import { type FormEvent, useEffect, useState } from 'react'
import { Page } from '../navigation/Page.tsx'
import { Field } from '../shared/fields.tsx'
import { Loading } from '../shared/Loading.tsx'
import styles from '../shared/ledger.module.css'
import { showNotice } from '../shared/notices.ts'
import { shareText } from '../shared/share.ts'
import { cleanEmail, findEmailProblem, type Guest, MAX_EMAIL } from './guests.ts'
import { inviteGuest, removeGuest, watchGuests } from './store.ts'

const warn = () =>
  showNotice({ text: 'No se pudo cambiar la lista de invitados. Probá de nuevo.', isError: true })

/** Quiénes pueden entrar. Solo la ve quien administra, y nunca muestra datos de los demás. */
export function GuestsPage() {
  const [guests, setGuests] = useState<Guest[] | 'error'>()
  useEffect(() => watchGuests(setGuests, () => setGuests('error')), [])

  return (
    <Page title="Invitados" back="/ajustes">
      {guests === 'error' ? (
        <p>No pudimos leer la lista de invitados. Cerrá Mango y volvé a abrirlo.</p>
      ) : guests ? (
        <Guests guests={guests} />
      ) : (
        <Loading />
      )}
    </Page>
  )
}

function Guests({ guests }: { guests: Guest[] }) {
  const [isAdding, setIsAdding] = useState(false)

  function invite(email: string) {
    inviteGuest(email).catch(warn)
    showNotice({ text: `${email} ya puede entrar. Pasale el enlace.` })
    setIsAdding(false)
  }

  function remove(email: string) {
    removeGuest(email).catch(warn)
    showNotice({
      text: `${email} ya no puede entrar. Sus datos se conservan.`,
      action: { label: 'Deshacer', run: () => inviteGuest(email).catch(warn) },
    })
  }

  return (
    <div className={styles.page}>
      <p>
        Cada persona entra con su cuenta de Google y tiene sus propios datos: desde Mango no podés
        ver los de nadie, ni nadie los tuyos.
      </p>
      {isAdding ? (
        <InviteForm guests={guests} onSave={invite} onCancel={() => setIsAdding(false)} />
      ) : (
        <button type="button" className={styles.add} onClick={() => setIsAdding(true)}>
          Invitar a alguien
        </button>
      )}
      <section>
        <h2>Pueden entrar</h2>
        <ul>
          {guests.map(({ email, isAdmin }) => (
            <li key={email} className={styles.row}>
              <span className={styles.name}>
                {email}
                {isAdmin && <span className={styles.details}>Administra Mango</span>}
              </span>
              {!isAdmin && (
                <button
                  type="button"
                  className={`${styles.action} ${styles.danger}`}
                  aria-label={`Quitar el acceso de ${email}`}
                  onClick={() => remove(email)}
                >
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>
      <div className={styles.buttons}>
        <button
          type="button"
          className={styles.outlined}
          onClick={() => shareText(location.origin, 'Enlace copiado')}
        >
          Compartir el enlace
        </button>
      </div>
      <p className={styles.details}>
        Mango no manda correos: pasales el enlace vos. Al quitar el acceso, sus datos se conservan
        por si vuelve.
      </p>
    </div>
  )
}

type InviteFormProps = {
  guests: Guest[]
  onSave: (email: string) => void
  onCancel: () => void
}

function InviteForm({ guests, onSave, onCancel }: InviteFormProps) {
  const [text, setText] = useState('')
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const email = cleanEmail(text)
  const problem = findEmailProblem(guests, email)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWasSubmitted(true)
    if (!problem) onSave(email)
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Field
        label="Email de su cuenta de Google"
        type="email"
        autoComplete="off"
        autoCapitalize="none"
        maxLength={MAX_EMAIL}
        autoFocus
        value={text}
        onChange={(event) => setText(event.target.value)}
        problem={wasSubmitted ? problem : undefined}
      />
      <div className={styles.buttons}>
        <button type="submit" className={styles.save}>
          Dar acceso
        </button>
        <button type="button" className={styles.action} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
