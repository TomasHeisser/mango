import { type PointerEvent, useRef } from 'react'

/** Recién con este recorrido es un deslizamiento: antes puede ser un toque a un botón. */
const SLOP_PX = 8
/** Cuánto hay que subirlo para que se cierre, o a qué velocidad, en píxeles por milisegundo. */
const FAR_PX = 28
const FAST = 0.3
/** Si el dedo se quedó quieto antes de soltar, la velocidad que traía ya no cuenta. */
const STILL_MS = 80

type Drag = { id: number; startY: number; lastY: number; lastAt: number; speed: number }

/** Deja descartar algo deslizándolo hacia arriba: sigue al dedo y, si no se lo sube, vuelve. */
export function useSwipeUp(onDismiss: () => void) {
  const drag = useRef<Drag | undefined>(undefined)
  const isMoving = useRef(false)

  function finish(event: PointerEvent<HTMLElement>, canDismiss: boolean) {
    const { style } = event.currentTarget
    const current = drag.current
    drag.current = undefined
    if (!current || !isMoving.current) return
    isMoving.current = false
    style.transition = ''
    const distance = current.startY - event.clientY
    const isFlick = current.speed > FAST && event.timeStamp - current.lastAt < STILL_MS
    if (canDismiss && distance > 0 && (distance > FAR_PX || isFlick)) {
      // Sigue para el mismo lado, en lugar de volver antes de irse.
      style.transform = 'translateY(-150%)'
      onDismiss()
    } else style.transform = ''
  }

  return {
    onPointerDown: ({ isPrimary, pointerId, clientY, timeStamp }: PointerEvent<HTMLElement>) => {
      if (!isPrimary) return
      drag.current = { id: pointerId, startY: clientY, lastY: clientY, lastAt: timeStamp, speed: 0 }
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const current = drag.current
      if (!current || current.id !== event.pointerId) return
      const offset = event.clientY - current.startY
      if (!isMoving.current) {
        if (Math.abs(offset) < SLOP_PX) return
        isMoving.current = true
        // A partir de acá el toque es del aviso: al soltar no se aprieta ningún botón.
        event.currentTarget.setPointerCapture(event.pointerId)
        event.currentTarget.style.transition = 'none'
      }
      const elapsed = event.timeStamp - current.lastAt
      if (elapsed > 0) current.speed = (current.lastY - event.clientY) / elapsed
      Object.assign(current, { lastY: event.clientY, lastAt: event.timeStamp })
      // Hacia abajo no va a ningún lado: ofrece resistencia.
      event.currentTarget.style.transform = `translateY(${offset < 0 ? offset : offset / 5}px)`
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => finish(event, true),
    onPointerCancel: (event: PointerEvent<HTMLElement>) => finish(event, false),
  }
}
