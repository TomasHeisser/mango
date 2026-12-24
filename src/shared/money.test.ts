import { describe, expect, it } from 'vitest'
import { formatMoney } from './money.ts'

// Intl separa el signo $ con un espacio que no se corta entre líneas.
const plain = (text: string) => text.replace(/\u00a0/g, ' ')

describe('formatMoney', () => {
  it.each([
    [1_250_000, '$ 12.500'],
    [123_456_700, '$ 1.234.567'],
    [99_900, '$ 999'],
    [0, '$ 0'],
  ])('muestra %i centavos sin decimales cuando el monto es redondo', (cents, expected) => {
    expect(plain(formatMoney(cents))).toBe(expected)
  })

  it.each([
    [1_250_050, '$ 12.500,50'],
    [1_250_005, '$ 12.500,05'],
    [1, '$ 0,01'],
  ])('muestra los dos decimales de %i centavos', (cents, expected) => {
    expect(plain(formatMoney(cents))).toBe(expected)
  })

  it('muestra el signo en los montos negativos', () => {
    expect(plain(formatMoney(-1_500_000))).toBe('-$ 15.000')
  })

  it('no muestra un cero negativo', () => {
    expect(plain(formatMoney(-0))).toBe('$ 0')
  })

  it.each([10.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1])(
    'rechaza %d porque no es una cantidad entera y segura de centavos',
    (cents) => {
      expect(() => formatMoney(cents)).toThrow(RangeError)
    },
  )
})
