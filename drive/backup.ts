import { type Backup, SHEETS } from '../src/backup/backup.ts'
import { toSheets } from '../src/backup/write.ts'
import { type Day, today } from '../src/shared/dates.ts'
import { type Copy, sortCopies } from './copies.ts'
import { readBackupFrom } from './firestore.ts'
import { createSpreadsheet, toSpanish } from './spreadsheet.ts'

/*
 * El respaldo diario en Drive. Corre en la cuenta de quien administra Mango, aunque la app esté
 * cerrada, y copia solo sus datos. Cómo se instala: docs/respaldo-en-drive.md.
 */

const NAME = 'Mango · Respaldo'
const HOUR = 4
/** Perder menos que esto puede ser borrar a mano una lista corta. */
const SUDDEN_LOSS = 3

const titleOf = (day: Day) => `${NAME} ${day}`

const properties = () => PropertiesService.getScriptProperties()

function setting(name: string): string {
  const value = properties().getProperty(name)
  if (!value) throw new Error(`Falta ${name} en las propiedades del script.`)
  return value
}

function saved<Value>(name: string, usual: Value): Value {
  const value = properties().getProperty(name)
  return value ? JSON.parse(value) : usual
}

const save = (name: string, value: unknown) => properties().setProperty(name, JSON.stringify(value))

/** Se ejecuta una vez por día. Si falla, Google le avisa por correo a quien lo instaló. */
export function backUp(now = new Date()) {
  const day = today(now)
  const copies = saved<Copy[]>('COPIAS', [])
  const backup = readBackupFrom(setting('PROYECTO'), setting('USUARIO'))
  const counts = countAll(backup)
  checkLosses(saved('CANTIDADES', {}), counts)

  const folder = findFolder()
  const id = createSpreadsheet(titleOf(day), toSheets(backup, day))
  copies.push({ id, day })
  // Se anota enseguida: si algo de lo que sigue falla, la copia ya existe.
  save('COPIAS', copies)
  save('CANTIDADES', counts)
  Drive.Files.update({}, id, null, { addParents: folder, removeParents: 'root' })
  toSpanish(id)

  const { daily, expired } = sortCopies(copies)
  for (const copy of expired) discard(copy)
  save('COPIAS', daily)
  Logger.log(`Respaldo listo: ${titleOf(day)}`)
}

type Counts = Partial<Record<keyof Backup, number>>

const countAll = (backup: Backup): Counts =>
  Object.fromEntries(Object.entries(backup).map(([name, items]) => [name, items.length]))

/** Un error en Mango no debe llegar al respaldo sin que nadie se entere. */
function checkLosses(before: Counts, now: Counts) {
  const losses = (Object.keys(now) as (keyof Backup)[]).flatMap((name) => {
    const [had = 0, has = 0] = [before[name], now[name]]
    return has < had / 2 && had - has >= SUDDEN_LOSS ? `${SHEETS[name]}: de ${had} a ${has}` : []
  })
  if (losses.length === 0) return
  throw new Error(
    `Hay muchos menos datos que en el último respaldo, así que no se hizo uno nuevo (${losses.join(', ')}). Si es correcto, ejecutá "instalar" otra vez.`,
  )
}

/** La carpeta de las copias. La crea la primera vez, o si se borró. */
function findFolder(): string {
  const id = properties().getProperty('CARPETA')
  if (id && find(id)) return id
  const mimeType = 'application/vnd.google-apps.folder'
  const created = Drive.Files.create({ name: NAME, mimeType }).id
  properties().setProperty('CARPETA', created)
  return created
}

/** Un archivo del script, si sigue estando. */
function find(id: string) {
  try {
    const file = Drive.Files.get(id, { fields: 'id,name,trashed' })
    return file.trashed ? undefined : file
  } catch {
    return undefined
  }
}

/**
 * Manda a la papelera una copia vencida: Google la guarda ahí 30 días más. Si cambió de nombre, alguien
 * la quiso conservar.
 */
function discard({ id, day }: Copy) {
  if (find(id)?.name === titleOf(day)) Drive.Files.update({ trashed: true }, id, null)
}

/** Programa el respaldo diario y hace el primero. Se puede repetir: no lo duplica. */
export function install(functionName: string) {
  for (const trigger of ScriptApp.getProjectTriggers()) {
    if (trigger.getHandlerFunction() === functionName) ScriptApp.deleteTrigger(trigger)
  }
  save('CANTIDADES', {})
  backUp()
  ScriptApp.newTrigger(functionName).timeBased().everyDays(1).atHour(HOUR).create()
}
