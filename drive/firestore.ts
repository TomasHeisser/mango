import type { Backup } from '../src/backup/backup.ts'

type Value =
  | { stringValue: string }
  | { integerValue: string }
  | { booleanValue: boolean }
  | { nullValue: null }
  | { timestampValue: string }
  | { arrayValue: { values?: Value[] } }
type Reply = {
  documents?: { name: string; fields: Record<string, Value> }[]
  nextPageToken?: string
}

function toPlain(value: Value): unknown {
  if ('integerValue' in value) return Number(value.integerValue)
  if ('timestampValue' in value) return Date.parse(value.timestampValue)
  // Una lista vacía llega sin sus valores.
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(toPlain)
  return Object.values(value)[0]
}

/** Todos los documentos de una colección de la persona, con los permisos de quien instaló el script. */
function readAll(project: string, userId: string, name: keyof Backup) {
  const url = `https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/users/${userId}/${name}?pageSize=300`
  const headers = {
    Authorization: `Bearer ${ScriptApp.getOAuthToken()}`,
    // Usa el cupo de Mango: el proyecto propio del script no tiene Firestore.
    'x-goog-user-project': project,
  }
  const found: Record<string, unknown>[] = []
  let page = ''
  do {
    const response = UrlFetchApp.fetch(`${url}${page}`, { headers, muteHttpExceptions: true })
    // Sin el contenido: los registros no deben incluir datos.
    if (response.getResponseCode() !== 200) {
      throw new Error(`Firestore respondió ${response.getResponseCode()} al leer ${name}.`)
    }
    const { documents = [], nextPageToken }: Reply = JSON.parse(response.getContentText())
    for (const { name: path, fields } of documents) {
      const plain = Object.entries(fields).map(([key, value]) => [key, toPlain(value)])
      found.push({ ...Object.fromEntries(plain), id: path.split('/').pop() })
    }
    page = nextPageToken ? `&pageToken=${encodeURIComponent(nextPageToken)}` : ''
  } while (page)
  return found
}

export function readBackupFrom(project: string, userId: string): Backup {
  return {
    movements: readAll(project, userId, 'movements'),
    categories: readAll(project, userId, 'categories'),
    recurring: readAll(project, userId, 'recurring'),
    closings: readAll(project, userId, 'closings'),
    people: readAll(project, userId, 'people'),
    debts: readAll(project, userId, 'debts'),
    plans: readAll(project, userId, 'plans'),
    dollars: readAll(project, userId, 'dollars'),
    tags: readAll(project, userId, 'tags'),
  } as Backup
}
