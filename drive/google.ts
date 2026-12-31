// Lo que se usa de Google Apps Script. Los tipos oficiales sumarían una dependencia para esto solo.

type Format = { numberFormat?: { type: 'DATE' | 'NUMBER'; pattern: string }; textFormat?: object }
export type GoogleCell = {
  userEnteredValue?: { stringValue: string } | { numberValue: number } | { formulaValue: string }
  userEnteredFormat?: Format
}
export type GoogleSheet = {
  properties: {
    title: string
    gridProperties: { rowCount: number; columnCount: number; frozenRowCount: number }
  }
  data: { rowData: { values: GoogleCell[] }[]; columnMetadata: { pixelSize: number }[] }[]
}
export type NewSpreadsheet = {
  properties: { title: string; locale: string; timeZone: string }
  sheets: GoogleSheet[]
}
type File = { id: string; name: string; trashed: boolean }

type Trigger = { getHandlerFunction(): string }
type Schedule = {
  timeBased(): Schedule
  everyDays(count: number): Schedule
  atHour(hour: number): Schedule
  create(): Trigger
}

declare global {
  // Con el permiso `drive.file`, estos dos servicios alcanzan solo los archivos que creó el script.
  var Sheets: {
    Spreadsheets: {
      create(file: NewSpreadsheet): { spreadsheetId: string }
      batchUpdate(changes: { requests: object[] }, id: string): void
    }
  }
  var Drive: {
    Files: {
      create(file: { name: string; mimeType: string }): { id: string }
      get(id: string, options: { fields: string }): File
      update(
        changes: { trashed?: boolean },
        id: string,
        media: null,
        options?: { addParents: string; removeParents: string },
      ): void
    }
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
