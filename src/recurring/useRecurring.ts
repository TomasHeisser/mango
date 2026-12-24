import { useEffect, useState } from 'react'
import type { SavedRecurring } from './recurring.ts'
import { watchRecurring } from './store.ts'

/** Los fijos en vivo, `undefined` mientras cargan o `'error'` si no se pudieron leer. */
export function useRecurring(userId: string): SavedRecurring[] | 'error' | undefined {
  const [recurring, setRecurring] = useState<SavedRecurring[] | 'error'>()

  useEffect(() => watchRecurring(userId, setRecurring, () => setRecurring('error')), [userId])

  return recurring
}
