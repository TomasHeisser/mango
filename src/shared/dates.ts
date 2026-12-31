/** Un día del calendario, `2026-12-24`. No lleva hora: un gasto es del mismo día en cualquier huso. */
export type Day = string
/** Un mes, `2026-12`. */
export type Month = string

const pad = (value: number) => String(value).padStart(2, '0')

/** El día de hoy según el dispositivo. `toISOString` usaría la hora de Londres y de noche daría mañana. */
export function today(now = new Date()): Day {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export function isDay(value: string): boolean {
  if (!/^20\d{2}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  // Un día que no existe, como el 30 de febrero, se corre al mes siguiente.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

export function monthOf(day: Day): Month {
  return day.slice(0, 7)
}

export function addMonths(month: Month, count: number): Month {
  const date = new Date(`${month}-01T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + count)
  return date.toISOString().slice(0, 7)
}

/** Cuántos meses hay de uno a otro. Es negativo si el segundo es anterior. */
export function monthsBetween(from: Month, to: Month): number {
  const count = (month: Month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7))
  return count(to) - count(from)
}

/** Un día de un mes. Si el mes es más corto, da el último: el 31 de febrero es el 28 o el 29. */
export function dayIn(month: Month, day: number): Day {
  const last = new Date(`${addMonths(month, 1)}-01T00:00:00Z`)
  last.setUTCDate(0)
  return `${month}-${pad(Math.min(day, last.getUTCDate()))}`
}

const monthName = new Intl.DateTimeFormat('es-AR', {
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
})
const dayName = new Intl.DateTimeFormat('es-AR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  timeZone: 'UTC',
})

const shortDay = new Intl.DateTimeFormat('es-AR', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** `Diciembre de 2026` */
export function formatMonth(month: Month): string {
  return capitalize(monthName.format(new Date(`${month}-01T00:00:00Z`)))
}

/** `diciembre`, para cuando ya se sabe de qué año se habla. */
export function monthNameOf(month: Month): string {
  return monthName.format(new Date(`${month}-01T00:00:00Z`)).split(' ')[0] as string
}

/** `Jueves, 24 de diciembre` */
export function formatDay(day: Day): string {
  return capitalize(dayName.format(new Date(`${day}T00:00:00Z`)))
}

const weekday = new Intl.DateTimeFormat('es-AR', { weekday: 'short', timeZone: 'UTC' })

/** `hoy`, `ayer` o `mié`. */
export function weekdayOf(day: Day, now: Day = today()): string {
  if (day === now) return 'hoy'
  const date = new Date(`${day}T00:00:00Z`)
  if (new Date(`${now}T00:00:00Z`).getTime() - date.getTime() === 86_400_000) return 'ayer'
  return weekday.format(date).replace('.', '')
}

/** `Hoy`, `Ayer` o `Jueves 24`, para cuando ya se sabe de qué mes se habla. */
export function formatDayInMonth(day: Day, now: Day = today()): string {
  const near = weekdayOf(day, now)
  if (near === 'hoy' || near === 'ayer') return capitalize(near)
  return `${formatDay(day).split(',')[0]} ${Number(day.slice(8))}`
}

/** `Hoy` o `20/12`. El año aparece si no es el actual. */
export function formatNearDay(day: Day, now: Day = today()): string {
  if (day === now) return 'Hoy'
  const [year, month, date] = day.split('-')
  const short = `${Number(date)}/${Number(month)}`
  return year === now.slice(0, 4) ? short : `${short}/${year?.slice(2)}`
}

/** `24 dic 2026`, para cuando se mezclan días de distintos años. */
export function formatShortDay(day: Day): string {
  return shortDay.format(new Date(`${day}T00:00:00Z`)).replace(/ de /g, ' ')
}

/** Desde cuándo se mira qué es lo habitual: los últimos tres meses, contando el actual. */
export const startOfRecent = (): Day => `${addMonths(monthOf(today()), -2)}-01`
