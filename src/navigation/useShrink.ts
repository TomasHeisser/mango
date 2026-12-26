import { useEffect, useState } from 'react'
import { useLocation } from 'react-router'

/** Cuánto hay que recorrer en un sentido para que cuente: un dedo que tiembla no la mueve. */
const MIN_TRAVEL_PX = 14
/** Cerca del principio la barra siempre está completa. */
const TOP_PX = 24

/** Si la barra de abajo va achicada: se achica al bajar y vuelve al subir o al cambiar de pantalla. */
export function useShrink() {
  const { pathname } = useLocation()
  const [isSmall, setIsSmall] = useState(false)

  // biome-ignore lint/correctness/useExhaustiveDependencies: cada pantalla empieza con la barra completa.
  useEffect(() => {
    setIsSmall(false)
    let last = window.scrollY
    let turn = last
    let isDown = false

    const follow = () => {
      // En iPhone el contenido rebota en los extremos: ese ida y vuelta no es bajar ni subir.
      const end = document.documentElement.scrollHeight - window.innerHeight
      const y = Math.max(0, Math.min(window.scrollY, end))
      // Volver al lugar donde se estaba es un salto, no un recorrido.
      const isJump = Math.abs(y - last) > window.innerHeight / 2
      if (isJump || y > last !== isDown) {
        isDown = y > last
        turn = isJump ? y : last
      }
      last = y
      if (y < TOP_PX) setIsSmall(false)
      else if (Math.abs(y - turn) > MIN_TRAVEL_PX) setIsSmall(isDown)
    }
    window.addEventListener('scroll', follow, { passive: true })
    return () => window.removeEventListener('scroll', follow)
  }, [pathname])

  return isSmall
}
