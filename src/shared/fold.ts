const FOLD_MS = 240
// Frena de a poco, como las listas del iPhone.
export const EASING = 'cubic-bezier(0.32, 0.72, 0, 1)'

/** Sin esto el cambio es inmediato: con movimiento reducido, o en un navegador que no sabe animar. */
export const canMove = () =>
  typeof Element.prototype.animate === 'function' &&
  typeof matchMedia === 'function' &&
  !matchMedia('(prefers-reduced-motion: reduce)').matches

const running = new WeakMap<HTMLElement, Animation>()

/**
 * Abre o cierra algo en su lugar: lo de abajo se corre en vez de saltar. Si se lo toca a mitad de
 * camino, sigue desde donde estaba.
 *
 * @param onDone al terminar. Ahí se saca lo que se cerró.
 */
export function fold(element: HTMLElement, isOpening: boolean, onDone?: () => void) {
  const before = running.get(element)
  const from = before || !isOpening ? element.offsetHeight : 0
  before?.cancel()
  const to = isOpening ? element.offsetHeight : 0
  const opacity = isOpening ? [0, 1] : [1, 0]
  const animation = element.animate(
    [
      { height: `${from}px`, opacity: before ? 1 : opacity[0], overflow: 'clip' },
      { height: `${to}px`, opacity: opacity[1], overflow: 'clip' },
    ],
    { duration: FOLD_MS, easing: EASING, fill: 'forwards' },
  )
  running.set(element, animation)
  animation.onfinish = () => {
    onDone?.()
    running.delete(element)
    animation.cancel()
  }
}
