import { toSheets } from '../src/backup/write.ts'
import { today } from '../src/shared/dates.ts'
import { readBackupFrom } from './firestore.ts'
import { writeSpreadsheet } from './spreadsheet.ts'

/*
 * El respaldo diario en Drive. Corre en la cuenta de quien administra Mango, aunque la app esté
 * cerrada. Cómo se instala: docs/respaldo-en-drive.md.
 */

const NAME = 'Mango · Respaldo'
const HOUR = 4

function setting(name: string): string {
  const value = PropertiesService.getScriptProperties().getProperty(name)
  if (!value) throw new Error(`Falta ${name} en las propiedades del script.`)
  return value
}

/** Se ejecuta una vez por día. Si falla, Google le avisa por correo a quien lo instaló. */
export function backUp(now = new Date()) {
  const settings = PropertiesService.getScriptProperties()
  const backup = readBackupFrom(setting('PROYECTO'), setting('USUARIO'))

  // Un error en Mango no debe llegar al respaldo: justo ahí es cuando hace falta el anterior.
  const count = backup.movements.length
  const previous = Number(settings.getProperty('MOVIMIENTOS') ?? 0)
  if (count === 0 || count < previous / 2) {
    throw new Error(
      'Hay muchos menos movimientos que en el último respaldo, así que no se reemplazó. Si es correcto, ejecutá "instalar" otra vez.',
    )
  }

  const id = settings.getProperty('PLANILLA')
  const file = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.create(NAME)
  settings.setProperty('PLANILLA', file.getId())

  // La primera vez de cada mes guarda cómo estaba, antes de actualizarla.
  const month = today(now).slice(0, 7)
  if (id && settings.getProperty('MES') !== month) file.copy(`${NAME} hasta ${month}`)
  settings.setProperty('MES', month)

  writeSpreadsheet(file, toSheets(backup, today(now)))
  settings.setProperty('MOVIMIENTOS', String(count))
  Logger.log(`Respaldo listo: ${file.getUrl()}`)
}

/** Programa el respaldo diario y hace el primero. Se puede repetir: no lo duplica. */
export function install(functionName: string) {
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if (trigger.getHandlerFunction() === functionName) ScriptApp.deleteTrigger(trigger)
  }
  PropertiesService.getScriptProperties().setProperty('MOVIMIENTOS', '0')
  backUp()
  ScriptApp.newTrigger(functionName).timeBased().everyDays(1).atHour(HOUR).create()
}
