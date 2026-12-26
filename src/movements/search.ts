import { addMonths, type Day, dayIn, type Month, monthOf, today } from '../shared/dates.ts'
import { parseMoney } from '../shared/money.ts'
import { plain } from '../shared/text.ts'
import { type SavedTag, tagNames } from '../tags/tags.ts'
import type { Kind, Method, Movement, Status } from './movement.ts'

export const periods = [
  ['all', 'Todo'],
  ['month', 'Este mes'],
  ['last-month', 'Mes pasado'],
  ['year', 'Este año'],
  ['last-year', 'Año pasado'],
  ['custom', 'Elegir fechas'],
] as const
export type Period = (typeof periods)[number][0]

export type Filters = {
  text: string
  /** Vacío es lo mismo que elegir los dos. */
  kinds: Kind[]
  methods: Method[]
  period: Period
  /** Solo con `custom`. Si falta uno, ese lado queda abierto. */
  from: Day | ''
  to: Day | ''
  categoryId: string
  tagId: string
  status: Exclude<Status, 'skipped'> | ''
  /** Como se escribieron: uno que no se entiende no filtra. */
  min: string
  max: string
}

export const noFilters: Filters = {
  text: '',
  kinds: [],
  methods: [],
  period: 'all',
  from: '',
  to: '',
  categoryId: '',
  tagId: '',
  status: '',
  min: '',
  max: '',
}

/** Todo lo de un mes: con esto empieza una búsqueda. */
export function inMonth(month: Month): Filters {
  if (month === monthOf(today())) return { ...noFilters, period: 'month' }
  return { ...noFilters, period: 'custom', from: dayIn(month, 1), to: dayIn(month, 31) }
}

/** Los gastos de una categoría que suman lo que muestra el resumen de ese mes. */
export const filtersFor = (month: Month, categoryId: string): Filters => ({
  ...inMonth(month),
  categoryId,
  status: 'confirmed',
})

/** Lo mismo con todos los gastos o todos los ingresos. */
export const filtersForKind = (month: Month, kind: Kind): Filters => ({
  ...inMonth(month),
  kinds: [kind],
  status: 'confirmed',
})

/** La misma búsqueda en todos los meses. */
export const inAllMonths = (filters: Filters): Filters => ({
  ...filters,
  period: 'all',
  from: '',
  to: '',
})

/**
 * Si hay algo que acote la búsqueda. El tipo, el medio y los confirmados dejan casi todo: solos no
 * responden ninguna pregunta.
 */
export function isNarrowed(filters: Filters): boolean {
  const { text, period, from, to, categoryId, tagId, status, min, max } = filters
  return Boolean(
    plain(text).trim().length > 1 ||
      (period === 'custom' ? from || to : period !== 'all') ||
      categoryId ||
      tagId ||
      status === 'pending' ||
      parseMoney(min) ||
      parseMoney(max),
  )
}

function rangeOf({ period, from, to }: Filters, thisMonth: Month): [from: Day, to: Day] {
  const wholeMonth = (month: Month): [Day, Day] => [`${month}-01`, `${month}-31`]
  const year = Number(thisMonth.slice(0, 4))
  switch (period) {
    case 'month':
      return wholeMonth(thisMonth)
    case 'last-month':
      return wholeMonth(addMonths(thisMonth, -1))
    case 'year':
      return [`${year}-01-01`, `${year}-12-31`]
    case 'last-year':
      return [`${year - 1}-01-01`, `${year - 1}-12-31`]
    case 'custom':
      return [from, to || '9999']
    default:
      return ['', '9999']
  }
}

/** Los movimientos que cumplen todos los filtros, en el mismo orden. Los fijos omitidos no cuentan. */
export function search<Item extends Movement>(
  movements: Item[],
  filters: Filters,
  categoryNames: Map<string, string>,
  tags: SavedTag[],
  today: Day,
): Item[] {
  const words = plain(filters.text).split(/\s+/)
  const [from, to] = rangeOf(filters, monthOf(today))
  const min = parseMoney(filters.min) ?? 0
  const max = parseMoney(filters.max) ?? Number.POSITIVE_INFINITY
  const { kinds, methods, categoryId, tagId, status } = filters

  return movements.filter((movement) => {
    const { date, cents } = movement
    if (movement.status === 'skipped' || (status && movement.status !== status)) return false
    if (kinds.length > 0 && !kinds.includes(movement.kind)) return false
    if (methods.length > 0 && !methods.includes(movement.method)) return false
    if (categoryId && movement.categoryId !== categoryId) return false
    if (tagId && !movement.tagIds?.includes(tagId)) return false
    if (date < from || date > to || cents < min || cents > max) return false
    const names = [categoryNames.get(movement.categoryId), ...tagNames(tags, movement.tagIds)]
    const text = plain([movement.note, ...names].join(' '))
    return words.every((word) => text.includes(word))
  })
}

/** Lo que suma cada tipo, con los pendientes aparte porque todavía no se pagaron ni se cobraron. */
export function totalsOf(movements: Movement[]) {
  const sum = (kind: Kind, status: Status) =>
    movements
      .filter((movement) => movement.kind === kind && movement.status === status)
      .reduce((total, { cents }) => total + cents, 0)
  return {
    expenses: sum('expense', 'confirmed'),
    income: sum('income', 'confirmed'),
    toPay: sum('expense', 'pending'),
    toCollect: sum('income', 'pending'),
  }
}
