import { type Day, monthOf } from '../src/shared/dates.ts'

/** Una copia que hizo el script, y el día en que la hizo. */
export type Copy = { id: string; day: Day }

const DAYS = 30

/**
 * Qué copias diarias vencieron: las de antes de los últimos 30 días con copia. Se cuentan copias y no
 * días del calendario: si el script deja de correr, las que hay no se vencen solas.
 *
 * La última de cada mes no se borra nunca: es la copia mensual.
 */
export function sortCopies(copies: Copy[]): { daily: Copy[]; expired: Copy[] } {
  const days = [...new Set(copies.map(({ day }) => day))].sort()
  const recent = new Set(days.slice(-DAYS))
  const isMonthly = ({ id, day }: Copy) =>
    copies
      .filter((one) => monthOf(one.day) === monthOf(day))
      .sort(byDay)
      .at(-1)?.id === id
  const old = copies.filter(({ day }) => !recent.has(day))
  return {
    daily: copies.filter(({ day }) => recent.has(day)),
    expired: old.filter((copy) => !isMonthly(copy)),
  }
}

const byDay = (a: Copy, b: Copy) => a.day.localeCompare(b.day)
