import { beforeEach, expect, it, vi } from 'vitest'
import { SHEETS } from '../src/backup/backup.ts'
import { readBackup } from '../src/backup/read.ts'
import type { Cell } from '../src/xlsx/read.ts'
import { backUp, install } from './backup.ts'

type Rows = (string | number)[][]

/** Una planilla de Google simulada, que guarda lo que se le escribe. */
function fakeFile(id: string) {
  const sheets = new Map<string, Rows>([['Hoja 1', []]])
  const sheet = (name: string) => ({
    getName: () => name,
    clear: () => sheets.set(name, []),
    getMaxRows: () => 1000,
    getMaxColumns: () => 26,
    insertRowsAfter: () => {},
    insertColumnsAfter: () => {},
    setFrozenRows: () => {},
    setColumnWidth: () => {},
    getRange: () => {
      const range = {
        setValues: (values: Rows) => {
          sheets.set(name, values)
          return range
        },
        setNumberFormat: () => range,
        setFontWeight: () => range,
      }
      return range
    },
  })
  return {
    sheets,
    getId: () => id,
    getUrl: () => `https://docs.example.com/${id}`,
    copy: vi.fn(),
    getSheetByName: (name: string) => (sheets.has(name) ? sheet(name) : null),
    getSheets: () => [...sheets.keys()].map(sheet),
    insertSheet: (name: string) => {
      sheets.set(name, [])
      return sheet(name)
    },
    deleteSheet: ({ getName }: { getName: () => string }) => sheets.delete(getName()),
    setSpreadsheetLocale: vi.fn(),
  }
}

let file: ReturnType<typeof fakeFile>
let settings: Map<string, string>
let count: number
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
  file = fakeFile('planilla')
  settings = new Map([
    ['PROYECTO', 'x'],
    ['USUARIO', 'ana'],
  ])
  count = 3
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
  vi.stubGlobal('SpreadsheetApp', {
    create: vi.fn(() => file),
    openById: vi.fn(() => file),
    flush: () => {},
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
            ? { documents: [tag] }
            : {}
      return { getResponseCode: () => status, getContentText: () => JSON.stringify(page) }
    },
  })
})

it('deja una planilla con todo, que se puede restaurar', () => {
  backUp(new Date(2027, 0, 20))
  expect([...file.sheets.keys()]).toEqual(Object.values(SHEETS))

  // Google no guarda el apóstrofo: solo le indica que es un texto.
  const read = (cell: string | number): Cell =>
    cell === '' ? undefined : typeof cell === 'string' ? cell.replace(/^'/, '') : cell
  const sheets = [...file.sheets].map(([name, rows]) => ({
    name,
    rows: rows.map((row) => row.map(read)),
  }))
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
  const cells = (name: string) => file.sheets.get(name)?.flat().map(String) ?? []
  expect(cells(SHEETS.movements).filter((cell) => cell.startsWith('='))).toEqual([])
  expect(cells(SHEETS.movements)).toContain("'=1+1")
  expect(cells(SHEETS.summary).some((cell) => cell.startsWith('=SUMIFS('))).toBe(true)
})

it('actualiza siempre la misma, y al empezar cada mes guarda una copia de la anterior', () => {
  backUp(new Date(2027, 0, 20))
  expect(file.copy).not.toHaveBeenCalled()
  backUp(new Date(2027, 0, 21))
  expect(file.copy).not.toHaveBeenCalled()
  backUp(new Date(2027, 1, 1))
  backUp(new Date(2027, 1, 2))
  expect(file.copy).toHaveBeenCalledOnce()
  expect(SpreadsheetApp.create).toHaveBeenCalledOnce()
})

it.each([0, 4])('no pisa el respaldo si de golpe quedan %i de 10 movimientos', (left) => {
  count = 10
  backUp()
  const before = file.sheets.get(SHEETS.movements)
  count = left
  expect(() => backUp()).toThrow('muchos menos movimientos')
  expect(file.sheets.get(SHEETS.movements)).toBe(before)
})

it('si no se puede leer la base, falla sin mostrar datos ni tocar el respaldo', () => {
  status = 403
  expect(() => backUp()).toThrow('Firestore respondió 403 al leer movements.')
  expect(SpreadsheetApp.create).not.toHaveBeenCalled()
})

it('se puede instalar varias veces sin duplicar el aviso diario', () => {
  install('respaldar')
  install('respaldar')
  expect((ScriptApp as unknown as { triggers: string[] }).triggers).toEqual(['respaldar'])
})

it('se puede instalar antes de cargar el primer movimiento', () => {
  count = 0
  install('respaldar')
  expect(file.sheets.get(SHEETS.movements)).toHaveLength(1)
  count = 3
  backUp()
  expect(file.sheets.get(SHEETS.movements)).toHaveLength(4)
})
