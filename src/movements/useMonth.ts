import { useEffect, useState } from 'react'
import type { Month } from '../shared/dates.ts'
import { type SavedMovement, watchMonth } from './store.ts'

type Result = { month: Month; movements: SavedMovement[] | 'error' }

/** Los movimientos de un mes en vivo, `undefined` mientras cargan o `'error'` si no se pudieron leer. */
export function useMonth(userId: string, month: Month): SavedMovement[] | 'error' | undefined {
  const [result, setResult] = useState<Result>()

  useEffect(
    () =>
      watchMonth(
        userId,
        month,
        (movements) => setResult({ month, movements }),
        () => setResult({ month, movements: 'error' }),
      ),
    [userId, month],
  )

  // Al cambiar de mes, los movimientos del anterior no se muestran con el título del nuevo.
  return result?.month === month ? result.movements : undefined
}
