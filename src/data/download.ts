import { toSheets } from '../backup/write.ts'
import { today } from '../shared/dates.ts'
import { writeWorkbook } from '../xlsx/write.ts'
import { readBackupData } from './store.ts'

const TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

/** Descarga todos los datos en Excel. Devuelve si se llegó a guardar: en el teléfono se puede cancelar. */
export async function downloadBackup(userId: string): Promise<boolean> {
  const sheets = toSheets(await readBackupData(userId), today())
  const file = new File([await writeWorkbook(sheets)], `Mango ${today()}.xlsx`, { type: TYPE })

  // En el teléfono, compartir permite elegir dónde guardarlo. En la computadora alcanza con bajarlo.
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
      return true
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return false
      // Si el navegador no lo permitió, se descarga.
    }
  }

  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = file.name
  link.click()
  // Un rato después, porque la descarga empieza cuando el navegador puede.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
  return true
}
