import type { Movement } from '../movements/movement.ts'
import { addMonths, type Month, monthOf, monthsBetween } from '../shared/dates.ts'
import type { Convert } from './units.ts'

/** Un año, `2026`. */
export type Year = string

/** Lo que entró y salió en un mes. */
type Flow = { income: number; expenses: number; spending: Map<string, number> }

export type Flows = {
  months: Map<Month, Flow>
  /** El primero y el último con datos, sin pasar del mes en curso. */
  first: Month
  last: Month
  /** Lo que venía de un mes anterior y la planilla sumaba como ingreso, por mes. */
  carried: Map<Month, number>
}

/** La planilla anotaba así la plata con la que empezaba el mes: ya se había contado al cobrarla. */
const isCarried = ({ kind, origin }: Movement) =>
  kind === 'income' && origin?.includes('categoría Ahorro') === true

const newFlow = (): Flow => ({ income: 0, expenses: 0, spending: new Map() })
const add = <Key>(map: Map<Key, number>, key: Key, cents: number) =>
  map.set(key, (map.get(key) ?? 0) + cents)

/** Lo confirmado de cada mes, hasta el actual. Sin nada todavía, no hay qué mostrar. */
export function flowsOf(movements: Movement[], convert: Convert, now: Month): Flows | undefined {
  const months = new Map<Month, Flow>()
  const carried = new Map<Month, number>()
  let [first, last]: [Month, Month] = [now, '']
  for (const movement of movements) {
    const { status, kind, date, categoryId } = movement
    const month = monthOf(date)
    if (status !== 'confirmed' || month > now) continue
    if (month < first) first = month
    if (month > last) last = month
    const cents = convert(movement.cents, date)
    if (cents === undefined) continue
    if (isCarried(movement)) {
      add(carried, month, cents)
      continue
    }
    const flow = months.get(month) ?? newFlow()
    if (kind === 'income') flow.income += cents
    else {
      flow.expenses += cents
      add(flow.spending, categoryId, cents)
    }
    months.set(month, flow)
  }
  return last ? { months, first, last, carried } : undefined
}

export type Totals = { income: number; expenses: number; net: number }

export type YearSummary = Totals & {
  /** Los meses con datos: el primer año y el que está en curso pueden tener menos de doce. */
  months: Month[]
  carried: number
  /** Cómo cerró cada mes. */
  nets: { month: Month; net: number }[]
  /** Los dos extremos, si hay por lo menos dos meses terminados. */
  best: Month | undefined
  worst: Month | undefined
  /** De la que más se gastó a la que menos. */
  categories: { categoryId: string; cents: number }[]
  /** Contra el año anterior, solo en los meses que están en los dos. */
  comparison: Comparison | undefined
}

export type Comparison = {
  months: Month[]
  current: Totals
  previous: Totals
  /** Cuánto cambió cada categoría, de la que más subió a la que más bajó. */
  changes: { categoryId: string; cents: number; previous: number }[]
}

function monthsOf(year: Year, { first, last }: Flows): Month[] {
  const from = first > `${year}-01` ? first : `${year}-01`
  const to = last < `${year}-12` ? last : `${year}-12`
  const count = Math.max(monthsBetween(from, to) + 1, 0)
  return Array.from({ length: count }, (_, index) => addMonths(from, index))
}

/** La suma de varios meses. */
function sumOf(months: Month[], flows: Flows) {
  const sum = newFlow()
  for (const month of months) {
    const flow = flows.months.get(month)
    if (!flow) continue
    sum.income += flow.income
    sum.expenses += flow.expenses
    for (const [categoryId, cents] of flow.spending) add(sum.spending, categoryId, cents)
  }
  return sum
}

const totals = ({ income, expenses }: Flow): Totals => ({
  income,
  expenses,
  net: income - expenses,
})

export function summarize(year: Year, flows: Flows, now: Month): YearSummary {
  const months = monthsOf(year, flows)
  const all = sumOf(months, flows)
  const nets = months.map((month) => ({ month, net: totals(sumOf([month], flows)).net }))
  // El mes en curso no terminó: su neto todavía no dice nada.
  const finished = nets.filter(({ month }) => month < now).sort((a, b) => b.net - a.net)
  const hasExtremes = finished.length > 1

  return {
    ...totals(all),
    months,
    carried: months.reduce((sum, month) => sum + (flows.carried.get(month) ?? 0), 0),
    nets,
    best: hasExtremes ? finished[0]?.month : undefined,
    worst: hasExtremes ? finished.at(-1)?.month : undefined,
    categories: [...all.spending]
      .map(([categoryId, cents]) => ({ categoryId, cents }))
      .sort((a, b) => b.cents - a.cents),
    comparison: compare(months, flows),
  }
}

function compare(months: Month[], flows: Flows): Comparison | undefined {
  const shared = months.filter((month) => addMonths(month, -12) >= flows.first)
  if (shared.length === 0) return undefined
  const current = sumOf(shared, flows)
  const previous = sumOf(
    shared.map((month) => addMonths(month, -12)),
    flows,
  )
  const ids = new Set([...current.spending.keys(), ...previous.spending.keys()])
  return {
    months: shared,
    current: totals(current),
    previous: totals(previous),
    changes: [...ids]
      .map((categoryId) => ({
        categoryId,
        cents: current.spending.get(categoryId) ?? 0,
        previous: previous.spending.get(categoryId) ?? 0,
      }))
      .sort((a, b) => b.cents - b.previous - (a.cents - a.previous)),
  }
}
