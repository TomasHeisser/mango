import { useLayoutEffect, useRef } from 'react'
import styles from './Glide.module.css'

/** Lo elegido en una barra de enlaces o en un grupo de radios. */
const CHOSEN = ':scope > [aria-current], :scope > :has(:checked)'

/**
 * Lo que resalta la opción elegida, y se desliza hasta la siguiente: se ve de dónde a dónde se fue. Va
 * dentro del grupo, que tiene que ser `position: relative`. Ocupa todo su lugar y se recorta, así no
 * mueve nada y puede cambiar de rumbo a mitad de camino.
 */
export function Glide({ on, className = '' }: { on: string; className?: string | undefined }) {
  const ref = useRef<HTMLSpanElement>(null)

  // biome-ignore lint/correctness/useExhaustiveDependencies: `on` avisa que se eligió otra.
  useLayoutEffect(() => {
    const own = ref.current
    const group = own?.parentElement
    if (!own || !group) return
    const place = () => {
      const chosen = group.querySelector<HTMLElement>(CHOSEN)
      own.dataset.shown = String(Boolean(chosen))
      if (!chosen) return
      const { offsetTop: top, offsetLeft: left, offsetWidth: width, offsetHeight: height } = chosen
      const right = own.offsetWidth - left - width
      const bottom = own.offsetHeight - top - height
      own.style.clipPath = `inset(${top}px ${right}px ${bottom}px ${left}px round ${getComputedStyle(chosen).borderTopLeftRadius || 0})`
    }
    place()
    // Al girar el teléfono o cambiar el tamaño de la letra, las opciones miden otra cosa.
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(place)
    for (const element of [group, ...group.children]) observer.observe(element)
    return () => observer.disconnect()
  }, [on])

  return <span ref={ref} className={`${styles.glide} ${className}`} aria-hidden="true" />
}
