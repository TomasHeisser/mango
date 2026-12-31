import { type ChangeEvent, useState } from 'react'
import type { Backup } from '../backup/backup.ts'
import { isBackup, readBackup } from '../backup/read.ts'
import { useCategories } from '../categories/useCategories.ts'
import { CorrectCategories } from '../import/CorrectCategories.tsx'
import {
  findCorrections,
  findMissing,
  type History,
  isImported,
  readHistory,
} from '../import/history.ts'
import { ImportHistory } from '../import/ImportHistory.tsx'
import { Page } from '../navigation/Page.tsx'
import { Loading } from '../shared/Loading.tsx'
import { count } from '../shared/text.ts'
import { readWorkbook } from '../xlsx/read.ts'
import { BadFile } from '../xlsx/zip.ts'
import styles from './DataPage.module.css'
import { DownloadButton } from './DownloadButton.tsx'
import { remindDownload } from './lastDownload.ts'
import { RestoreBackup } from './RestoreBackup.tsx'
import { readMovementCategories } from './store.ts'

type Reading =
  | { step: 'waiting'; problem?: string }
  | { step: 'reading' }
  | { step: 'history'; history: History; saved: Map<string, string>; replacesAll: boolean }
  | { step: 'backup'; backup: Backup; current: number }
  | { step: 'errors'; errors: string[] }

/** Descargar todo, restaurarlo o importar la planilla histórica. */
export function DataPage({ userId }: { userId: string }) {
  const categories = useCategories(userId)
  const [reading, setReading] = useState<Reading>({ step: 'waiting' })
  const [reminder, setReminder] = useState(() => remindDownload(userId))

  async function open(event: ChangeEvent<HTMLInputElement>) {
    const { files } = event.target
    const file = files?.[0]
    if (!file) return
    setReading({ step: 'reading' })
    try {
      const sheets = await readWorkbook(new Uint8Array(await file.arrayBuffer()))
      if (isBackup(sheets)) {
        const { backup, errors } = readBackup(sheets)
        if (errors.length > 0) setReading({ step: 'errors', errors })
        else {
          const current = (await readMovementCategories(userId)).size
          setReading({ step: 'backup', backup, current })
        }
        return
      }
      const history = readHistory(sheets)
      if (history.errors.length > 0) setReading({ step: 'errors', errors: history.errors })
      else {
        const saved = await readMovementCategories(userId)
        // Si ya hay algo importado, primero se ofrece lo que no pisa nada.
        const replacesAll = ![...saved.keys()].some(isImported)
        setReading({ step: 'history', history, saved, replacesAll })
      }
    } catch (error) {
      const problem =
        error instanceof BadFile
          ? `${error.message}. Elegí un archivo .xlsx.`
          : 'No pudimos conectarnos. Para importar hace falta conexión.'
      setReading({ step: 'waiting', problem })
    }
  }

  const cancel = () => setReading({ step: 'waiting' })

  let content = <Loading />
  if (categories === 'error') {
    content = <p>No pudimos leer tus categorías. Cerrá Mango y volvé a abrirlo.</p>
  } else if (categories && reading.step === 'history') {
    const { history, saved } = reading
    const missing = findMissing(categories, history.equivalences)
    const available = [...categories, ...missing]
    content = !reading.replacesAll ? (
      <CorrectCategories
        userId={userId}
        corrections={findCorrections(history, available, saved)}
        missing={missing}
        onReplaceAll={() => setReading({ ...reading, replacesAll: true })}
        onCancel={cancel}
      />
    ) : (
      <ImportHistory
        userId={userId}
        categories={available}
        missing={missing}
        history={history}
        savedIds={[...saved.keys()]}
        onCancel={cancel}
      />
    )
  } else if (reading.step === 'backup') {
    const { backup, current } = reading
    content = <RestoreBackup userId={userId} backup={backup} current={current} onCancel={cancel} />
  } else if (reading.step === 'errors') {
    content = <Errors errors={reading.errors} onCancel={cancel} />
  } else if (categories) {
    const isReading = reading.step === 'reading'
    content = (
      <>
        <section className={styles.section}>
          <h2>Descargar todo</h2>
          <p className={styles.details}>
            Un Excel con todo lo que cargaste. Sirve para restaurar Mango, y para seguir a mano si
            algún día no podés usarlo.
          </p>
          <DownloadButton userId={userId} onDone={() => setReminder(remindDownload(userId))}>
            Descargar en Excel
          </DownloadButton>
          <p role="status" className={styles.details}>
            {reminder}
          </p>
        </section>
        <section className={styles.section}>
          <h2>Importar</h2>
          <p className={styles.details}>
            Elegí un respaldo de Mango, para restaurarlo, o una copia de tu planilla en formato
            .xlsx. Antes de guardar vas a ver qué cambia. El archivo se lee en tu dispositivo y no
            se modifica.
          </p>
          <label className={`${styles.file} pressable`}>
            {isReading ? 'Leyendo el archivo…' : 'Elegir archivo'}
            <input type="file" accept=".xlsx" onChange={open} disabled={isReading} />
          </label>
          <p className={styles.problem} role="alert">
            {reading.step === 'waiting' && reading.problem}
          </p>
        </section>
      </>
    )
  }

  return (
    <Page title="Datos" back="/ajustes">
      {content}
    </Page>
  )
}

const MAX_ERRORS = 10

function Errors({ errors, onCancel }: { errors: string[]; onCancel: () => void }) {
  return (
    <section className={styles.section}>
      <h2>No se puede importar</h2>
      <p>No se guardó nada. Corregí esto en tu copia y volvé a elegirla:</p>
      <ul>
        {errors.slice(0, MAX_ERRORS).map((error) => (
          <li key={error}>{error}</li>
        ))}
      </ul>
      {errors.length > MAX_ERRORS && (
        <p>Y {count(errors.length - MAX_ERRORS, 'error más', 'errores más')}.</p>
      )}
      <button type="button" className={styles.cancel} onClick={onCancel}>
        Elegir otro archivo
      </button>
    </section>
  )
}
