import { plain } from '../shared/text.ts'

const KEY = 'mango-busquedas'
const MAX = 3
const MIN_LENGTH = 2

/** Las últimas búsquedas. Quedan solo en este dispositivo, y se borran al salir de la cuenta. */
export function readSearches(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((one) => typeof one === 'string') : []
  } catch {
    return []
  }
}

export function rememberSearch(text: string) {
  const found = text.trim()
  if (found.length < MIN_LENGTH) return
  const others = readSearches().filter((one) => plain(one) !== plain(found))
  localStorage.setItem(KEY, JSON.stringify([found, ...others].slice(0, MAX)))
}

export const forgetSearches = () => localStorage.removeItem(KEY)
