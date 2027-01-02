import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Backup } from '../backup/backup.ts'
import { showNotice } from '../shared/notices.ts'
import { count } from '../shared/text.ts'
import styles from './DataPage.module.css'
import { DownloadButton } from './DownloadButton.tsx'
import { CannotRestore, restoreBackup } from './store.ts'

type RestoreBackupProps = {
  userId: string
  backup: Backup
  /** Cuántos movimientos hay hoy en Mango. */
  current: number
  onCancel: () => void
}

/** Reemplaza todo lo que hay en Mango. Antes hay que descargar lo actual, para poder volver atrás. */
export function RestoreBackup({ userId, backup, current, onCancel }: RestoreBackupProps) {
  const [isSafe, setIsSafe] = useState(current === 0)
  const [isSaving, setIsSaving] = useState(false)
  const navigate = useNavigate()
  const { movements, categories, recurring } = backup

  async function restore() {
    setIsSaving(true)
    try {
      await restoreBackup(userId, backup)
      showNotice({ text: 'Tus datos quedaron como en el respaldo' })
      navigate('/')
    } catch (error) {
      setIsSaving(false)
      const text =
        error instanceof CannotRestore
          ? error.message
          : 'No se terminó de restaurar. Volvé a intentarlo.'
      showNotice({ text, isError: true })
    }
  }

  return (
    <section className={styles.section}>
      <h2>Restaurar un respaldo</h2>
      <p>
        Tiene {count(movements.length, 'movimiento', 'movimientos')},{' '}
        {count(categories.length, 'categoría', 'categorías')} y{' '}
        {count(recurring.length, 'fijo', 'fijos')}.
      </p>
      {current > 0 && (
        <>
          <p>
            <strong>Reemplaza todo lo que hay en Mango</strong>, incluidos{' '}
            {count(current, 'movimiento', 'movimientos')}. No se puede deshacer: descargá primero lo
            actual.
          </p>
          <DownloadButton userId={userId} onDone={() => setIsSafe(true)}>
            Descargar lo actual
          </DownloadButton>
        </>
      )}
      <button
        type="button"
        className={styles.main}
        onClick={restore}
        disabled={!isSafe || isSaving}
      >
        {isSaving ? 'Restaurando…' : current > 0 ? 'Reemplazar todo' : 'Restaurar'}
      </button>
      <button type="button" className={styles.cancel} onClick={onCancel} disabled={isSaving}>
        Cancelar
      </button>
    </section>
  )
}
