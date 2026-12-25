import { lastInflation, type Market, priceFactor, rateOn } from '../market/market.ts'
import { type Day, formatMonth, formatShortDay, monthOf } from '../shared/dates.ts'
import type { Currency } from '../shared/money.ts'

/** En qué se comparan los montos: como fueron, a precios de hoy o en dólares blue de ese día. */
export type Unit = 'pesos' | 'real' | 'dollars'
export const unitOptions: [Unit, string][] = [
  ['pesos', 'Pesos'],
  ['real', 'Con inflación'],
  ['dollars', 'Dólares'],
]

/** Pasa un monto en pesos de un día a la unidad elegida. Sin datos de esa fecha no se puede. */
export type Convert = (cents: number, day: Day) => number | undefined

export const currencyOf = (unit: Unit): Currency => (unit === 'dollars' ? 'USD' : 'ARS')

// Son estimaciones: mostrar centavos daría una precisión que no tienen.
const toWhole = (cents: number) => Math.round(cents / 100) * 100

export function converter(unit: Unit, market: Market | undefined): Convert {
  if (unit === 'pesos') return (cents) => cents
  if (!market) return () => undefined
  if (unit === 'real') {
    return (cents, day) => {
      const factor = priceFactor(market, monthOf(day))
      return factor && toWhole(cents * factor)
    }
  }
  return (cents, day) => {
    const rate = rateOn(market, day)
    return rate && toWhole((cents / rate.sell) * 100)
  }
}

/** De dónde sale la comparación y hasta cuándo llegan los datos. */
export function explain(unit: Unit, market: Market | undefined): string | undefined {
  if (unit === 'pesos') return undefined
  const [month, rate] = [market && lastInflation(market), market?.rates.at(-1)]
  if (!month || !rate) {
    return 'Todavía no pudimos traer estos datos. Conectate a internet y volvé a entrar.'
  }
  return unit === 'real'
    ? `A precios de ${formatMonth(month).toLowerCase()}, el último mes con inflación publicada.`
    : `Al dólar blue de cada fecha. La última cotización es del ${formatShortDay(rate.day)}.`
}
