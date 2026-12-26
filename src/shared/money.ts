const CENTS_PER_PESO = 100

export type Currency = 'ARS' | 'USD'

const formatters = (currency: Currency) => {
  const options = { style: 'currency', currency } as const
  return {
    whole: new Intl.NumberFormat('es-AR', { ...options, maximumFractionDigits: 0 }),
    withCents: new Intl.NumberFormat('es-AR', { ...options, minimumFractionDigits: 2 }),
  }
}
const byCurrency = { ARS: formatters('ARS'), USD: formatters('USD') }

/**
 * Convierte un monto en centavos al formato argentino: `$ 12.500`, `$ 12.500,50` o `US$ 100`.
 * Los montos se guardan como centavos enteros para evitar errores de redondeo.
 */
export function formatMoney(cents: number, currency: Currency = 'ARS'): string {
  if (!Number.isSafeInteger(cents)) {
    // Sin incluir el valor: los errores no deben exponer montos.
    throw new RangeError('El monto debe ser una cantidad entera de centavos')
  }

  const { whole, withCents } = byCurrency[currency]
  const formatter = cents % CENTS_PER_PESO === 0 ? whole : withCents

  // Sumar 0 convierte -0 en 0, que si no se mostraría como "-$ 0".
  return formatter.format(cents / CENTS_PER_PESO + 0)
}

/** El monto como se escribe en un campo de texto, sin el signo: `12.500,50`. */
export function moneyToText(cents: number): string {
  return formatMoney(cents).replace(/^\$\s/, '')
}

/**
 * Lee un monto escrito a mano y lo devuelve en centavos, o `null` si no se entiende.
 * La coma separa los centavos. El punto separa los miles, salvo que lo sigan uno o dos números:
 * algunos teclados de iPhone solo ofrecen punto. Varios montos unidos con `+` se suman.
 */
export function parseMoney(text: string): number | null {
  // Un + al final es una suma a medio escribir: vale lo que ya está.
  const amounts = text
    .replace(/[$\s]/g, '')
    .replace(/(?<=.)\+$/, '')
    .split('+')
    .map(parseOne)
  const total = amounts.reduce<number>((sum, cents) => sum + (cents ?? Number.NaN), 0)
  return Number.isSafeInteger(total) ? total : null
}

/** Si es una suma, y no un solo monto. */
export const isSum = (text: string) => text.includes('+')

function parseOne(clean: string): number | null {
  const match =
    /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{1,2})?)?$/.exec(clean) ??
    /^(\d{1,3}(?:\.\d{3})+|\d+)\.(\d{1,2})?$/.exec(clean)
  if (!match?.[1]) return null

  const pesos = Number(match[1].replaceAll('.', ''))
  const cents = pesos * CENTS_PER_PESO + Number((match[2] ?? '').padEnd(2, '0'))
  return Number.isSafeInteger(cents) ? cents : null
}

const GROUPED = /^\d{1,3}(\.\d{3})*(,\d{0,2})?$/

/**
 * Pone los puntos de miles a un monto a medio escribir, para que un cero de más salte a la vista.
 * Un punto recién escrito se respeta, porque no se sabe si separa miles o centavos hasta ver cuántos
 * números lo siguen. Lo que no parece un monto queda como está. En una suma, separa cada monto.
 */
export function groupThousands(text: string, previous: string): string {
  const before = previous.split('+')
  const amounts = text.split('+')
  // Si se agregó o se quitó un +, no se sabe cuál era cada uno.
  const isSame = before.length === amounts.length
  return amounts.map((one, index) => groupOne(one, (isSame && before[index]) || '')).join('+')
}

function groupOne(text: string, previous: string): string {
  if (!/^[\d.]*\d[\d.]*(,\d{0,2})?$/.test(text)) return text
  // Al borrar de un monto ya separado, los puntos eran de esta función y se vuelven a calcular.
  const isDeleting = text.length < previous.length && GROUPED.test(previous)
  if (!isDeleting && /\.\d{0,2}$/.test(text)) return text

  const [pesos = '', ...cents] = text.split(',')
  const digits = pesos.replaceAll('.', '').replace(/^0+(?=\d)/, '')
  return [digits.replace(/\B(?=(\d{3})+$)/g, '.'), ...cents].join(',')
}
