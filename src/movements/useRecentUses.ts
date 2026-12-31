import { useEffect, useState } from 'react'
import { startOfRecent } from '../shared/dates.ts'
import { countUses } from './store.ts'

/** Las categorías que se usaron en los últimos meses. */
export function useRecentUses(userId: string) {
  const [uses, setUses] = useState<Map<string, number>>()

  // Se calcula una sola vez al abrir: los botones no cambian de lugar mientras se está por tocar uno.
  useEffect(() => {
    countUses(userId, startOfRecent()).then(setUses, () => setUses(new Map()))
  }, [userId])

  return uses
}
