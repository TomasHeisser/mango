import { describe, expect, it } from 'vitest'
import { formatMoney, groupThousands, moneyToText, parseMoney } from './money.ts'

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

  it('distingue los dólares de los pesos', () => {
    expect(plain(formatMoney(12_000, 'USD'))).toBe('US$ 120')
    expect(plain(formatMoney(12_050, 'USD'))).toBe('US$ 120,50')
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
    ['1.250.5', 125_050],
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

describe('una suma', () => {
  it.each([
    ['4.500+1.200', 570_000],
    ['4500 + 1200,50 + 300', 600_050],
    // A medio escribir vale lo que ya está.
    ['4.500+', 450_000],
    ['+', null],
    ['+500', null],
    ['4.500++200', null],
    ['4.500+doce', null],
  ])('"%s" da %s', (text, cents) => {
    expect(parseMoney(text)).toBe(cents)
  })

  it('separa los miles de cada monto, también al borrar', () => {
    expect(groupThousands('4.500+1200', '4.500+120')).toBe('4.500+1.200')
    expect(groupThousands('4.500+1.20', '4.500+1.200')).toBe('4.500+120')
    expect(groupThousands('4.5001', '4.500+1')).toBe('45.001')
  })
})

describe('groupThousands', () => {
  /** Lo que se va viendo al escribir de a una letra. */
  const typing = (text: string) =>
    [...text].reduce((value, letter) => groupThousands(value + letter, value), '')

  it.each([
    ['310000', '310.000'],
    ['1250,5', '1.250,5'],
    ['0,5', '0,5'],
    ['05', '5'],
    // Quien escribe los puntos a mano ve lo mismo.
    ['12.500', '12.500'],
    ['1.250.000', '1.250.000'],
    // Teclado sin coma: el punto puede separar los centavos.
    ['12.50', '12.50'],
    ['1250.5', '1.250.5'],
    ['doce', 'doce'],
  ])('al escribir "%s" se ve "%s"', (text, expected) => {
    expect(typing(text)).toBe(expected)
  })

  it('vuelve a separar al borrar, sin tocar los centavos escritos con punto', () => {
    expect(groupThousands('12.50', '12.500')).toBe('1.250')
    expect(groupThousands('1.25', '1.250')).toBe('125')
    expect(groupThousands('12.5', '12.50')).toBe('12.5')
    expect(groupThousands('', '1')).toBe('')
  })
})
