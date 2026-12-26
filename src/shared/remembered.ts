import { useState } from 'react'

/** Lo que quedó abierto o elegido en cada pantalla. Vive en memoria: al cerrar Mango se olvida. */
const remembered = new Map<string, unknown>()

/** Como `useState`, pero al volver a la pantalla sigue igual. */
export function useRemembered<T>(key: string, initial: T): [T, (value: T) => void] {
  const [value, setValue] = useState(() =>
    remembered.has(key) ? (remembered.get(key) as T) : initial,
  )
  return [
    value,
    (next) => {
      remembered.set(key, next)
      setValue(next)
    },
  ]
}

export const forgetAll = () => remembered.clear()
