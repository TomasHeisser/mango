import { type Category, groups, kindOf } from '../categories/category.ts'
import { MAX_BALANCE, type SavedClosing } from '../control/closing.ts'
import type { StoredMovement } from '../data/store.ts'
import {
  findProblems,
  type Kind,
  MAX_CENTS,
  MAX_INSTALLMENTS,
  MAX_NOTE,
  MAX_ORIGIN,
} from '../movements/movement.ts'
import { MAX_PERSON_NAME, type SavedDebt, type SavedPerson } from '../people/debts.ts'
import { isPhone, readPhone } from '../people/phone.ts'
import { MAX_PLAN_NAME, type SavedDollarEntry, type SavedPlan } from '../plans/plans.ts'
import {
  type Frequency,
  findRecurringProblems,
  frequencies,
  type SavedRecurring,
} from '../recurring/recurring.ts'
import { isDay, monthOf } from '../shared/dates.ts'
import type { Currency } from '../shared/money.ts'
import { plain } from '../shared/text.ts'
import { MAX_TAG_NAME, MAX_TAGS, type SavedTag, tagNames } from '../tags/tags.ts'
import { type Cell, type Sheet, toDay } from '../xlsx/read.ts'
import { type Backup, COLUMNS, NAMES, NO, SHEETS, YES } from './backup.ts'
import { invalidFields } from './limits.ts'

export const isBackup = (sheets: Sheet[]) =>
  [SHEETS.movements, SHEETS.categories].every((name) => sheets.some((sheet) => sheet.name === name))

type Read = { backup: Backup; errors: string[] }

/** Lee un respaldo, incluso con filas agregadas a mano. Si hay errores, no hay que restaurarlo. */
export function readBackup(sheets: Sheet[]): Read {
  const errors: string[] = []
  const categories = readCategories(sheets, errors)
  const recurring = readRecurring(sheets, categories, errors)
  const tags = readTags(sheets, errors)
  const movements = readMovements(sheets, categories, tags, errors)
  const closings = readClosings(sheets, errors)
  const people = readPeople(sheets, errors)
  const debts = readDebts(sheets, people, errors)
  const plans = readPlans(sheets, categories, errors)
  const dollars = readDollars(sheets, errors)
  const backup = { movements, categories, recurring, closings, people, debts, plans, dollars, tags }

  for (const [name, items] of Object.entries(backup)) {
    const ids = new Set(items.map(({ id }) => id))
    if (ids.size < items.length) {
      const repeated = name === 'closings' ? 'meses' : 'códigos'
      errors.push(`${SHEETS[name as keyof Backup]}: hay ${repeated} repetidos.`)
    }
  }
  return { backup, errors }
}

type Row = { number: number; get: (column: string) => Cell; text: (column: string) => string }

/** Los respaldos más viejos no tienen estas hojas. */
const addedLater: (keyof typeof COLUMNS)[] = [
  'closings',
  'people',
  'debts',
  'plans',
  'dollars',
  'tags',
]
/** Ni estas columnas. */
const addedColumns = [
  'Medio del pago',
  'Parte de otros',
  'Fecha de compra',
  'Cuota',
  'Cuotas',
  'Compra',
  'Dólares',
  'Plan',
  'Etiquetas',
  'Códigos de etiquetas',
  'WhatsApp',
  'Paga junto con',
  'Dividido con',
  'Códigos de división',
]

/** Las filas de una hoja. Busca cada columna por su título, por si alguien las movió. */
function rowsOf(sheets: Sheet[], name: keyof typeof COLUMNS, errors: string[]): Row[] {
  const sheet = sheets.find((one) => one.name === SHEETS[name])
  if (!sheet && addedLater.includes(name)) return []
  const [header = [], ...rows] = sheet?.rows ?? []
  const missing = COLUMNS[name].filter(
    (title) => !header.includes(title) && !addedColumns.includes(title),
  )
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

/** En qué columna está cada campo, si no se llama igual en todas las hojas. */
const TITLES: Record<string, string> = {
  id: 'Código',
  name: 'Nombre',
  kind: 'Tipo',
  group: 'Grupo',
  order: 'Orden',
  date: 'Fecha',
  cents: 'Monto',
  total: 'Total',
  note: 'Descripción',
  method: 'Medio',
  categoryId: 'Código de categoría',
  personId: 'Código de persona',
  recurringId: 'Fijo',
  movementId: 'Movimiento',
  purchaseId: 'Compra',
  planId: 'Plan',
  usd: 'Dólares',
  others: 'Parte de otros',
  purchasedOn: 'Fecha de compra',
  installment: 'Cuota',
  installments: 'Cuotas',
  createdAt: 'Cargado',
  tagIds: 'Códigos de etiquetas',
  phone: 'WhatsApp',
  partnerId: 'Paga junto con',
  closedOn: 'Cerrada',
  day: 'Día',
  start: 'Primer mes',
  end: 'Último mes',
  split: 'Códigos de división',
}

/** Una fila ya leída, si el servidor la va a aceptar. Si no, explica qué revisar. */
function accepted<Name extends keyof Backup>(
  name: Name,
  number: number,
  item: Backup[Name][number],
  errors: string[],
): Backup[Name][number][] {
  const invalid = invalidFields(name, item)
  if (invalid.length === 0) return [item]
  const titles = [...new Set(invalid.map((field) => TITLES[field] ?? 'los datos'))]
  errors.push(`${SHEETS[name]}, fila ${number}: Mango no puede guardar ${titles.join(', ')}.`)
  return []
}

function readCategories(sheets: Sheet[], errors: string[]): Category[] {
  return rowsOf(sheets, 'categories', errors).flatMap(({ number, get, text }) => {
    const group = groups.find(([, title]) => title === text('Grupo'))?.[0]
    const name = text('Nombre').trim()
    if (!group || !name || !text('Código')) {
      errors.push(`${SHEETS.categories}, fila ${number}: falta el nombre, el grupo o el código.`)
      return []
    }
    const category = {
      id: text('Código'),
      name,
      kind: kindOf(group),
      group,
      order: Number(get('Orden')) || 0,
      archived: text('Archivada') === YES,
    }
    return accepted('categories', number, category, errors)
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
  tags: SavedTag[],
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
    const purchase = readPurchase(row)
    if (!purchase) {
      errors.push(
        `${where}: revisá la Parte de otros, la Fecha de compra, las Cuotas y los Dólares.`,
      )
      return []
    }
    const tagIds = tagsOf(row, tags)
    if (!tagIds) {
      errors.push(`${where}: revisá que sus Etiquetas estén en la hoja ${SHEETS.tags}.`)
      return []
    }
    const movement = { ...fields, kind, method, status, ...purchase }
    const [problem] = Object.values(findProblems({ ...movement, cents }))
    if (problem || cents === null) {
      errors.push(`${where}: ${problem?.toLowerCase()}.`)
      return []
    }
    const recurringId = text('Fijo')
    const origin = text('Origen').slice(0, MAX_ORIGIN)
    // Una fila agregada a mano no tiene código ni fecha de carga.
    const createdAt = Date.parse(text('Cargado')) || Date.parse(`${date}T12:00:00Z`)
    const saved = {
      ...movement,
      cents,
      ...(recurringId && { recurringId }),
      ...(origin && { origin }),
      ...(tagIds.length > 0 && { tagIds }),
      id: text('Código') || `a-mano-${date}-${number}`,
      createdAt,
    }
    return accepted('movements', number, saved, errors)
  })
}

const listOf = (text: string) =>
  [...new Set(text.split(',').map((one) => one.trim()))].filter(Boolean)

/** Como en las categorías, los códigos mandan salvo que se hayan cambiado los nombres a mano. */
function tagsOf({ text }: Row, tags: SavedTag[]): string[] | undefined {
  const names = listOf(text('Etiquetas'))
  const ids = listOf(text('Códigos de etiquetas'))
  if (names.length > MAX_TAGS) return undefined
  if (tagNames(tags, ids).join() === names.join()) return ids
  const found = names.map((name) => tags.find((tag) => plain(tag.name) === plain(name))?.id)
  return found.every((id) => id !== undefined) ? found : undefined
}

const isAmount = (cents: number | null | undefined) =>
  cents === undefined || (cents !== null && cents > 0 && cents <= MAX_CENTS)

/** Los datos de algo dividido, comprado con crédito o de un plan. No responde nada si hay alguno mal. */
function readPurchase({ get, text }: Row) {
  const isEmpty = (column: string) => get(column) === undefined
  const others = isEmpty('Parte de otros') ? undefined : toCents(get('Parte de otros'))
  const purchasedOn = isEmpty('Fecha de compra') ? undefined : toDay(get('Fecha de compra'))
  const [installment, installments] = ['Cuota', 'Cuotas'].map((column) => Number(get(column) ?? 1))
  const purchaseId = text('Compra')
  const usd = isEmpty('Dólares') ? undefined : toCents(get('Dólares'))
  const planId = text('Plan')
  const areValid =
    isAmount(others) &&
    isAmount(usd) &&
    (isEmpty('Fecha de compra') || isDay(purchasedOn ?? '')) &&
    isBetween(installments, 1, MAX_INSTALLMENTS) &&
    isBetween(installment, 1, installments)
  if (!areValid) return undefined
  return {
    ...(others && { others }),
    ...(purchasedOn && { purchasedOn }),
    ...(!isEmpty('Cuotas') && { installment, installments }),
    ...(purchaseId && { purchaseId }),
    ...(usd && { usd }),
    ...(planId && { planId }),
  }
}

const isBetween = (value: number | undefined, min: number, max = 0): value is number =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max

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
    const split = text('Códigos de división')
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
      // Que no se divide es distinto de no haberlo elegido.
      ...(split && { split: split === NO ? '' : split }),
    }
    const [problem] = Object.values(findRecurringProblems({ ...recurring, cents }))
    if (problem || cents === null) {
      errors.push(`${where}: ${problem?.toLowerCase()}.`)
      return []
    }
    return accepted('recurring', number, { ...recurring, cents, id: text('Código') }, errors)
  })
}

function readClosings(sheets: Sheet[], errors: string[]): SavedClosing[] {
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
    const closing = { id, ...amounts, imported: text('De la planilla') === YES }
    return accepted('closings', number, closing, errors)
  })
}

function readPeople(sheets: Sheet[], errors: string[]): SavedPerson[] {
  /** Con quién paga cada una, por su nombre: puede estar en una fila de más abajo. */
  const partners: [number, SavedPerson, string][] = []
  const people = rowsOf(sheets, 'people', errors).flatMap(({ number, text }) => {
    const name = text('Nombre').trim()
    if (!name || name.length > MAX_PERSON_NAME || !text('Código')) {
      errors.push(`${SHEETS.people}, fila ${number}: revisá el Nombre y el Código.`)
      return []
    }
    const written = text('WhatsApp')
    // Guardado va sin el +. Uno escrito a mano puede estar de cualquier forma.
    const phone = readPhone(written) ?? (isPhone(written) ? written : undefined)
    const person: SavedPerson = { id: text('Código'), name, ...(phone && { phone }) }
    if (text('Paga junto con')) partners.push([number, person, text('Paga junto con')])
    return accepted('people', number, person, errors)
  })
  for (const [number, person, name] of partners) {
    const partner = people.find((one) => plain(one.name) === plain(name))
    if (partner && partner !== person) person.partnerId = partner.id
    else errors.push(`${SHEETS.people}, fila ${number}: revisá Paga junto con.`)
  }
  return people
}

function readDebts(sheets: Sheet[], people: SavedPerson[], errors: string[]): SavedDebt[] {
  return rowsOf(sheets, 'debts', errors).flatMap(({ number, get, text }) => {
    const byId = people.find(({ id }) => id === text('Código de persona'))
    // En una fila agregada a mano alcanza con el nombre.
    const person = byId ?? people.find(({ name }) => plain(name) === plain(text('Persona')))
    const date = toDay(get('Fecha')) ?? ''
    const closedOn = get('Cerrada') === undefined ? undefined : (toDay(get('Cerrada')) ?? '')
    const cents = toCents(get('Monto'))
    const note = text('Descripción').slice(0, MAX_NOTE)
    const movementId = text('Movimiento')
    const paid = text('Medio del pago')
    const method = paid ? valueNamed(NAMES.method, paid) : undefined
    const isKnown = !paid || method === 'bank' || method === 'cash'
    const areDays = isDay(date) && (closedOn === undefined || isDay(closedOn))
    if (!person || !areDays || !isKnown || !cents || Math.abs(cents) > MAX_CENTS) {
      errors.push(
        `${SHEETS.debts}, fila ${number}: revisá la Persona, las fechas, el Monto y el Medio del pago.`,
      )
      return []
    }
    const debt = {
      personId: person.id,
      cents,
      date,
      note,
      ...(movementId && { movementId }),
      ...((method === 'bank' || method === 'cash') && { method }),
      ...(closedOn && { closedOn }),
      id: text('Código') || `a-mano-${date}-${number}`,
    }
    return accepted('debts', number, debt, errors)
  })
}

function readPlans(sheets: Sheet[], categories: Category[], errors: string[]): SavedPlan[] {
  return rowsOf(sheets, 'plans', errors).flatMap((row) => {
    const { number, get, text } = row
    const name = text('Nombre').trim()
    const currency = valueNamed<Currency>(NAMES.currency, text('Moneda'))
    const total = toCents(get('Total'))
    const categoryId = categoryOf(row, 'expense', categories)
    const isNamed = name && name.length <= MAX_PLAN_NAME && text('Código')
    if (!isNamed || !currency || !total || !isAmount(total) || !categoryId) {
      errors.push(`${SHEETS.plans}, fila ${number}: revisá los datos y el Código.`)
      return []
    }
    const plan = { id: text('Código'), name, currency, total, categoryId }
    return accepted('plans', number, plan, errors)
  })
}

function readDollars(sheets: Sheet[], errors: string[]): SavedDollarEntry[] {
  return rowsOf(sheets, 'dollars', errors).flatMap(({ number, get, text }) => {
    const date = toDay(get('Fecha')) ?? ''
    const usd = toCents(get('Dólares'))
    const planId = text('Plan')
    if (!isDay(date) || !usd || Math.abs(usd) > MAX_CENTS) {
      errors.push(`${SHEETS.dollars}, fila ${number}: revisá la Fecha y los Dólares.`)
      return []
    }
    const entry = {
      date,
      usd,
      note: text('Descripción').slice(0, MAX_NOTE),
      ...(planId && { planId }),
      id: text('Código') || `a-mano-${date}-${number}`,
    }
    return accepted('dollars', number, entry, errors)
  })
}

function readTags(sheets: Sheet[], errors: string[]): SavedTag[] {
  return rowsOf(sheets, 'tags', errors).flatMap(({ number, text }) => {
    const name = text('Nombre').trim()
    if (!name || name.length > MAX_TAG_NAME || name.includes(',') || !text('Código')) {
      errors.push(`${SHEETS.tags}, fila ${number}: revisá el Nombre y el Código.`)
      return []
    }
    const tag = { id: text('Código'), name, archived: text('Archivada') === YES }
    return accepted('tags', number, tag, errors)
  })
}
