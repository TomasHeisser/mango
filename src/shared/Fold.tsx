import { type ReactNode, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { canMove, fold } from './fold.ts'

/** Algo que aparece y se va en su lugar. Mientras se cierra ya no se puede tocar. */
export function Fold({ isOpen, children }: { isOpen: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const was = useRef(isOpen)
  const [isShown, setIsShown] = useState(isOpen)
  if (isOpen && !isShown) setIsShown(true)

  useLayoutEffect(() => {
    if (was.current === isOpen) return
    was.current = isOpen
    if (!ref.current) return
    // Antes de que se vea el próximo cuadro: si no, volvería a aparecer por un instante.
    const remove = () => flushSync(() => setIsShown(false))
    if (canMove()) fold(ref.current, isOpen, isOpen ? undefined : remove)
    else if (!isOpen) setIsShown(false)
  }, [isOpen])

  if (!isOpen && !isShown) return null
  return (
    <div ref={ref} inert={!isOpen}>
      {children}
    </div>
  )
}
