import type { Day, Month } from '../shared/dates.ts'
import { toSerial } from '../shared/serial.ts'

import { writeZip } from './zip-write.ts'

/** Un texto se guarda siempre como texto: nunca se interpreta como fórmula. */
export type OutCell =
  | string
  | number
  | undefined
  | { day: Day }
  | { month: Month }
  | { cents: number }
  /** Con el resultado ya calculado, para las vistas previas que no hacen cuentas. */
  | { formula: string; cents: number }

export type OutSheet = {
  name: string
  /** La primera fila es el título de cada columna. */
  rows: OutCell[][]
  /** El ancho de cada columna, en letras. */
  widths: number[]
  /** Las opciones de una columna, para elegirlas de una lista: textos, o un rango de otra hoja. */
  choices?: Record<number, string[] | string>
}

const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const RELATIONS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
const SHEET = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n'
const LAST_ROW = 1_048_576

// El lugar de cada uno en `cellXfs`.
const STYLES = { text: 0, title: 1, day: 2, month: 3, money: 4 }
const styles = `${XML}<styleSheet xmlns="${MAIN}"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="mmm\\ yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>`

export function writeWorkbook(sheets: OutSheet[]): Promise<Uint8Array<ArrayBuffer>> {
  const each = (write: (sheet: OutSheet, number: number) => string) =>
    sheets.map((sheet, index) => write(sheet, index + 1)).join('')
  const stylesId = sheets.length + 1

  return writeZip([
    [
      '[Content_Types].xml',
      `${XML}<Types xmlns="${PACKAGE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${SHEET}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${SHEET}.styles+xml"/>${each((_, n) => `<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="${SHEET}.worksheet+xml"/>`)}</Types>`,
    ],
    [
      '_rels/.rels',
      `${XML}<Relationships xmlns="${PACKAGE}/relationships"><Relationship Id="rId1" Type="${RELATIONS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    ],
    [
      'xl/workbook.xml',
      `${XML}<workbook xmlns="${MAIN}" xmlns:r="${RELATIONS}"><sheets>${each(({ name }, n) => `<sheet name="${escapeXml(name)}" sheetId="${n}" r:id="rId${n}"/>`)}</sheets><calcPr calcId="0" fullCalcOnLoad="1"/></workbook>`,
    ],
    [
      'xl/_rels/workbook.xml.rels',
      `${XML}<Relationships xmlns="${PACKAGE}/relationships">${each((_, n) => `<Relationship Id="rId${n}" Type="${RELATIONS}/worksheet" Target="worksheets/sheet${n}.xml"/>`)}<Relationship Id="rId${stylesId}" Type="${RELATIONS}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', styles],
    ...sheets.map((sheet, index): [string, string] => [
      `xl/worksheets/sheet${index + 1}.xml`,
      writeSheet(sheet),
    ]),
  ])
}

function writeSheet({ rows, widths, choices = {} }: OutSheet): string {
  const columns = widths
    .map((width, at) => `<col min="${at + 1}" max="${at + 1}" width="${width}" customWidth="1"/>`)
    .join('')
  const data = rows
    .map((cells, row) => {
      const written = cells.map((cell, column) => writeCell(cell, columnName(column), row + 1))
      return `<row r="${row + 1}">${written.join('')}</row>`
    })
    .join('')
  const lists = Object.entries(choices).map(([column, options]) => {
    const name = columnName(Number(column))
    const source = typeof options === 'string' ? options : `"${options.join(',')}"`
    return `<dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${name}2:${name}${LAST_ROW}"><formula1>${escapeXml(source)}</formula1></dataValidation>`
  })
  const validations =
    lists.length > 0
      ? `<dataValidations count="${lists.length}">${lists.join('')}</dataValidations>`
      : ''
  // La primera fila queda fija al bajar.
  return `${XML}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns}</cols><sheetData>${data}</sheetData>${validations}</worksheet>`
}

function writeCell(cell: OutCell, column: string, row: number): string {
  if (cell === undefined || cell === '') return ''
  const at = `r="${column}${row}"`
  if (typeof cell === 'string') {
    const style = row === 1 ? STYLES.title : STYLES.text
    return `<c ${at} s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(cell)}</t></is></c>`
  }
  if (typeof cell === 'number') return `<c ${at}><v>${cell}</v></c>`
  if ('day' in cell) return `<c ${at} s="${STYLES.day}"><v>${toSerial(cell.day)}</v></c>`
  if ('month' in cell) {
    return `<c ${at} s="${STYLES.month}"><v>${toSerial(`${cell.month}-01`)}</v></c>`
  }
  const formula = 'formula' in cell ? `<f>${escapeXml(cell.formula)}</f>` : ''
  return `<c ${at} s="${STYLES.money}">${formula}<v>${cell.cents / 100}</v></c>`
}

/** La letra de una columna, contando desde cero: 0 es A y 26 es AA. */
export function columnName(index: number): string {
  const letter = String.fromCharCode(65 + (index % 26))
  return index < 26 ? letter : columnName(Math.floor(index / 26) - 1) + letter
}

// Los caracteres de control no se pueden escribir en un XML, ni siquiera codificados.
const INVALID = /[^\t\n\r\u{20}-\u{D7FF}\u{E000}-\u{FFFD}\u{10000}-\u{10FFFF}]/gu

const escapeXml = (text: string) =>
  text
    .replace(INVALID, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\r', '&#13;')
