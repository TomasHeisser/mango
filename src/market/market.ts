import { addMonths, type Day, isDay, type Month, monthOf } from '../shared/dates.ts'

/** Cuánto valía un dólar blue un día, en centavos de peso. */
export type Rate = { day: Day; sell: number; buy: number }

/** Lo que Mango usa de una fuente externa. Son datos públicos: no hay nada de la persona. */
export type Market = {
  /** Cuándo se descargó. */
  savedAt: number
  /** Del más viejo al más nuevo. Los días sin cotización no están. */
  rates: Rate[]
  /** El aumento de precios de cada mes, en porcentaje, sin meses salteados. */
  inflation: [Month, number][]
}

/** Lo anterior no hace falta: ocuparía lugar en el dispositivo. */
const FIRST_DAY = '2020-01-01'

const isPositive = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value > 0
const rows = (data: unknown) => (Array.isArray(data) ? (data as Record<string, unknown>[]) : [])
const toCents = (pesos: number) => Math.round(pesos * 100)

/** Viene de afuera: lo que no tiene la forma esperada se descarta. */
export function readRates(data: unknown): Rate[] {
  return rows(data)
    .flatMap(({ fecha, venta, compra }): Rate[] =>
      typeof fecha === 'string' && isDay(fecha) && isPositive(venta) && isPositive(compra)
        ? [{ day: fecha, sell: toCents(venta), buy: toCents(compra) }]
        : [],
    )
    .filter(({ day }) => day >= FIRST_DAY)
    .sort((a, b) => a.day.localeCompare(b.day))
}

export function readInflation(data: unknown): [Month, number][] {
  const sorted = rows(data)
    .flatMap(({ fecha, valor }): [Month, number][] =>
      typeof fecha === 'string' && isDay(fecha) && typeof valor === 'number' && valor > -100
        ? [[monthOf(fecha), valor]]
        : [],
    )
    .filter(([month]) => month >= monthOf(FIRST_DAY))
    .sort(([a], [b]) => a.localeCompare(b))
  // Con un mes salteado, todo lo anterior daría mal: se usa solo lo que sigue sin cortes.
  let from = sorted.length - 1
  while (from > 0 && sorted[from - 1]?.[0] === addMonths(sorted[from]?.[0] ?? '', -1)) from -= 1
  return sorted.slice(Math.max(from, 0))
}

/** La cotización de un día, o la última anterior si ese día no hubo. */
export function rateOn({ rates }: Market, day: Day): Rate | undefined {
  return rates.findLast((rate) => rate.day <= day)
}

/** El último mes con inflación publicada. */
export const lastInflation = ({ inflation }: Market) => inflation.at(-1)?.[0]

/**
 * Por cuánto se multiplican los pesos de un mes para compararlos con los del último mes publicado.
 * Los posteriores quedan como están, porque todavía no se sabe. Antes del primer dato no hay cómo.
 */
export function priceFactor({ inflation }: Market, month: Month): number | undefined {
  const first = inflation[0]?.[0]
  if (!first || month < addMonths(first, -1)) return undefined
  return inflation
    .filter(([one]) => one > month)
    .reduce((factor, [, percentage]) => factor * (1 + percentage / 100), 1)
}
