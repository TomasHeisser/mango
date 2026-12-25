import { useEffect, useState } from 'react'
import { isNewHere, rememberStart } from './store.ts'

/** Si hay que mostrar el primer uso, o `undefined` mientras se averigua, y cómo terminarlo. */
export function useFirstUse(userId: string): [isNew: boolean | undefined, finish: () => void] {
  const [isNew, setIsNew] = useState<boolean>()

  useEffect(() => {
    isNewHere(userId).then(setIsNew, () => setIsNew(false))
  }, [userId])

  function finish() {
    rememberStart(userId)
    setIsNew(false)
  }

  return [isNew, finish]
}
