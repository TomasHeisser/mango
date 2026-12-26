import { useSearchParams } from 'react-router'
import type { Basis } from './spending.ts'
import { type Unit, unitOptions } from './units.ts'

/** Cambia un dato de la dirección y conserva los demás. */
export function useParam(name: string): [string | null, (value: string) => void] {
  const [params, setParams] = useSearchParams()
  const set = (value: string) =>
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        next.set(name, value)
        return next
      },
      { replace: true, preventScrollReset: true },
    )
  return [params.get(name), set]
}

export function useUnit(): [Unit, (unit: Unit) => void] {
  const [value, set] = useParam('en')
  return [unitOptions.find(([unit]) => unit === value)?.[0] ?? 'pesos', set]
}

/** Cuándo se cuenta una compra con crédito. */
export function useBasis(): [Basis, (basis: Basis) => void] {
  const [value, set] = useParam('por')
  return [value === 'bought' ? 'bought' : 'paid', set]
}
