/** El texto sin mayúsculas ni acentos, para comparar "Verdulería" con "verduleria". */
export function plain(text: string): string {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}

/** Una cantidad con su nombre: `1 movimiento`, `1.200 movimientos`. */
export function count(amount: number, one: string, many: string): string {
  return `${amount.toLocaleString('es-AR')} ${amount === 1 ? one : many}`
}

const list = new Intl.ListFormat('es-AR', { type: 'conjunction' })

/** Varios nombres seguidos: `Ana, Bruno y Carla`. */
export const listed = (names: string[]) => list.format(names)
