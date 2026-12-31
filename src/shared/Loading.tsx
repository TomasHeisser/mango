import { useEffect, useState } from 'react'
import styles from './Loading.module.css'

const DELAY_MS = 1000
/** Entre una espera y la siguiente pasa menos que esto. */
const GAP_MS = 100

/** Desde cuándo se espera. Varias seguidas, como la sesión y después los datos, son una sola. */
let since: number | undefined
let forgetting: ReturnType<typeof setTimeout> | undefined

const waited = () => (since === undefined ? 0 : Date.now() - since)

/**
 * Lo que se ve mientras llegan los datos. Aparece solo si tardan más de un segundo: casi siempre están
 * antes, y sería un parpadeo. Va siempre que todavía no se sabe, para que no parezca que no hay nada.
 */
export function Loading({ isWhole = false }: { isWhole?: boolean }) {
  const [isLate, setIsLate] = useState(() => waited() >= DELAY_MS)

  useEffect(() => {
    clearTimeout(forgetting)
    since ??= Date.now()
    const timer = setTimeout(() => setIsLate(true), DELAY_MS - waited())
    return () => {
      clearTimeout(timer)
      forgetting = setTimeout(() => {
        since = undefined
      }, GAP_MS)
    }
  }, [])

  const text = (
    <p role="status" className={styles.loading}>
      {isLate && 'Cargando…'}
    </p>
  )
  return isWhole ? <div className={styles.whole}>{text}</div> : text
}
