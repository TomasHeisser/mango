import { Amount } from '../shared/Amount.tsx'

/** La diferencia con palabras: si falta o sobra se entiende sin mirar el signo. */
export function Difference({ cents, isInline }: { cents: number; isInline?: boolean }) {
  if (cents === 0) return 'Coincide'
  const verb = cents < 0 ? 'Faltan ' : 'Sobran '
  return (
    <>
      {isInline ? verb.toLowerCase() : verb}
      <Amount cents={Math.abs(cents)} />
    </>
  )
}
