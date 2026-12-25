import { type Category, groups, kindOf } from '../categories/category.ts'
import { MAX_BALANCE, type SavedClosing } from '../control/closing.ts'
import type { StoredMovement } from '../data/store.ts'
import { findProblems, type Kind, MAX_ORIGIN } from '../movements/movement.ts'
import {
  type Frequency,
  findRecurringProblems,
  frequencies,
  type SavedRecurring,
} from '../recurring/recurring.ts'
import { isDay, monthOf } from '../shared/dates.ts'
import { plain } from '../shared/text.ts'
import { type Cell, type Sheet, toDay } from '../xlsx/read.ts'
import { type Backup, COLUMNS, NAMES, SHEETS, YES } from './backup.ts'

export const isBackup = (sheets: Sheet[]) =>
  [SHEETS.movements, SHEETS.categories].every((name) => sheets.some((sheet) => sheet.name === name))

type Read = { backup: Backup; errors: string[] }

/** Lee un respaldo, incluso con filas agregadas a mano. Si hay errores, no hay que restaurarlo. */
export function readBackup(sheets: Sheet[]): Read {
  const errors: string[] = []
  const categories = readCategories(sheets, errors)
  const recurring = readRecurring(sheets, categories, errors)
  const movements = readMovements(sheets, categories, errors)
  const closings = readClosings(sheets, errors)

  for (const [name, items] of Object.entries({ movements, categories, recurring, closings })) {
    const ids = new Set(items.map(({ id }) => id))
    if (ids.size < items.length) {
      const repeated = name === 'closings' ? 'meses' : 'códigos'
      errors.push(`${SHEETS[name as keyof Backup]}: hay ${repeated} repetidos.`)
    }
  }
  return { backup: { movements, categories, recurring, closings }, errors }
}

type Row = { number: number; get: (column: string) => Cell; text: (column: string) => string }

/** Las filas de una hoja. Busca cada columna por su título, por si alguien las movió. */
function rowsOf(sheets: Sheet[], name: keyof typeof COLUMNS, errors: string[]): Row[] {
  const [header = [], ...rows] = sheets.find((sheet) => sheet.name === SHEETS[name])?.rows ?? []
  const missing = COLUMNS[name].filter((title) => !header.includes(title))
  if (missing.length > 0) {
    errors.push(`${SHEETS[name]}: faltan columnas (${missing.join(', ')}).`)
    return []
  }
  return rows
    .map((cells, index) => {
      const get = (column: string) => cells[header.indexOf(column)]
      return { number: index + 2, get, text: (column: string) => String(get(column) ?? '') }
    })
    .filter((_, index) => rows[index]?.some((cell) => cell !== undefined))
}

function readCategories(sheets: Sheet[], errors: string[]): Category[] {
  return rowsOf(sheets, 'categories', errors).flatMap(({ number, get, text }) => {
    const group = groups.find(([, title]) => title === text('Grupo'))?.[0]
    const name = text('Nombre').trim()
    if (!group || !name || !text('Código')) {
      errors.push(`${SHEETS.categories}, fila ${number}: falta el nombre, el grupo o el código.`)
      return []
    }
    return {
      id: text('Código'),
      name,
      kind: kindOf(group),
      group,
      order: Number(get('Orden')) || 0,
      archived: text('Archivada') === YES,
    }
  })
}

/** El valor que corresponde a un nombre, o el habitual si la celda está vacía. */
function valueNamed<Value extends string>(
  names: Record<Value, string>,
  text: string,
  usual?: Value,
) {
  if (!text.trim() && usual) return usual
  return (Object.keys(names) as Value[]).find((value) => plain(names[value]) === plain(text))
}

/** El código manda, salvo que alguien haya cambiado el nombre a mano. */
function categoryOf(row: Row, kind: Kind, categories: Category[]): string {
  const name = row.text('Categoría')
  const id = row.text('Código de categoría')
  const byId = categories.find((category) => category.id === id)
  if (id && (byId ? byId.name === name : !name)) return id
  const sameName = categories.filter(
    (category) => category.kind === kind && plain(category.name) === plain(name),
  )
  return (sameName.find(({ archived }) => !archived) ?? sameName[0])?.id ?? ''
}

const toMonth = (cell: Cell) => monthOf(toDay(cell) ?? '')
const toCents = (cell: Cell) => (typeof cell === 'number' ? Math.round(cell * 100) : null)

function readMovements(
  sheets: Sheet[],
  categories: Category[],
  errors: string[],
): StoredMovement[] {
  return rowsOf(sheets, 'movements', errors).flatMap((row) => {
    const { number, get, text } = row
    const kind = valueNamed(NAMES.kind, text('Tipo'))
    const method = valueNamed(NAMES.method, text('Medio'), 'bank')
    const status = valueNamed(NAMES.status, text('Estado'), 'confirmed')
    const date = toDay(get('Fecha')) ?? ''
    const cents = toCents(get('Monto'))
    const categoryId = kind ? categoryOf(row, kind, categories) : ''
    const fields = { date, categoryId, note: text('Descripción') }

    const where = `${SHEETS.movements}, fila ${number}`
    if (!kind || !method || !status) {
      errors.push(`${where}: revisá el Tipo, el Medio y el Estado.`)
      return []
    }
    const movement = { ...fields, kind, method, status }
    const [problem] = Object.values(findProblems({ ...movement, cents }))
    if (problem || cents === null) {
      errors.push(`${where}: ${problem?.toLowerCase()}.`)
      return []
    }
    const recurringId = text('Fijo')
    const origin = text('Origen').slice(0, MAX_ORIGIN)
    // Una fila agregada a mano no tiene código ni fecha de carga.
    const createdAt = Date.parse(text('Cargado')) || Date.parse(`${date}T12:00:00Z`)
    return {
      ...movement,
      cents,
      ...(recurringId && { recurringId }),
      ...(origin && { origin }),
      id: text('Código') || `a-mano-${date}-${number}`,
      createdAt,
    }
  })
}

function readRecurring(
  sheets: Sheet[],
  categories: Category[],
  errors: string[],
): SavedRecurring[] {
  return rowsOf(sheets, 'recurring', errors).flatMap((row) => {
    const { number, get, text } = row
    const kind = valueNamed(NAMES.kind, text('Tipo'))
    const method = valueNamed(NAMES.method, text('Medio'), 'bank')
    const every = frequencies.find(([months]) => months === get('Cada cuántos meses'))?.[0]
    const where = `${SHEETS.recurring}, fila ${number}`
    if (!kind || !method || !every || !text('Código')) {
      errors.push(`${where}: revisá el Tipo, el Medio, cada cuántos meses y el Código.`)
      return []
    }
    const cents = toCents(get('Monto'))
    const recurring = {
      name: text('Nombre').trim(),
      kind,
      categoryId: categoryOf(row, kind, categories),
      method,
      every: every as Frequency,
      start: toMonth(get('Primer mes')),
      end: get('Último mes') === undefined ? null : toMonth(get('Último mes')),
      day: get('Día') === undefined ? null : Number(get('Día')),
      order: Number(get('Orden')) || 0,
      paused: text('En pausa') === YES,
    }
    const [problem] = Object.values(findRecurringProblems({ ...recurring, cents }))
    if (problem || cents === null) {
      errors.push(`${where}: ${problem?.toLowerCase()}.`)
      return []
    }
    return { ...recurring, cents, id: text('Código') }
  })
}

function readClosings(sheets: Sheet[], errors: string[]): SavedClosing[] {
  // Los respaldos anteriores al control no tienen esta hoja.
  if (!sheets.some(({ name }) => name === SHEETS.closings)) return []
  return rowsOf(sheets, 'closings', errors).flatMap(({ number, get, text }) => {
    const id = toMonth(get('Mes'))
    // Una celda vacía es cero, para poder completar solo lo que hace falta.
    const cents = (column: string) => toCents(get(column) ?? 0) ?? Number.NaN
    const amounts = {
      opening: cents('Saldo inicial'),
      cash: cents('Efectivo'),
      bank: cents('Banco'),
      people: cents('Deudas'),
      card: cents('Tarjeta de otros'),
      ahead: cents('Del mes siguiente'),
    }
    const areValid = Object.values(amounts).every((amount) => Math.abs(amount) <= MAX_BALANCE)
    if (!isDay(`${id}-01`) || !areValid) {
      errors.push(`${SHEETS.closings}, fila ${number}: revisá el Mes y los montos.`)
      return []
    }
    return { id, ...amounts, imported: text('De la planilla') === YES }
  })
}
