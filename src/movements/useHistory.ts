import { useEffect, useState } from 'react'
import { addMonths, monthOf, today } from '../shared/dates.ts'
import { downloadHistory, readHistory } from './store.ts'
import type { Past } from './suggest.ts'

/** El último año, para sugerir. Nadie lo espera: sin esto se puede cargar igual. */
export function useHistory(userId: string) {
  const [history, setHistory] = useState<Past[]>([])

  useEffect(() => {
    const from = `${addMonths(monthOf(today()), -11)}-01`
    const read = async () => setHistory(await readHistory(userId, from))
    // En un dispositivo nuevo hay que traerlo primero. Sin conexión, prueba la próxima vez.
    read()
      .then(() => downloadHistory(userId, from))
      .then((isNew) => (isNew ? read() : undefined))
      .catch(() => {})
  }, [userId])

  return history
}
