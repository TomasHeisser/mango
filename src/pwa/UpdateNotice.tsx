import { useEffect, useState } from 'react'
import styles from './UpdateNotice.module.css'
import { applyUpdate, watchForUpdates } from './updates.ts'

export function UpdateNotice() {
  const [worker, setWorker] = useState<ServiceWorker | null>(null)

  useEffect(() => watchForUpdates(setWorker), [])

  return (
    // El contenedor existe siempre, para que los lectores de pantalla anuncien el aviso.
    <div role="status">
      {worker && (
        <div className={styles.notice}>
          Hay una versión nueva de Mango.
          <button type="button" className={styles.button} onClick={() => applyUpdate(worker)}>
            Actualizar
          </button>
        </div>
      )}
    </div>
  )
}
