import { IconX } from '@tabler/icons-react'
import styles from './Notice.module.css'
import { closeNotice, useNotice } from './notices.ts'

export function Notice() {
  const notice = useNotice()

  return (
    // El contenedor existe siempre, para que los lectores de pantalla anuncien el aviso.
    <div role="status">
      {notice && (
        <div className={`${styles.notice} ${notice.isError ? styles.error : ''}`}>
          {notice.text}
          <button type="button" className={styles.close} aria-label="Cerrar" onClick={closeNotice}>
            <IconX aria-hidden="true" size={20} />
          </button>
        </div>
      )}
    </div>
  )
}
