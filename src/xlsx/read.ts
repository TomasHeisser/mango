import { type Day, isDay } from '../shared/dates.ts'
import { BadFile, openZip } from './zip.ts'

export type Cell = string | number | undefined
/** `rows[0]` es la primera fila, y `rows[0][0]` la celda A1. Puede tener huecos. */
export type Sheet = { name: string; rows: Cell[][] }

const MAX_FILE = 10_000_000
const MAX_ROWS = 50_000
const MAX_COLUMNS = 200

/** Lee los valores de todas las hojas. De las fórmulas toma el último resultado: nunca las ejecuta. */
export async function readWorkbook(bytes: Uint8Array): Promise<Sheet[]> {
  if (bytes.length > MAX_FILE) throw new BadFile('El archivo es demasiado grande')
  try {
    return await readSheets(openZip(bytes))
  } catch (cause) {
    if (cause instanceof BadFile) throw cause
    // Un archivo cortado falla en cualquier punto de la lectura.
    throw new BadFile('El archivo está dañado', { cause })
  }
}

async function readSheets(open: ReturnType<typeof openZip>): Promise<Sheet[]> {
  const [workbook, links, shared] = await Promise.all([
    open('xl/workbook.xml'),
    open('xl/_rels/workbook.xml.rels'),
    open('xl/sharedStrings.xml'),
  ])
  if (!workbook || !links) throw new BadFile('No es un archivo .xlsx')

  const paths = new Map(
    all(parse(links), 'Relationship').map((link) => [
      link.getAttribute('Id'),
      // Puede ser relativo a xl/ o empezar desde la raíz.
      `/xl/${link.getAttribute('Target')}`.replace(/^\/xl\/\//, '/').slice(1),
    ]),
  )
  const texts = shared ? all(parse(shared), 'si').map(textOf) : []

  return Promise.all(
    all(parse(workbook), 'sheet').map(async (sheet) => {
      const id = [...sheet.attributes].find(({ localName }) => localName === 'id')?.value
      const xml = await open(paths.get(id ?? '') ?? '')
      if (!xml) throw new BadFile('Falta una hoja')
      return { name: sheet.getAttribute('name') ?? '', rows: readRows(parse(xml), texts) }
    }),
  )
}

function readRows(sheet: Document, texts: string[]): Cell[][] {
  const rows: Cell[][] = []
  for (const cell of all(sheet, 'c')) {
    const [, letters = '', digits = ''] =
      /^([A-Z]{1,3})(\d{1,7})$/.exec(cell.getAttribute('r') ?? '') ?? []
    const column = [...letters].reduce((sum, letter) => sum * 26 + letter.charCodeAt(0) - 64, 0) - 1
    const row = Number(digits) - 1
    if (column < 0 || row < 0 || column >= MAX_COLUMNS) continue
    if (row >= MAX_ROWS) throw new BadFile('El archivo es demasiado grande')
    const value = readCell(cell, texts)
    if (value === undefined || value === '') continue
    rows[row] ??= []
    rows[row][column] = value
  }
  // Sin huecos en las filas, para poder recorrerlas.
  return Array.from(rows, (row) => row ?? [])
}

function readCell(cell: Element, texts: string[]): Cell {
  const type = cell.getAttribute('t') ?? 'n'
  if (type === 'inlineStr') return textOf(cell)
  const value = all(cell, 'v')[0]?.textContent
  if (value === undefined || value === null || value === '') return undefined
  if (type === 's') return texts[Number(value)]
  if (type === 'str') return value
  const number = Number(value)
  return type === 'n' && Number.isFinite(number) ? number : undefined
}

function parse(xml: string): Document {
  const document = new DOMParser().parseFromString(xml, 'application/xml')
  if (document.querySelector('parsererror')) throw new BadFile('El archivo está dañado')
  return document
}

const all = (from: Document | Element, name: string) => [...from.getElementsByTagNameNS('*', name)]
const textOf = (element: Element) =>
  all(element, 't')
    .map(({ textContent }) => textContent)
    .join('')

const EPOCH = Date.UTC(1899, 11, 30)
const DAY_MS = 86_400_000

/** Excel guarda los días como la cantidad que pasó desde el 30 de diciembre de 1899. */
export function toDay(serial: Cell): Day | undefined {
  if (typeof serial !== 'number' || serial < 1 || serial > 100_000) return undefined
  const day = new Date(EPOCH + Math.floor(serial) * DAY_MS).toISOString().slice(0, 10)
  return isDay(day) ? day : undefined
}

export function toSerial(day: Day): number {
  return (Date.parse(`${day}T00:00:00Z`) - EPOCH) / DAY_MS
}
