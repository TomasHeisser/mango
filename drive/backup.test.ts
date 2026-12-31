import { beforeEach, expect, it, vi } from 'vitest'
import { SHEETS } from '../src/backup/backup.ts'
import { readBackup } from '../src/backup/read.ts'
import type { Cell } from '../src/xlsx/read.ts'
import { backUp, install } from './backup.ts'
import type { GoogleCell, GoogleSheet, NewSpreadsheet } from './google.ts'

/** Los archivos de un Drive simulado, con lo que se escribió en cada planilla. */
type Fake = {
  name: string
  trashed: boolean
  folder?: string
  locale?: string
  sheets?: GoogleSheet[]
}
let files: Map<string, Fake>
let settings: Map<string, string>
let count: number
let tags: (typeof tag)[]
let status: number
const fetched = vi.fn()

const texts = (fields: Record<string, string>) =>
  Object.fromEntries(Object.entries(fields).map(([key, stringValue]) => [key, { stringValue }]))

const movement = (index: number) => ({
  name: `projects/x/databases/(default)/documents/users/ana/movements/m${index}`,
  fields: {
    ...texts({
      kind: 'expense',
      status: 'confirmed',
      date: '2027-01-05',
      categoryId: 'super',
      note: index % 2 ? '1/24' : '=1+1',
      method: 'bank',
    }),
    cents: { integerValue: '1250' },
    createdAt: { timestampValue: '2027-01-05T10:00:00.123456Z' },
    tagIds: { arrayValue: { values: [{ stringValue: 'viaje' }] } },
  },
})
const category = {
  name: 'projects/x/databases/(default)/documents/users/ana/categories/super',
  fields: {
    ...texts({ name: 'Supermercado', kind: 'expense', group: 'comida' }),
    order: { integerValue: '0' },
    archived: { booleanValue: false },
  },
}
const tag = {
  name: 'projects/x/databases/(default)/documents/users/ana/tags/viaje',
  fields: { ...texts({ name: 'Viaje' }), archived: { booleanValue: false } },
}

beforeEach(() => {
  files = new Map()
  settings = new Map([
    ['PROYECTO', 'x'],
    ['USUARIO', 'ana'],
  ])
  count = 3
  tags = [tag]
  status = 200
  const triggers: string[] = []
  const schedule = (name: string) => {
    const next = {
      timeBased: () => next,
      everyDays: () => next,
      atHour: () => next,
      create: () => triggers.push(name),
    }
    return next
  }
  vi.stubGlobal('PropertiesService', {
    getScriptProperties: () => ({
      getProperty: (name: string) => settings.get(name) ?? null,
      setProperty: (name: string, value: string) => settings.set(name, value),
    }),
  })
  const add = (file: Omit<Fake, 'trashed'>) => {
    const id = `archivo-${files.size}`
    files.set(id, { ...file, trashed: false })
    return id
  }
  const get = (id: string) => {
    const file = files.get(id)
    if (!file) throw new Error('File not found')
    return file
  }
  vi.stubGlobal('Sheets', {
    Spreadsheets: {
      create: ({ properties: { title, locale }, sheets }: NewSpreadsheet) => ({
        // Lo que viaja es JSON.
        spreadsheetId: add({ name: title, locale, sheets: JSON.parse(JSON.stringify(sheets)) }),
      }),
      batchUpdate: (_: object, id: string) => {
        get(id).locale = 'es_AR'
      },
    },
  })
  vi.stubGlobal('Drive', {
    Files: {
      create: ({ name }: { name: string }) => ({ id: add({ name }) }),
      get: (id: string) => ({ id, ...get(id) }),
      update: (changes: object, id: string, _: null, options?: { addParents: string }) =>
        Object.assign(get(id), changes, options && { folder: options.addParents }),
    },
  })
  vi.stubGlobal('ScriptApp', {
    getOAuthToken: () => 'permiso',
    getProjectTriggers: () => triggers.map((name) => ({ getHandlerFunction: () => name })),
    deleteTrigger: () => triggers.pop(),
    newTrigger: schedule,
    triggers,
  })
  vi.stubGlobal('Logger', { log: () => {} })
  vi.stubGlobal('UrlFetchApp', {
    fetch: (url: string, options: object) => {
      fetched(url, options)
      const all = Array.from({ length: count }, (_, index) => movement(index))
      // De a dos, para que haya más de una página.
      const from = Number(new URL(url).searchParams.get('pageToken') ?? 0)
      const page = url.includes('/movements')
        ? {
            documents: all.slice(from, from + 2),
            ...(from + 2 < count && { nextPageToken: String(from + 2) }),
          }
        : url.includes('/categories')
          ? { documents: [category] }
          : url.includes('/tags')
            ? { documents: tags }
            : {}
      return { getResponseCode: () => status, getContentText: () => JSON.stringify(page) }
    },
  })
})

const copies = () => [...files.values()].filter(({ sheets }) => sheets)
const present = () =>
  copies()
    .filter(({ trashed }) => !trashed)
    .map(({ name }) => name)
const cellsOf = (file: Fake | undefined, name: string) =>
  file?.sheets?.find(({ properties }) => properties.title === name)?.data[0]?.rowData ?? []

/** El valor de una celda como queda en el Excel que se descarga. */
function read({ userEnteredValue: value }: GoogleCell): Cell {
  return value && Object.values(value)[0]
}

it('deja una planilla con todo, que se puede restaurar', () => {
  backUp(new Date(2027, 0, 20))
  const [file] = copies()
  expect(file?.name).toBe('Mango · Respaldo 2027-01-20')
  expect(file?.locale).toBe('es_AR')
  expect(files.get(file?.folder ?? '')?.name).toBe('Mango · Respaldo')

  const sheets = (file?.sheets ?? []).map(({ properties, data }) => ({
    name: properties.title,
    rows: data[0]?.rowData.map(({ values }) => values.map(read)) ?? [],
  }))
  expect(sheets.map(({ name }) => name)).toEqual(Object.values(SHEETS))
  const { backup, errors } = readBackup(sheets)
  expect(errors).toEqual([])
  expect(backup.movements.map(({ id, note }) => [id, note])).toEqual([
    ['m0', '=1+1'],
    ['m1', '1/24'],
    ['m2', '=1+1'],
  ])
  expect(backup.categories).toHaveLength(1)
  expect(backup.movements[0]?.tagIds).toEqual(['viaje'])
})

it('solo son fórmulas las que escribe Mango', () => {
  backUp()
  const values = (name: string) =>
    cellsOf(copies()[0], name).flatMap(({ values }) => values.map((cell) => cell.userEnteredValue))
  const formulas = (name: string) =>
    values(name).flatMap((value) => (value && 'formulaValue' in value ? value.formulaValue : []))
  expect(formulas(SHEETS.movements)).toEqual([])
  expect(values(SHEETS.movements)).toContainEqual({ stringValue: '=1+1' })
  expect(formulas(SHEETS.summary).some((formula) => formula.startsWith('=SUMIFS('))).toBe(true)
})

it('hace una copia por día y manda a la papelera solo las vencidas', () => {
  files.set('planilla', { name: 'Mango · Respaldo 2027-01-01', trashed: false, sheets: [] })
  for (let day = 1; day <= 33; day += 1) {
    backUp(new Date(2027, 0, day))
    // Cambiarle el nombre a una copia alcanza para conservarla.
    const second = copies().find(({ name }) => name === 'Mango · Respaldo 2027-01-02')
    if (second) second.name = 'Antes de las vacaciones'
  }
  // La primera no la creó el script, aunque se llame igual.
  expect(present().slice(0, 3)).toEqual([
    'Mango · Respaldo 2027-01-01',
    'Antes de las vacaciones',
    'Mango · Respaldo 2027-01-04',
  ])
  expect(present()).toHaveLength(32)
  expect([...files.values()].filter(({ sheets }) => !sheets)).toHaveLength(1)
})

it('si la carpeta se borró, crea otra', () => {
  backUp()
  for (const file of files.values()) if (!file.sheets) file.trashed = true
  backUp()
  const folder = files.get(copies()[1]?.folder ?? '')
  expect(folder?.trashed).toBe(false)
})

it.each([0, 4])('no hace una copia si de golpe quedan %i de 10 movimientos', (left) => {
  count = 10
  backUp()
  count = left
  expect(() => backUp()).toThrow(`Movimientos: de 10 a ${left}`)
  expect(copies()).toHaveLength(1)
})

it('tampoco si se vacía otra lista, aunque los movimientos sigan', () => {
  tags = [tag, tag, tag]
  backUp()
  tags = []
  expect(() => backUp()).toThrow('Etiquetas: de 3 a 0')
  expect(copies()).toHaveLength(1)

  // Si es correcto, instalar otra vez lo acepta.
  install('respaldar')
  expect(copies()).toHaveLength(2)
})

it('borrar a mano la única etiqueta no frena el respaldo', () => {
  backUp()
  tags = []
  backUp()
  expect(copies()).toHaveLength(2)
})

it('si no se puede leer la base, falla sin mostrar datos ni crear nada', () => {
  status = 403
  expect(() => backUp()).toThrow('Firestore respondió 403 al leer movements.')
  expect(files.size).toBe(0)
})

it('se puede instalar varias veces sin duplicar el aviso diario', () => {
  install('respaldar')
  install('respaldar')
  expect((ScriptApp as unknown as { triggers: string[] }).triggers).toEqual(['respaldar'])
})

it('se puede instalar antes de cargar el primer movimiento', () => {
  count = 0
  install('respaldar')
  expect(cellsOf(copies()[0], SHEETS.movements)).toHaveLength(1)
  count = 3
  backUp()
  expect(cellsOf(copies()[1], SHEETS.movements)).toHaveLength(4)
})
