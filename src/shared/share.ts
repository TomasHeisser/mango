import { showNotice } from './notices.ts'

/**
 * Para mandar un texto por WhatsApp u otra app. Donde no se puede compartir, lo copia.
 *
 * @param copied qué se avisa si se copió, como `Lista copiada`.
 */
export async function shareText(text: string, copied: string) {
  try {
    if (navigator.share) return await navigator.share({ text })
    await navigator.clipboard.writeText(text)
    showNotice({ text: `${copied}. Pegalo donde quieras mandarlo.` })
  } catch (error) {
    // Cerrar el menú de compartir sin elegir nada no es un problema.
    if (error instanceof Error && error.name === 'AbortError') return
    showNotice({ text: 'No se pudo compartir.', isError: true })
  }
}
