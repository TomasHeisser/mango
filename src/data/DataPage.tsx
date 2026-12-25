import { type ChangeEvent, useState } from 'react'
import { useCategories } from '../categories/useCategories.ts'
import { type History, readHistory } from '../import/history.ts'
import { ImportHistory } from '../import/ImportHistory.tsx'
import { Page } from '../navigation/Page.tsx'
import { readWorkbook } from '../xlsx/read.ts'
import { BadFile } from '../xlsx/zip.ts'
import styles from './DataPage.module.css'
import { readMovementIds } from './store.ts'

type Reading =
  | { step: 'waiting'; problem?: string }
  | { step: 'reading' }
  | { step: 'history'; history: History; savedIds: string[] }

/** Traer los datos de afuera. */
export function DataPage({ userId }: { userId: string }) {
  const categories = useCategories(userId)
  const [reading, setReading] = useState<Reading>({ step: 'waiting' })

  async function open(event: ChangeEvent<HTMLInputElement>) {
    const { files } = event.target
    const file = files?.[0]
    if (!file) return
    setReading({ step: 'reading' })
    try {
      const sheets = await readWorkbook(new Uint8Array(await file.arrayBuffer()))
      const history = readHistory(sheets)
      const savedIds = await readMovementIds(userId)
      setReading({ step: 'history', history, savedIds })
    } catch (error) {
      const problem =
        error instanceof BadFile
          ? `${error.message}. Elegí un archivo .xlsx.`
          : 'No pudimos conectarnos. Para importar hace falta conexión.'
      setReading({ step: 'waiting', problem })
    }
  }

  let content = null
  if (categories === 'error') {
    content = <p>No pudimos leer tus categorías. Cerrá Mango y volvé a abrirlo.</p>
  } else if (categories && reading.step === 'history') {
    content = (
      <ImportHistory
        userId={userId}
        categories={categories}
        history={reading.history}
        savedIds={reading.savedIds}
        onCancel={() => setReading({ step: 'waiting' })}
      />
    )
  } else if (categories) {
    const isReading = reading.step === 'reading'
    content = (
      <section className={styles.section}>
        <h2>Importar</h2>
        <p className={styles.details}>
          Elegí una copia de tu planilla en formato .xlsx. Antes de guardar vas a ver qué se
          importa. El archivo se lee en tu dispositivo y no se modifica.
        </p>
        <label className={`${styles.file} pressable`}>
          {isReading ? 'Leyendo el archivo…' : 'Elegir archivo'}
          <input type="file" accept=".xlsx" onChange={open} disabled={isReading} />
        </label>
        <p className={styles.problem} role="alert">
          {reading.step === 'waiting' && reading.problem}
        </p>
      </section>
    )
  }

  return (
    <Page title="Tus datos" back="/ajustes">
      {content}
    </Page>
  )
}
