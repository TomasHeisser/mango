import { describe, expect, it } from 'vitest'
import { addMonths, formatDay, formatMonth, isDay, monthOf, today } from './dates.ts'

describe('today', () => {
  it('usa el día del dispositivo, también cerca de la medianoche', () => {
    expect(today(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31')
    expect(today(new Date(2027, 0, 1, 0, 1))).toBe('2027-01-01')
  })
})

describe('isDay', () => {
  it.each(['2026-12-24', '2028-02-29'])('acepta %s', (day) => expect(isDay(day)).toBe(true))

  it.each(['', '2026-02-30', '2027-02-29', '2026-13-01', '24/12/2026', '1999-12-31', '2026-1-1'])(
    'rechaza "%s"',
    (day) => expect(isDay(day)).toBe(false),
  )
})

describe('meses', () => {
  it('avanza y retrocede, también al cambiar de año', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(addMonths('2026-12', -12)).toBe('2025-12')
  })

  it('se escriben en español', () => {
    expect(monthOf('2026-12-24')).toBe('2026-12')
    expect(formatMonth('2026-12')).toBe('Diciembre de 2026')
    expect(formatDay('2026-12-24')).toBe('Jueves, 24 de diciembre')
  })
})
