import { describe, expect, it } from 'vitest'
import {
  addMonths,
  dayIn,
  formatDay,
  formatMonth,
  formatNearDay,
  isDay,
  monthOf,
  monthsBetween,
  today,
  weekdayOf,
} from './dates.ts'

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
  it('cuenta los que hay entre dos', () => {
    expect(monthsBetween('2026-11', '2027-02')).toBe(3)
    expect(monthsBetween('2027-02', '2026-11')).toBe(-3)
    expect(monthsBetween('2026-12', '2026-12')).toBe(0)
  })

  it('un día que el mes no tiene pasa a ser el último', () => {
    expect(dayIn('2027-02', 31)).toBe('2027-02-28')
    expect(dayIn('2028-02', 30)).toBe('2028-02-29')
    expect(dayIn('2026-12', 31)).toBe('2026-12-31')
    expect(dayIn('2026-12', 5)).toBe('2026-12-05')
  })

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

  it('dice hoy, ayer o el día de la semana', () => {
    expect(weekdayOf('2027-01-01', '2027-01-01')).toBe('hoy')
    expect(weekdayOf('2026-12-31', '2027-01-01')).toBe('ayer')
    expect(weekdayOf('2026-12-30', '2027-01-01')).toBe('mié')
    // Uno que todavía no llegó, como un pendiente.
    expect(weekdayOf('2027-01-02', '2027-01-01')).toBe('sáb')
  })

  it('un día cercano se escribe corto, y con el año solo si es otro', () => {
    expect(formatNearDay('2026-12-26', '2026-12-26')).toBe('Hoy')
    expect(formatNearDay('2026-12-05', '2026-12-26')).toBe('5/12')
    expect(formatNearDay('2025-12-26', '2026-12-26')).toBe('26/12/25')
  })
})
