import { useEffect, useState } from 'react'

/** Una función que sigue algo en vivo y devuelve cómo dejar de seguirlo. */
type Watch<Value> = (
  userId: string,
  onChange: (value: Value) => void,
  onError: () => void,
) => () => void

/** Algo que se sigue en vivo: `undefined` mientras carga o `'error'` si no se pudo leer. */
export function useWatched<Value>(
  watch: Watch<Value>,
  userId: string,
): Value | 'error' | undefined {
  const [value, setValue] = useState<Value | 'error'>()

  useEffect(
    () =>
      watch(
        userId,
        (next) => setValue(() => next),
        () => setValue('error'),
      ),
    [watch, userId],
  )

  return value
}
