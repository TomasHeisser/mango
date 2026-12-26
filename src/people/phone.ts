/** Un teléfono con el código del país y solo números, como lo pide WhatsApp: `5491155551234`. */
export type Phone = string

/** El mismo formato está en firestore.rules. */
export const isPhone = (value: string) => /^[0-9]{8,15}$/.test(value)

/** Los dígitos de un número argentino, con el código de área y sin el 0 ni el 15. */
const LOCAL = 10
const AREA_LENGTHS = [2, 3, 4]

/**
 * Lo que se escribe, listo para WhatsApp. Sin código de país se toma como argentino, y para esos
 * agrega el 9 que lleva un celular. `undefined` si no parece un teléfono.
 */
export function readPhone(text: string): Phone | undefined {
  const digits = text.replace(/\D/g, '')
  const isForeign = text.trim().startsWith('+') && !digits.startsWith('54')
  if (isForeign) return isPhone(digits) ? digits : undefined
  const local = withoutFifteen(
    digits
      .replace(/^54/, '')
      .replace(/^9(?=\d{10}$)/, '')
      .replace(/^0/, ''),
  )
  return local.length === LOCAL ? `549${local}` : undefined
}

/** `221 15 555 1234` es `221 555 1234`: el 15 se marca solo desde un teléfono fijo. */
function withoutFifteen(digits: string): string {
  if (digits.length !== LOCAL + 2) return digits
  const area = AREA_LENGTHS.find((length) => digits.startsWith('15', length))
  return area ? digits.slice(0, area) + digits.slice(area + 2) : digits
}

/** Para mostrarlo: `+54 9 1155551234`. */
export const formatPhone = (phone: Phone) => `+${phone.replace(/^549/, '54 9 ')}`
