/** Cuánto le toca a cada uno, en centavos. */
export type Split = { mine: number; others: number[] }

/**
 * Divide en partes iguales entre las demás personas y yo. Los centavos que sobran quedan en mi
 * parte: a todos los demás les toca lo mismo.
 */
export function splitEvenly(total: number, others: number): Split {
  const each = Math.floor(total / (others + 1))
  return { mine: total - each * others, others: Array.from({ length: others }, () => each) }
}

/** Con montos a mano se escribe lo de los demás, y lo que falta para el total es mi parte. */
export function splitByHand(total: number, others: number[]): Split {
  return { mine: total - others.reduce((sum, cents) => sum + cents, 0), others }
}

/** Qué falta corregir, si falta algo. Mi parte puede ser cero: pagué algo que era todo de otros. */
export function findSplitProblem({ mine, others }: Split): string | undefined {
  if (others.length === 0) return 'Elegí con quién lo compartís'
  if (others.some((cents) => cents <= 0)) return 'Escribí cuánto le toca a cada persona'
  if (mine < 0) return 'Las partes suman más que el total'
  return undefined
}
