import { useEffect, useState } from 'react'
import { type SavedMovement, watchSince } from '../movements/store.ts'
import type { SavedDebt } from '../people/debts.ts'
import { useDebts } from '../people/usePeople.ts'
import { addMonths, type Day, type Month, today } from '../shared/dates.ts'
import { useWatched } from '../shared/useWatched.ts'
import {
  type Check,
  currentMonth,
  lastClosing,
  type Matched,
  type SavedClosing,
} from './closing.ts'
import { watchCheck, watchMatched } from './store.ts'
import { useClosings } from './useClosings.ts'

export type Control = {
  closings: SavedClosing[]
  debts: SavedDebt[]
  /** Los de los meses que siguen abiertos, que son los que cambian la cuenta. */
  movements: SavedMovement[]
  /** El primer mes abierto: es el que se controla y se cierra. */
  month: Month
  check: Check | null
  /** Sin este dato todavía está cargando. No frena la pantalla. */
  matched?: Matched | null
}

/** Todo lo que hace falta para la cuenta central, en vivo. */
export function useControl(userId: string): Control | 'error' | undefined {
  const closings = useClosings(userId)
  const debts = useDebts(userId)
  const check = useWatched(watchCheck, userId)
  const matched = useWatched(watchMatched, userId)
  const [movements, setMovements] = useState<{ from: Day; all: SavedMovement[] | 'error' }>()

  const last = Array.isArray(closings) ? lastClosing(closings) : undefined
  const from = Array.isArray(closings) ? (last ? `${addMonths(last.id, 1)}-01` : '') : undefined
  useEffect(() => {
    if (from === undefined) return
    return watchSince(
      userId,
      from,
      (all) => setMovements({ from, all }),
      () => setMovements({ from, all: 'error' }),
    )
  }, [userId, from])

  if ([closings, debts, check, movements?.all].includes('error')) return 'error'
  if (
    !Array.isArray(closings) ||
    !Array.isArray(debts) ||
    check === undefined ||
    check === 'error' ||
    // Al cerrar un mes, hasta que llegan los del siguiente no alcanza con los anteriores.
    movements?.from !== from ||
    !Array.isArray(movements?.all)
  ) {
    return undefined
  }
  const { all } = movements
  const month = currentMonth(closings, all, today())
  return {
    closings,
    debts,
    check,
    movements: all,
    month,
    ...(matched !== undefined && matched !== 'error' && { matched }),
  }
}
