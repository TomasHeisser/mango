import type { Day } from './dates.ts'

const EPOCH = Date.UTC(1899, 11, 30)
const DAY_MS = 86_400_000

/** Las planillas guardan los días como la cantidad que pasó desde el 30 de diciembre de 1899. */
export function toSerial(day: Day): number {
  return (Date.parse(`${day}T00:00:00Z`) - EPOCH) / DAY_MS
}

export function fromSerial(serial: number): Day {
  return new Date(EPOCH + Math.floor(serial) * DAY_MS).toISOString().slice(0, 10)
}
