/** Lo mínimo que ocupa un teclado en pantalla. Menos que eso es la barra del navegador. */
const MIN_KEYBOARD_PX = 150

/**
 * Marca la página mientras el teclado del teléfono está abierto. En iPhone el teclado no achica la
 * página: la corre, y lo que está fijo abajo aparece flotando en el medio. Con esta marca los estilos
 * lo ocultan, como en cualquier app.
 */
export function trackKeyboard() {
  const viewport = window.visualViewport
  if (!viewport) return

  const update = () => {
    // Al acercar la pantalla con dos dedos también se ve menos, pero no hay teclado.
    const seen = viewport.height * viewport.scale
    const isOpen = document.documentElement.clientHeight - seen > MIN_KEYBOARD_PX
    document.documentElement.toggleAttribute('data-keyboard', isOpen)
  }
  update()
  viewport.addEventListener('resize', update)
  return () => {
    viewport.removeEventListener('resize', update)
    document.documentElement.removeAttribute('data-keyboard')
  }
}
