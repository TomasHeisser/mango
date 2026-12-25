import { lastInflation, type Market, priceFactor } from '../market/market.ts'
import type { Movement } from '../movements/movement.ts'
import { addMonths, type Month, monthOf, monthsBetween } from '../shared/dates.ts'

/** Qué se toma como sueldo. */
export type SalarySettings = {
  categoryIds: string[]
  /** Desde qué mes se compara, o `null` para que lo elija Mango. */
  since: Month | null
  /** Los ingresos que no cuentan, como un aguinaldo. */
  excluded: string[]
}
export const defaultSettings: SalarySettings = {
  categoryIds: ['sueldo'],
  since: null,
  excluded: [],
}

/** El mismo límite está en firestore.rules. */
export const MAX_EXCLUDED = 200

export type SalaryPoint = {
  month: Month
  /** Los meses sin sueldo quedan vacíos: un cero diría que se cobró nada. */
  cents: number | undefined
  /** Lo que habría que cobrar para comprar lo mismo que en el mes de referencia. */
  reference: number
  /** Cuánto le ganó a los precios: 0,07 es un 7 %. */
  variation: number | undefined
  /** Todavía no se publicó la inflación de ese mes, así que la variación puede bajar. */
  isProvisional: boolean
}

type Income = Movement & { id: string }

/** Los ingresos de las categorías elegidas, incluidos los que no cuentan, del más nuevo al más viejo. */
export const incomesOf = <Kind extends Income>(
  movements: Kind[],
  { categoryIds }: SalarySettings,
) =>
  movements
    .filter(
      ({ kind, status, categoryId }) =>
        kind === 'income' && status === 'confirmed' && categoryIds.includes(categoryId),
    )
    .sort((a, b) => b.date.localeCompare(a.date))

/** Cuánto se cobró en cada mes, del más viejo al más nuevo. */
export function salariesOf(movements: Income[], settings: SalarySettings): [Month, number][] {
  const months = new Map<Month, number>()
  for (const { id, date, cents } of incomesOf(movements, settings)) {
    if (settings.excluded.includes(id)) continue
    months.set(monthOf(date), (months.get(monthOf(date)) ?? 0) + cents)
  }
  return [...months].filter(([, cents]) => cents > 0).sort(([a], [b]) => a.localeCompare(b))
}

/** El mes elegido, si tiene sueldo. Si no, el de un año antes del último, o el primero que haya. */
export function sinceOf(salaries: [Month, number][], { since }: SalarySettings): Month | undefined {
  const months = salaries.map(([month]) => month)
  if (since && months.includes(since)) return since
  const last = months.at(-1)
  return last && months.find((month) => month >= addMonths(last, -12))
}

export function compareSalary(
  salaries: [Month, number][],
  since: Month,
  market: Market,
): SalaryPoint[] {
  const byMonth = new Map(salaries)
  const base = byMonth.get(since) ?? 0
  const last = salaries.at(-1)?.[0] ?? since
  const published = lastInflation(market) ?? since
  const baseFactor = priceFactor(market, since)
  if (!base || !baseFactor) return []

  return Array.from({ length: monthsBetween(since, last) + 1 }, (_, index) => {
    const month = addMonths(since, index)
    const exact = (base * baseFactor) / (priceFactor(market, month) ?? 1)
    const cents = byMonth.get(month)
    return {
      month,
      cents,
      reference: Math.round(exact / 100) * 100,
      variation: cents === undefined ? undefined : cents / exact - 1,
      isProvisional: month > published,
    }
  })
}
