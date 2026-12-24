import styles from './fields.module.css'

/** Guardar queda siempre a la vista, con un fondo que tapa lo que pasa por detrás. */
export function SaveBar() {
  return (
    <div className={styles.saveBar}>
      <button type="submit" className={styles.save}>
        Guardar
      </button>
    </div>
  )
}
