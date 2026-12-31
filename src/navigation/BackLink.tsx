import { IconArrowLeft, IconX } from '@tabler/icons-react'
import type { MouseEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { growFromPlus } from './fromPlus.ts'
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
export function BackLink({ to, isClose = false }: { to: string; isClose?: boolean }) {
  const { pathname, state } = useLocation()
  const navigate = useNavigate()

  function goBack(event: MouseEvent) {
    const isLoad = pathname === '/nuevo'
    if (!state?.cameFromApp && !isLoad) return
    event.preventDefault()
    const go = () => (state?.cameFromApp ? navigate(-1) : navigate(to))
    if (isLoad) growFromPlus('close', go)
    else go()
  }

  return (
    <Link
      to={to}
      className={`${styles.action} ${styles.back} pressable`}
      aria-label={isClose ? 'Cerrar' : 'Volver'}
      data-close={isClose || undefined}
      onClick={goBack}
    >
      {isClose ? <IconX aria-hidden="true" /> : <IconArrowLeft aria-hidden="true" />}
    </Link>
  )
}
