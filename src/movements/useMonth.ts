import { useEffect, useState } from 'react'
import type { Month } from '../shared/dates.ts'
import { type SavedMovement, watchMonth } from './store.ts'

/**
 * `undefined` mientras cargan, `'error'` si no se pudieron leer y `'offline'` si no hay ninguno en
 * el dispositivo pero podría haberlos en el servidor.
 */
export type MonthMovements = SavedMovement[] | 'error' | 'offline' | undefined

type Result = { month: Month; movements: MonthMovements }

/** Los movimientos de un mes, en vivo. */
export function useMonth(userId: string, month: Month): MonthMovements {
  const [result, setResult] = useState<Result>()

  useEffect(
    () =>
      watchMonth(
        userId,
        month,
        (movements, fromServer) =>
          setResult({
            month,
            movements: movements.length > 0 || fromServer ? movements : 'offline',
          }),
        () => setResult({ month, movements: 'error' }),
      ),
    [userId, month],
  )

  // Al cambiar de mes, los movimientos del anterior no se muestran con el título del nuevo.
  return result?.month === month ? result.movements : undefined
}
