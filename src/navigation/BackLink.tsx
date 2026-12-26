import { IconArrowLeft } from '@tabler/icons-react'
import type { MouseEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import styles from './Page.module.css'

/**
 * Va en todo enlace que lleva a otra pantalla, salvo los de la barra: ahí se cambia de sección, y no
 * hay a dónde volver. Con esto aparece Volver, que regresa a donde se estaba.
 */
export const fromHere = { cameFromApp: true }

/**
 * Vuelve a donde se estaba, con su desplazamiento. Si la pantalla se abrió directo desde una
 * dirección, no hay a dónde volver y va a la sección a la que pertenece.
 */
export function BackLink({ to }: { to: string }) {
  const { state } = useLocation()
  const navigate = useNavigate()

  function goBack(event: MouseEvent) {
    if (!state?.cameFromApp) return
    event.preventDefault()
    navigate(-1)
  }

  return (
    <Link
      to={to}
      className={`${styles.action} ${styles.back} pressable`}
      aria-label="Volver"
      onClick={goBack}
    >
      <IconArrowLeft aria-hidden="true" />
    </Link>
  )
}
