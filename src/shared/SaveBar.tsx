import styles from './fields.module.css'

type SaveBarProps = {
  /** Con más datos opcionales debajo: va junto a lo último que hace falta. */
  isInside?: boolean
}

/** Guardar queda siempre a la vista, con un fondo que tapa lo que pasa por detrás. */
export function SaveBar({ isInside = false }: SaveBarProps) {
  return (
    <div className={styles.saveBar} data-inside={isInside || undefined}>
      <button type="submit" className={styles.save}>
        Guardar
      </button>
    </div>
  )
}
