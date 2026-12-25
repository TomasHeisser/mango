import { showNotice } from '../shared/notices.ts'
import { type Debt, toMessage } from './debts.ts'

/** Como texto, para mandarla por WhatsApp u otra app. Si no se puede compartir, se copia. */
export async function share(debts: Debt[]) {
  const text = toMessage(debts)
  try {
    if (navigator.share) return await navigator.share({ text })
    await navigator.clipboard.writeText(text)
    showNotice({ text: 'Lista copiada. Pegala donde quieras mandarla.' })
  } catch (error) {
    // Cerrar el menú de compartir sin elegir nada no es un problema.
    if (error instanceof Error && error.name === 'AbortError') return
    showNotice({ text: 'No se pudo compartir la lista.', isError: true })
  }
}
