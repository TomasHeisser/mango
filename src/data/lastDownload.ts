import { type Day, formatShortDay, today } from '../shared/dates.ts'

const KEY = 'mango-copia'
const DAY_MS = 86_400_000
const FRESH_DAYS = 30

/** Recuerda en este dispositivo cuándo descargó su copia cada cuenta. */
export const rememberDownload = (userId: string, day = today()) =>
  localStorage.setItem(KEY, JSON.stringify({ userId, day }))

export const forgetDownload = () => localStorage.removeItem(KEY)

function readLastDownload(userId: string): Day | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return saved?.userId === userId && typeof saved.day === 'string' ? saved.day : null
  } catch {
    return null
  }
}

/**
 * Si conviene descargar una copia. No dice que nunca se hizo: pudo ser en otro dispositivo, y acá solo
 * se sabe lo de este.
 */
export function remindDownload(userId: string, now = today()): string {
  const last = readLastDownload(userId)
  if (!last) return 'Conviene descargar una copia por mes y guardarla fuera de Mango.'
  if (Date.parse(now) - Date.parse(last) <= FRESH_DAYS * DAY_MS) {
    return `Última copia desde este dispositivo: ${formatShortDay(last)}.`
  }
  return `La última copia desde este dispositivo es del ${formatShortDay(last)}. Conviene descargar una nueva.`
}
