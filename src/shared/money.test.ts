import { describe, expect, it } from 'vitest'
import { formatMoney, moneyToText, parseMoney } from './money.ts'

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

describe('parseMoney', () => {
  it.each([
    ['12500', 1_250_000],
    ['12.500', 1_250_000],
    ['1.234.567', 123_456_700],
    ['12.500,5', 1_250_050],
    ['12500,05', 1_250_005],
    ['$ 12.500', 1_250_000],
    ['0,01', 1],
    // Teclado sin coma.
    ['12.5', 1_250],
    ['12.50', 1_250],
    // A medio escribir.
    ['12,', 1_200],
  ])('entiende "%s"', (text, cents) => {
    expect(parseMoney(text)).toBe(cents)
  })

  it.each(['', ',', 'doce', '-500', '1.23.456', '12,345', '1,234.56', '99999999999999999'])(
    'no adivina "%s"',
    (text) => {
      expect(parseMoney(text)).toBeNull()
    },
  )

  it('escribe el monto sin el signo', () => {
    expect(moneyToText(1_250_050)).toBe('12.500,50')
  })

  it('lee lo mismo que muestra formatMoney', () => {
    for (const cents of [1, 99, 100, 1_250_050, 123_456_700]) {
      expect(parseMoney(formatMoney(cents))).toBe(cents)
      expect(parseMoney(moneyToText(cents))).toBe(cents)
    }
  })
})
