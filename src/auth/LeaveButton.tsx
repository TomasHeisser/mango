import { useState } from 'react'
import { isSynced, whenSynced } from '../shared/sync.ts'
import styles from './LeaveButton.module.css'
import { leave } from './session.ts'

/**
 * Al salir se borran los datos del dispositivo. Si hay cambios que el servidor todavía no recibió,
 * se perderían: es lo único que se pregunta antes, porque no tiene vuelta atrás.
 */
export function LeaveButton({ className = '' }: { className?: string | undefined }) {
  const [isAsking, setIsAsking] = useState(false)

  async function tryToLeave() {
    if (await isSynced()) return leave()
    setIsAsking(true)
    // Si vuelve la conexión, ya no hay nada que perder.
    whenSynced().then(
      () => setIsAsking(false),
      () => {},
    )
  }

  if (!isAsking) {
    return (
      <button type="button" className={className} onClick={tryToLeave}>
        Salir
      </button>
    )
  }
  return (
    <div role="alert" className={styles.question}>
      <p>
        Hay cambios sin sincronizar. Si salís ahora, se pierden. Para conservarlos, esperá a tener
        conexión.
      </p>
      <button type="button" className={className} onClick={() => setIsAsking(false)}>
        Quedarme
      </button>
      <button type="button" className={`${className} ${styles.lose}`} onClick={leave}>
        Salir y perderlos
      </button>
    </div>
  )
}
