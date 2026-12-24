import { useEffect, useState } from 'react'
import type { Month } from '../shared/dates.ts'
import { type SavedMovement, watchMonth } from './store.ts'

/**
 * `undefined` mientras cargan, `'error'` si no se pudieron leer y `'offline'` si no hay ninguno en
 * el dispositivo pero podría haberlos en el servidor.
 */
export type MonthMovements = SavedMovement[] | 'error' | 'offline' | undefined

type Result = { month: Month; movements: MonthMovements }

/** Lo que suele tardar en leerse un mes del dispositivo, con margen. */
const PATIENCE_MS = 150

/**
 * Los movimientos de un mes, en vivo. Al cambiar de mes sigue devolviendo el anterior, con su
 * nombre, hasta tener el nuevo: si no, la pantalla quedaría vacía por un instante.
 */
export function useMonth(userId: string, month: Month): Result {
  const [result, setResult] = useState<Result>()
  const [late, setLate] = useState<Month>()

  useEffect(() => {
    const timer = setTimeout(() => setLate(month), PATIENCE_MS)
    const stop = watchMonth(
      userId,
      month,
      (movements, fromServer) =>
        setResult({
          month,
          movements: movements.length > 0 || fromServer ? movements : 'offline',
        }),
      () => setResult({ month, movements: 'error' }),
    )
    return () => {
      clearTimeout(timer)
      stop()
    }
  }, [userId, month])

  if (result && (result.month === month || late !== month)) return result
  return { month, movements: undefined }
}
