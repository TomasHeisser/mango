// Lo que se usa de Google Apps Script. Los tipos oficiales sumarían una dependencia para esto solo.

export type Range = {
  setValues(values: (string | number)[][]): Range
  setNumberFormat(format: string): Range
  setFontWeight(weight: 'bold'): Range
}
export type GoogleSheet = {
  getName(): string
  clear(): void
  getMaxRows(): number
  getMaxColumns(): number
  insertRowsAfter(after: number, count: number): void
  insertColumnsAfter(after: number, count: number): void
  getRange(row: number, column: number, rows: number, columns: number): Range
  setFrozenRows(count: number): void
  setColumnWidth(column: number, pixels: number): void
}
export type Spreadsheet = {
  getId(): string
  getUrl(): string
  copy(name: string): Spreadsheet
  getSheetByName(name: string): GoogleSheet | null
  getSheets(): GoogleSheet[]
  insertSheet(name: string, index: number): GoogleSheet
  deleteSheet(sheet: GoogleSheet): void
  setSpreadsheetLocale(locale: string): void
}

type Trigger = { getHandlerFunction(): string }
type Schedule = {
  timeBased(): Schedule
  everyDays(count: number): Schedule
  atHour(hour: number): Schedule
  create(): Trigger
}

declare global {
  var SpreadsheetApp: {
    create(name: string): Spreadsheet
    openById(id: string): Spreadsheet
    flush(): void
  }
  var UrlFetchApp: {
    fetch(
      url: string,
      options: { headers: Record<string, string>; muteHttpExceptions: boolean },
    ): { getResponseCode(): number; getContentText(): string }
  }
  var ScriptApp: {
    getOAuthToken(): string
    getProjectTriggers(): Trigger[]
    deleteTrigger(trigger: Trigger): void
    newTrigger(functionName: string): Schedule
  }
  var PropertiesService: {
    getScriptProperties(): {
      getProperty(name: string): string | null
      setProperty(name: string, value: string): void
    }
  }
  var Logger: { log(text: string): void }
}
