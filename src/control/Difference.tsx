import { Amount } from '../shared/Amount.tsx'

/** La diferencia con palabras: si falta o sobra se entiende sin mirar el signo. */
export function Difference({ cents }: { cents: number }) {
  if (cents === 0) return 'Coincide'
  return (
    <>
      {cents < 0 ? 'Faltan ' : 'Sobran '}
      <Amount cents={Math.abs(cents)} />
    </>
  )
}
