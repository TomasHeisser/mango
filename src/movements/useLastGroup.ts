import { useEffect, useState } from 'react'
import type { SavedDebt } from '../people/debts.ts'
import type { SplitValues } from '../people/split.ts'
import { lastGroupId, sameGroup } from './pastSplit.ts'
import { findMovement } from './store.ts'

/** El último grupo con el que se dividió un gasto, para repetirlo sin elegir a cada persona. */
export function useLastGroup(userId: string, debts: SavedDebt[]): SplitValues | undefined {
  const [group, setGroup] = useState<SplitValues>()

  useEffect(() => {
    let isCurrent = true
    const id = lastGroupId(debts)
    if (id) {
      findMovement(userId, id).then(
        (saved) => isCurrent && setGroup(saved && sameGroup(saved, debts)),
        // Sin conexión puede no estar: se elige a cada persona, como siempre.
        () => {},
      )
    }
    return () => {
      isCurrent = false
    }
  }, [userId, debts])

  return group
}
