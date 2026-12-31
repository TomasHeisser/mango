import { useState } from 'react'
import { showNotice } from '../shared/notices.ts'
import styles from './DataPage.module.css'
import { downloadBackup } from './download.ts'
import { rememberDownload } from './lastDownload.ts'

type DownloadButtonProps = { userId: string; children: string; onDone?: () => void }

export function DownloadButton({ userId, children, onDone }: DownloadButtonProps) {
  const [isWorking, setIsWorking] = useState(false)

  async function download() {
    setIsWorking(true)
    try {
      if (await downloadBackup(userId)) {
        rememberDownload(userId)
        onDone?.()
      }
    } catch {
      showNotice({
        text: 'No pudimos preparar el archivo. Revisá tu conexión y volvé a intentarlo.',
        isError: true,
      })
    }
    setIsWorking(false)
  }

  return (
    <button type="button" className={styles.download} onClick={download} disabled={isWorking}>
      {isWorking ? 'Preparando el archivo…' : children}
    </button>
  )
}
