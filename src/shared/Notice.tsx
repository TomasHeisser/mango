import { IconX } from '@tabler/icons-react'
import styles from './Notice.module.css'
import { closeNotice, useNotice } from './notices.ts'

export function Notice() {
  const notice = useNotice()

  function runAction() {
    closeNotice()
    notice?.action?.run()
  }

  return (
    // El contenedor existe siempre, para que los lectores de pantalla anuncien el aviso.
    <div role="status">
      {notice && (
        <div className={`${styles.notice} ${notice.isError ? styles.error : ''}`}>
          <span className={styles.text}>{notice.text}</span>
          {notice.action && (
            <button type="button" className={styles.action} onClick={runAction}>
              {notice.action.label}
            </button>
          )}
          <button type="button" className={styles.close} aria-label="Cerrar" onClick={closeNotice}>
            <IconX aria-hidden="true" size={20} />
          </button>
        </div>
      )}
    </div>
  )
}
