import { useState } from 'react'
import styles from './chips.module.css'
import { Field } from './fields.tsx'

type AddByNameProps = {
  label: string
  maxLength: number
  /** Qué impide usar un nombre. */
  findProblem: (name: string) => string | undefined
  onAdd: (name: string) => void
}

/** Agrega algo que solo tiene nombre, sin salir del formulario donde se está. */
export function AddByName({ label, maxLength, findProblem, onAdd }: AddByNameProps) {
  const [name, setName] = useState('')
  const [problem, setProblem] = useState<string>()

  function add() {
    const found = findProblem(name)
    setProblem(found)
    if (found) return
    onAdd(name.trim())
    setName('')
  }

  return (
    <div className={styles.new}>
      <Field
        label={label}
        autoComplete="off"
        maxLength={maxLength}
        value={name}
        onChange={(event) => setName(event.target.value)}
        // Enter agrega el nombre, en lugar de guardar todo el formulario.
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault()
          add()
        }}
        problem={problem}
      />
      <button type="button" className={styles.chip} onClick={add}>
        Agregar
      </button>
    </div>
  )
}
