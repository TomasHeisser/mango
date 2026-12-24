/** El texto sin mayúsculas ni acentos, para comparar "Verdulería" con "verduleria". */
export function plain(text: string): string {
  return text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '')
}
