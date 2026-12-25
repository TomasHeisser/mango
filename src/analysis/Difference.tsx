import { Amount } from '../shared/Amount.tsx'
import type { Currency } from '../shared/money.ts'

type DifferenceProps = {
  cents: number
  currency: Currency
  /** Contra qué, como `que en noviembre`. */
  to: string
}

/** Cuánto más o menos que otra cosa. */
export function Difference({ cents, currency, to }: DifferenceProps) {
  if (cents === 0) return <>Lo mismo {to}</>
  return (
    <>
      <Amount cents={Math.abs(cents)} currency={currency} /> {cents > 0 ? 'más' : 'menos'} {to}
    </>
  )
}
