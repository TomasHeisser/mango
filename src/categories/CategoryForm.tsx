import { type FormEvent, useState } from 'react'
import { Field, SelectField } from '../shared/fields.tsx'
import styles from './CategoriesPage.module.css'
import {
  type Category,
  findNameProblem,
  type Group,
  groups,
  kindOf,
  MAX_CATEGORY_NAME,
} from './category.ts'

/** Lo que se puede hacer con una que ya existe, además de cambiarla. */
export type CategoryAction = { label: string; run: () => void; isDanger?: boolean }

type CategoryFormProps = {
  categories: Category[]
  /** La que se cambia. Sin esto, es una nueva. */
  initial?: Category
  action?: CategoryAction
  onSave: (change: Pick<Category, 'name' | 'group'>) => void
  onCancel: () => void
}

export function CategoryForm({ categories, initial, action, onSave, onCancel }: CategoryFormProps) {
  const [name, setName] = useState(initial?.name ?? '')
  const [group, setGroup] = useState<Group>(initial?.group ?? 'otros')
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const kind = kindOf(group)
  const problem = findNameProblem(categories, { id: initial?.id, name, kind })
  // Una que ya existe no pasa de gasto a ingreso: cambiaría el historial.
  const options = initial ? groups.filter(([id]) => kindOf(id) === initial.kind) : [...groups]

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWasSubmitted(true)
    if (!problem) onSave({ name: name.trim(), group })
  }

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <Field
        label="Nombre"
        autoComplete="off"
        maxLength={MAX_CATEGORY_NAME}
        autoFocus={!initial}
        value={name}
        onChange={(event) => setName(event.target.value)}
        problem={wasSubmitted ? problem : undefined}
      />
      <SelectField
        label="Grupo"
        options={options}
        value={group}
        onChange={(value) => setGroup(value as Group)}
      />
      <div className={styles.buttons}>
        <button type="submit" className={styles.save}>
          Guardar
        </button>
        <button type="button" className={styles.action} onClick={onCancel}>
          Cancelar
        </button>
        {action && (
          <button
            type="button"
            className={`${styles.action} ${styles.last} ${action.isDanger ? styles.danger : ''}`}
            onClick={action.run}
          >
            {action.label}
          </button>
        )}
      </div>
    </form>
  )
}
