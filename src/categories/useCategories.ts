import { useEffect, useState } from 'react'
import type { Category } from './category.ts'
import { watchCategories } from './store.ts'

/** Las categorías en vivo, `undefined` mientras cargan o `'error'` si no se pudieron leer. */
export function useCategories(userId: string): Category[] | 'error' | undefined {
  const [categories, setCategories] = useState<Category[] | 'error'>()

  useEffect(() => watchCategories(userId, setCategories, () => setCategories('error')), [userId])

  return categories
}
