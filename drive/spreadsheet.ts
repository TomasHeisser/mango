import { toSerial } from '../src/shared/serial.ts'
import type { OutCell, OutSheet } from '../src/xlsx/write.ts'
import type { GoogleCell, GoogleSheet } from './google.ts'

const PIXELS_PER_LETTER = 8
/** Lugar para seguir a mano. */
const SPARE_ROWS = 1000

/** Crea una planilla con todo adentro: si algo falla, no queda una a medio escribir. */
export function createSpreadsheet(title: string, sheets: OutSheet[]): string {
  const { spreadsheetId } = Sheets.Spreadsheets.create({
    // Las fórmulas se escriben con comas, que en una planilla en español separan los decimales.
    properties: { title, locale: 'en_US', timeZone: 'America/Argentina/Buenos_Aires' },
    sheets: sheets.map(toGoogle),
  })
  return spreadsheetId
}

/** Google adapta solo las fórmulas que ya están escritas. */
export function toSpanish(id: string) {
  const change = { properties: { locale: 'es_AR' }, fields: 'locale' }
  Sheets.Spreadsheets.batchUpdate({ requests: [{ updateSpreadsheetProperties: change }] }, id)
}

function toGoogle({ name, rows, widths }: OutSheet): GoogleSheet {
  return {
    properties: {
      title: name,
      gridProperties: {
        rowCount: rows.length + SPARE_ROWS,
        columnCount: Math.max(...rows.map((row) => row.length)),
        frozenRowCount: 1,
      },
    },
    data: [
      {
        rowData: rows.map((row, at) => ({
          // Un lugar vacío de la lista no existe para `map`.
          values: Array.from(row, (cell) => (at === 0 ? toTitle(cell) : toCell(cell))),
        })),
        columnMetadata: widths.map((letters) => ({ pixelSize: letters * PIXELS_PER_LETTER })),
      },
    ],
  }
}

const toTitle = (cell: OutCell): GoogleCell => ({
  ...toCell(cell),
  userEnteredFormat: { textFormat: { bold: true } },
})

function toCell(cell: OutCell): GoogleCell {
  if (cell === undefined || cell === '') return {}
  // `stringValue` es siempre texto: "1/24" no pasa a ser una fecha ni "=1+1" una fórmula.
  if (typeof cell === 'string') return { userEnteredValue: { stringValue: cell } }
  if (typeof cell === 'number') return { userEnteredValue: { numberValue: cell } }
  if ('day' in cell) return inFormat(toSerial(cell.day), 'DATE', 'dd/mm/yyyy')
  if ('month' in cell) return inFormat(toSerial(`${cell.month}-01`), 'DATE', 'mmm yyyy')
  const money = inFormat(cell.cents / 100, 'NUMBER', '#,##0.00')
  return 'formula' in cell
    ? { ...money, userEnteredValue: { formulaValue: `=${cell.formula}` } }
    : money
}

const inFormat = (numberValue: number, type: 'DATE' | 'NUMBER', pattern: string): GoogleCell => ({
  userEnteredValue: { numberValue },
  userEnteredFormat: { numberFormat: { type, pattern } },
})
