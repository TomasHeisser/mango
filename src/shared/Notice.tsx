import { IconX } from '@tabler/icons-react'
import { useEffect, useState } from 'react'
import styles from './Notice.module.css'
import { closeNotice, pauseNotice, resumeNotice, useNotice } from './notices.ts'
import { useSwipeUp } from './useSwipeUp.ts'

export function Notice() {
  const notice = useNotice()
  // El último sigue dibujado al cerrarse, para que se vaya de a poco y no de golpe.
  const [last, setLast] = useState(notice)
  if (notice && notice !== last) setLast(notice)

  const swipe = useSwipeUp(closeNotice)

  // Al cambiar de aplicación, el aviso espera: si no, Deshacer desaparecería sin haberlo visto.
  useEffect(() => {
    const onChange = () => (document.hidden ? pauseNotice() : resumeNotice())
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])

  function runAction() {
    closeNotice()
    notice?.action?.run()
  }

  return (
    // El contenedor existe siempre, para que los lectores de pantalla anuncien el aviso.
    <div role="status">
      {last && (
        // biome-ignore lint/a11y/noStaticElementInteractions: deslizarlo es un atajo. Para cerrarlo está su botón.
        <div
          key={last.id}
          className={`${styles.notice} ${last.isError ? styles.error : ''}`}
          aria-hidden={!notice}
          inert={!notice}
          {...swipe}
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
