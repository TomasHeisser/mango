import { IconReload } from '@tabler/icons-react'
import { Fragment, type ReactNode, useRef, useState } from 'react'
import styles from './Drafted.module.css'
import { type Draft, draftOf, dropDraft, putDraft } from './drafts.ts'
import { showNotice } from './notices.ts'

type DraftedProps<Values> = {
  userId: string
  /** Qué se completa, por ejemplo `persona/nueva`. */
  id: string
  /** Cómo está guardado hoy, o vacío si es algo nuevo. */
  original: Values
  isNew?: boolean
  /** Lo que importa al comparar, si hay formas distintas de escribir lo mismo. */
  compared?: (values: Values) => unknown
  children: (form: {
    /** Lo que había quedado escrito. */
    draft: Values | undefined
    original: Values
    onChange: (values: Values) => void
    /** Envuelve lo que guarda: si el original cambió, primero hay que elegir con cuál seguir. */
    saving: <Args extends unknown[]>(run: (...args: Args) => void) => (...args: Args) => void
  }) => ReactNode
}

/** Un formulario que conserva lo escrito al ir a mirar otra cosa, hasta cerrar la app. */
export function Drafted<Values>(props: DraftedProps<Values>) {
  const { userId, id, original, isNew = false, compared = (values) => values, children } = props
  const textOf = (values: Values) => JSON.stringify(compared(values))
  const [draft, setDraft] = useState(() => draftOf<Values>(userId, id))
  const [isRestored, setIsRestored] = useState(draft !== undefined)
  /** Cambia cuando el formulario tiene que volver a empezar con otros datos. */
  const [version, setVersion] = useState(0)
  const warning = useRef<HTMLDivElement>(null)

  const now = textOf(original)
  // Sin nada escrito, el formulario sigue al original.
  const base = draft?.base ?? now
  const hasChanged = base !== now

  function put(next: Draft<Values> | undefined) {
    if (next) putDraft(userId, id, next)
    else dropDraft(userId, id)
    setDraft(next)
  }

  function startWith(next: Draft<Values> | undefined) {
    put(next)
    setIsRestored(next !== undefined)
    setVersion((version) => version + 1)
  }

  /** Se puede tocar sin querer: lo borrado se recupera. */
  function discard() {
    startWith(undefined)
    showNotice({
      text: 'Se borró lo escrito',
      action: { label: 'Deshacer', run: () => startWith(draft) },
    })
  }

  return (
    <div>
      {draft && hasChanged ? (
        <div ref={warning} className={styles.changed} role="alert" tabIndex={-1}>
          <p>Esto cambió mientras lo corregías. Si guardás lo tuyo, reemplaza a lo nuevo.</p>
          <button
            type="button"
            className={styles.button}
            onClick={() => startWith({ ...draft, base: now })}
          >
            Seguir con lo mío
          </button>
          <button type="button" className={styles.button} onClick={discard}>
            Ver lo nuevo
          </button>
        </div>
      ) : (
        draft &&
        isRestored && (
          <div className={styles.unsaved}>
            <p>{isNew ? 'Esto todavía no se guardó.' : 'Tenés cambios sin guardar.'}</p>
            <button type="button" className={styles.button} onClick={discard}>
              <IconReload aria-hidden="true" size={18} />
              Descartar
            </button>
          </div>
        )
      )}
      <Fragment key={`${version} ${base}`}>
        {children({
          draft: draft?.values,
          original,
          // Si quedó como estaba, no hay nada para conservar.
          onChange: (values) => put(textOf(values) === base ? undefined : { values, base }),
          saving:
            (run) =>
            (...args) => {
              if (draft && hasChanged) return warning.current?.focus()
              put(undefined)
              run(...args)
            },
        })}
      </Fragment>
    </div>
  )
}
