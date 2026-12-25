import { toSerial } from '../src/shared/serial.ts'
import type { OutCell, OutSheet } from '../src/xlsx/write.ts'
import type { GoogleSheet, Spreadsheet } from './google.ts'

const PIXELS_PER_LETTER = 8

/** Reemplaza el contenido de la planilla. Las fórmulas siguen funcionando si después se edita a mano. */
export function writeSpreadsheet(file: Spreadsheet, sheets: OutSheet[]) {
  // Las fórmulas se escriben con comas. En una planilla en español se separan con punto y coma, y
  // Google las convierte solo si se cambia el idioma después de escribirlas.
  file.setSpreadsheetLocale('en_US')
  // Primero todas las hojas: las fórmulas de una nombran a las otras.
  const targets = sheets.map(
    ({ name }, index) => file.getSheetByName(name) ?? file.insertSheet(name, index),
  )
  sheets.forEach((sheet, index) => {
    writeSheet(targets[index] as GoogleSheet, sheet)
  })
  // La hoja vacía con la que nace una planilla.
  for (const sheet of file.getSheets()) {
    if (!sheets.some(({ name }) => name === sheet.getName())) file.deleteSheet(sheet)
  }
  SpreadsheetApp.flush()
  file.setSpreadsheetLocale('es_AR')
}

function writeSheet(target: GoogleSheet, { rows, widths }: OutSheet) {
  const height = rows.length
  const width = Math.max(...rows.map((row) => row.length))
  target.clear()
  if (target.getMaxRows() < height) {
    target.insertRowsAfter(target.getMaxRows(), height - target.getMaxRows())
  }
  if (target.getMaxColumns() < width) {
    target.insertColumnsAfter(target.getMaxColumns(), width - target.getMaxColumns())
  }
  target
    .getRange(1, 1, height, width)
    .setValues(rows.map((row) => Array.from({ length: width }, (_, at) => toValue(row[at]))))
  target.getRange(1, 1, 1, width).setFontWeight('bold')
  target.setFrozenRows(1)
  widths.forEach((letters, at) => {
    target.setColumnWidth(at + 1, letters * PIXELS_PER_LETTER)
    // Cada columna tiene un solo tipo de dato: alcanza con mirar el primero.
    const sample = rows.slice(1).find((row) => row[at] !== undefined)?.[at]
    const format = formatOf(sample)
    if (format && height > 1) target.getRange(2, at + 1, height - 1, 1).setNumberFormat(format)
  })
}

function toValue(cell: OutCell): string | number {
  if (cell === undefined || cell === '') return ''
  // El apóstrofo no se ve: evita que "1/24" pase a ser una fecha o que "=1+1" sea una fórmula.
  if (typeof cell === 'string') return `'${cell}`
  if (typeof cell === 'number') return cell
  if ('formula' in cell) return `=${cell.formula}`
  if ('day' in cell) return toSerial(cell.day)
  if ('month' in cell) return toSerial(`${cell.month}-01`)
  return cell.cents / 100
}

function formatOf(cell: OutCell): string | undefined {
  if (typeof cell !== 'object') return undefined
  if ('day' in cell) return 'dd/mm/yyyy'
  if ('month' in cell) return 'mmm yyyy'
  return '#,##0.00'
}
