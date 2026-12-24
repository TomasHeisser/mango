import { IconX } from '@tabler/icons-react'
import { useState } from 'react'
import styles from './Notice.module.css'
import { closeNotice, pauseNotice, resumeNotice, useNotice } from './notices.ts'

export function Notice() {
  const notice = useNotice()
  // El último sigue dibujado al cerrarse, para que se vaya de a poco y no de golpe.
  const [last, setLast] = useState(notice)
  if (notice && notice !== last) setLast(notice)

  function runAction() {
    closeNotice()
    notice?.action?.run()
  }

  return (
    // El contenedor existe siempre, para que los lectores de pantalla anuncien el aviso.
    <div role="status">
      {last && (
        <div
          key={last.id}
          className={`${styles.notice} ${last.isError ? styles.error : ''}`}
          aria-hidden={!notice}
          inert={!notice}
          onPointerEnter={pauseNotice}
          onPointerLeave={resumeNotice}
          onFocus={pauseNotice}
          onBlur={resumeNotice}
        >
          <span className={styles.text}>{last.text}</span>
          {last.action && (
            <button type="button" className={styles.action} onClick={runAction}>
              {last.action.label}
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
