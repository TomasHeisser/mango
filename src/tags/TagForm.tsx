import { type FormEvent, useState } from 'react'
import { Field } from '../shared/fields.tsx'
import styles from '../shared/ledger.module.css'
import { findTagProblem, MAX_TAG_NAME, type SavedTag } from './tags.ts'

type TagFormProps = {
  tags: SavedTag[]
  /** La que se renombra. Sin esto, es una nueva. */
  initial?: SavedTag
  onSave: (name: string) => void
  onCancel: () => void
}

export function TagForm({ tags, initial, onSave, onCancel }: TagFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const problem = findTagProblem(tags, name, initial?.id)

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWasSubmitted(true)
    if (!problem) onSave(name.trim())
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Field
        label="Nombre"
        autoComplete="off"
        maxLength={MAX_TAG_NAME}
        autoFocus={!initial}
        value={name}
        onChange={(event) => setName(event.target.value)}
        problem={wasSubmitted ? problem : undefined}
      />
      <div className={styles.buttons}>
        <button type="submit" className={styles.save}>
          Guardar
        </button>
        <button type="button" className={styles.action} onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
