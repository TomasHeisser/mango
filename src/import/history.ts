import { type Category, selectable, starterCategories } from '../categories/category.ts'
import type { SavedClosing } from '../control/closing.ts'
import { type Kind, MAX_CENTS, MAX_NOTE, MAX_ORIGIN, type Movement } from '../movements/movement.ts'
import { type Day, dayIn, formatShortDay, type Month } from '../shared/dates.ts'
import { plain } from '../shared/text.ts'
import { type Cell, type Sheet, toDay } from '../xlsx/read.ts'

/*
 * Interpreta la planilla histórica: una hoja por mes, con el nombre del mes y las columnas FECHA,
 * CATEGORIA, DESCRIPCION, GASTO e INGRESO. Es puro: no guarda nada.
 */

const PREFIX = 'planilla-'
/** Si un movimiento guardado vino de la planilla. */
export const isImported = (id: string) => id.startsWith(PREFIX)

/** Un movimiento leído, todavía sin saber qué categoría de Mango le toca. */
export type Entry = {
  id: string
  /** Define el orden dentro del mes: el de la planilla. */
  createdAt: number
  movement: Omit<Movement, 'categoryId'>
  /** Como estaba escrita. Vacía si la fila no tenía. */
  category: string
  /** La fecha era de otro mes, o faltaba. */
  isDateFixed: boolean
}

/** Lo que suman las filas de un mes. Es lo mismo que decía la planilla, o no se puede importar. */
export type MonthTotals = { month: Month } & Record<Kind, number>

export type History = {
  months: MonthTotals[]
  entries: Entry[]
  /** El control de los meses que lo tenían, salvo el último: todavía está abierto. */
  closings: SavedClosing[]
  /** Filas a medio completar, sin ningún monto. */
  skipped: number
  /** Por qué no se puede importar. */
  errors: string[]
  equivalences: Equivalence[]
}

const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const COLUMNS = ['fecha', 'categoria', 'descripcion', 'gasto', 'ingreso']

/** El mes de una hoja: `DIC26`, `DIC/26` o `SET26`. */
export function monthOfSheet(name: string): Month | undefined {
  const [, letters = '', year = ''] = /^([a-z]{3,})\W?(?:20)?(\d{2})$/.exec(plain(name)) ?? []
  const index = MONTHS.indexOf(letters.startsWith('set') ? 'sep' : letters.slice(0, 3))
  return index < 0 ? undefined : `20${year}-${String(index + 1).padStart(2, '0')}`
}

export function readHistory(sheets: Sheet[]): History {
  const history: History = {
    months: [],
    entries: [],
    closings: [],
    skipped: 0,
    errors: [],
    equivalences: readEquivalences(sheets),
  }
  const monthly = sheets
    .map((sheet) => ({ ...sheet, month: monthOfSheet(sheet.name) }))
    .filter((sheet): sheet is Sheet & { month: Month } => sheet.month !== undefined)
    .sort((a, b) => a.month.localeCompare(b.month))
  const last = monthly.at(-1)?.month
  const usualKinds = findUsualKinds(monthly)
  if (!last) history.errors.push('No encontramos ninguna hoja con el nombre de un mes, como DIC26.')

  for (const { month, ...sheet } of monthly) {
    if (history.months.some((other) => other.month === month)) {
      history.errors.push(`Hay dos hojas del mismo mes: ${sheet.name}.`)
      continue
    }
    readMonth(sheet, month, month === last ? usualKinds : undefined, history)
  }
  return history
}

function findColumns([header = []]: Cell[][]): number[] {
  const [date = -1, category = -1, ...others] = COLUMNS.map((title) =>
    header.findIndex((cell) => plain(`${cell}`) === title),
  )
  // Un título pisado por error no impide leer las fechas: siempre van antes que la categoría.
  return [date < 0 ? category - 1 : date, category, ...others]
}

/** `usualKinds` se pasa solo en el mes abierto, donde una precarga queda pendiente. */
function readMonth(
  { name, rows }: Sheet,
  month: Month,
  usualKinds: Map<string, Kind> | undefined,
  history: History,
) {
  const columns = findColumns(rows)
  if (columns.some((column) => column < 0)) {
    history.errors.push(`${name}: faltan columnas. Tiene que tener ${COLUMNS.join(', ')}.`)
    return
  }

  const sums = { expense: 0, income: 0 }
  let lastDay = `${month}-01`
  rows.slice(1).forEach((cells, index) => {
    const row = index + 2
    const [date, category, note, expense, income] = columns.map((column) => cells[column])
    if ([date, category, note, expense, income].every((cell) => cell === undefined)) return

    const amounts = { expense: toCents(expense), income: toCents(income) }
    if (Object.values(amounts).some((cents) => Number.isNaN(cents))) {
      history.errors.push(`${name}, fila ${row}: el monto no se entiende.`)
      return
    }
    const kinds = (['expense', 'income'] as const).filter((kind) => amounts[kind] > 0)
    if (kinds.length === 0) history.skipped += 1

    const written = toDay(date)
    const day = written ? dayIn(month, Number(written.slice(8))) : lastDay
    lastDay = day
    const isDateFixed = day !== written
    const text = toText(category)
    for (const kind of kinds) {
      sums[kind] += amounts[kind]
      // Con gasto e ingreso a la vez es una precarga. En el mes abierto queda uno solo, pendiente.
      const isPreloaded = kinds.length > 1 && usualKinds !== undefined
      if (isPreloaded && kind !== (usualKinds.get(plain(text)) ?? 'expense')) continue
      history.entries.push({
        id: `${PREFIX}${month}-${row}${kind === 'income' ? '-i' : ''}`,
        createdAt: Date.parse(`${month}-01T12:00:00Z`) + row * 1000,
        category: text,
        isDateFixed,
        movement: {
          kind,
          status: isPreloaded ? 'pending' : 'confirmed',
          cents: amounts[kind],
          date: day,
          note: toText(note).slice(0, MAX_NOTE),
          method: 'bank',
          origin: originOf(name, row, text, isDateFixed ? written : undefined),
        },
      })
    }
  })

  history.months.push({ month, ...sums })
  // Los totales van a la derecha de los movimientos: así no se confunden con una descripción.
  const aside = rows.map((cells) => cells.slice(Math.max(...columns) + 1))
  const closing = usualKinds ? undefined : readClosing(aside, month)
  if (closing) history.closings.push(closing)
  for (const [kind, label] of [
    ['expense', 'gastos totales'],
    ['income', 'ingresos totales'],
  ] as const) {
    const total = findTotal(aside, label)
    if (total === undefined) history.errors.push(`${name}: no encontramos ${label.toUpperCase()}.`)
    else if (total !== sums[kind]) {
      history.errors.push(`${name}: la suma de las filas no coincide con ${label.toUpperCase()}.`)
    }
  }
}

/** Si cada categoría vieja se usó más como gasto o como ingreso: define si se paga o se cobra. */
function findUsualKinds(sheets: Sheet[]): Map<string, Kind> {
  const balance = new Map<string, number>()
  for (const { rows } of sheets) {
    const [, category = -1, , expense = -1, income = -1] = findColumns(rows)
    for (const cells of rows.slice(1)) {
      const name = plain(toText(cells[category]))
      const change = Number(toCents(cells[income]) > 0) - Number(toCents(cells[expense]) > 0)
      balance.set(name, (balance.get(name) ?? 0) + change)
    }
  }
  return new Map(
    [...balance].map(([name, total]) => [name, total > 0 ? 'income' : 'expense'] as const),
  )
}

function toCents(cell: Cell): number {
  if (cell === undefined || toText(cell) === '') return 0
  const cents = typeof cell === 'number' ? Math.round(cell * 100) : Number.NaN
  return cents >= 0 && cents <= MAX_CENTS ? cents : Number.NaN
}

/** Un guion solo era la forma de dejar el lugar vacío. */
function toText(cell: Cell): string {
  const text = String(cell ?? '').trim()
  return text === '-' ? '' : text
}

function originOf(sheet: string, row: number, category: string, date: Day | undefined): string {
  const parts = [`${sheet}, fila ${row}`, `categoría ${category || 'vacía'}`]
  if (date) parts.push(`fecha ${formatShortDay(date)}`)
  return parts.join(' · ').slice(0, MAX_ORIGIN)
}

/** El control del mes, si se hizo: los primeros de la planilla no lo tenían. */
function readClosing(rows: Cell[][], id: Month): SavedClosing | undefined {
  const [opening, cash, bank, people] = ['ahorros', 'efectivo', 'banco', 'deuda'].map((label) =>
    findTotal(rows, label),
  )
  if (opening === undefined || cash === undefined || bank === undefined) return undefined
  return { id, opening, cash, bank, people: people ?? 0, card: 0, ahead: 0, imported: true }
}

/** El total está a la derecha de su nombre, en cualquier lugar de la hoja. */
function findTotal(rows: Cell[][], label: string): number | undefined {
  for (const cells of rows) {
    const at = cells.findIndex((cell) => plain(`${cell ?? ''}`) === label)
    const total = at < 0 ? undefined : cells[at + 1]
    if (typeof total === 'number') return Math.round(total * 100)
  }
  return undefined
}

/** Qué categoría de Mango reemplaza a una vieja, si la descripción contiene un texto. */
export type Equivalence = { from: string; contains: string; to: string }

/** De una hoja opcional, para no tener que elegirlas de nuevo con cada copia. */
function readEquivalences(sheets: Sheet[]): Equivalence[] {
  const sheet = sheets.find(({ name }) => plain(name) === 'equivalencias')
  return (sheet?.rows.slice(1) ?? [])
    .map(([from, contains, to]) => ({
      from: plain(toText(from)),
      contains: plain(toText(contains)),
      to: plain(toText(to)),
    }))
    .filter(({ to }) => to !== '')
}

/** El id de la categoría que le toca, o `undefined` si hay que elegirla. */
export function findCategory(
  { category, movement: { kind, note } }: Entry,
  categories: Category[],
  equivalences: Equivalence[],
): string | undefined {
  const named = (name: string, ofKind = kind) =>
    selectable(categories, ofKind).find((option) => plain(option.name) === name)?.id
  for (const { from, contains, to } of equivalences) {
    if (from !== plain(category) || !plain(note).includes(contains)) continue
    // Una misma categoría vieja puede tener gastos e ingresos: cada equivalencia sirve para uno.
    if (named(to, kind === 'expense' ? 'income' : 'expense') && !named(to)) continue
    // Si no existe, por ejemplo "Preguntar", hay que elegirla.
    return named(to)
  }
  return named(plain(category))
}

/**
 * Las iniciales que nombra la planilla y la persona no tiene: son nuevas en Mango, o las borró.
 * Hay que crearlas para poder usarlas.
 */
export function findMissing(categories: Category[], equivalences: Equivalence[]): Category[] {
  const named = new Set(equivalences.map(({ to }) => to))
  return starterCategories.filter(
    ({ id, name, kind }) =>
      named.has(plain(name)) &&
      !categories.some(
        (saved) => saved.id === id || (saved.kind === kind && plain(saved.name) === plain(name)),
      ),
  )
}

/** Un movimiento ya importado al que la planilla le da ahora otra categoría. */
export type Correction = { entry: Entry; from: Category; to: Category }

/** Qué categorías cambiarían. Lo que se borró en Mango, o se cargó ahí, queda afuera. */
export function findCorrections(
  { entries, equivalences }: History,
  categories: Category[],
  saved: Map<string, string>,
): Correction[] {
  const byId = new Map(categories.map((category) => [category.id, category]))
  return entries.flatMap((entry) => {
    const from = byId.get(saved.get(entry.id) ?? '')
    const to = byId.get(findCategory(entry, categories, equivalences) ?? '')
    // Si en Mango pasó de gasto a ingreso, la categoría de la planilla ya no le sirve.
    return from && to && from.id !== to.id && from.kind === to.kind ? [{ entry, from, to }] : []
  })
}

/** Las que hay que elegir a mano, juntas por categoría vieja y tipo. */
export type Doubt = { key: string; category: string; kind: Kind; entries: Entry[] }

export function findDoubts({ entries, equivalences }: History, categories: Category[]): Doubt[] {
  const doubts = new Map<string, Doubt>()
  for (const entry of entries) {
    if (findCategory(entry, categories, equivalences)) continue
    const { category, movement } = entry
    const key = `${movement.kind} ${plain(category)}`
    const doubt = doubts.get(key) ?? { key, category, kind: movement.kind, entries: [] }
    doubt.entries.push(entry)
    doubts.set(key, doubt)
  }
  return [...doubts.values()].sort((a, b) => b.entries.length - a.entries.length)
}
