import { useEffect, useState } from 'react'
import type { SavedDebt } from '../people/debts.ts'
import type { SplitValues } from '../people/split.ts'
import type { SavedRecurring } from '../recurring/recurring.ts'
import { splitFromText } from '../recurring/savedSplit.ts'
import type { Month } from '../shared/dates.ts'
import { guessSplit, usualSplit } from './pastSplit.ts'
import { findMovement } from './store.ts'

/**
 * Con quiénes se divide cada fijo: lo que tiene guardado o, si nunca se eligió, lo de la última vez.
 * Es una propuesta: se cambia al pagarlo.
 */
export function useUsualSplits(
  userId: string,
  month: Month,
  recurring: SavedRecurring[],
  debts: SavedDebt[],
) {
  const [known, setKnown] = useState(new Map<string, SplitValues | undefined>())

  useEffect(() => {
    let isCurrent = true
    // Solo se consultan los que no lo tienen guardado y alguna vez se dividieron.
    const divided = recurring.filter(
      (source) => source.split === undefined && guessSplit(source, month, debts),
    )
    for (const source of divided) {
      usualSplit(source, month, debts, (id) => findMovement(userId, id)).then(
        (split) => isCurrent && setKnown((all) => new Map(all).set(source.id, split)),
        // Sin conexión puede no estar: queda la propuesta inicial.
        () => {},
      )
    }
    return () => {
      isCurrent = false
    }
  }, [userId, month, recurring, debts])

  return (source: SavedRecurring | undefined): SplitValues | undefined => {
    if (!source) return undefined
    if (source.split !== undefined) return splitFromText(source.split)
    return known.has(source.id) ? known.get(source.id) : guessSplit(source, month, debts)
  }
}
