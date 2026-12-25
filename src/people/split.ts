import { parseMoney } from '../shared/money.ts'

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

/** Cómo se divide un gasto, tal como se completa. */
export type SplitValues = {
  personIds: string[]
  isByHand: boolean
  /** Lo que le toca a cada persona, si se escribe a mano. */
  amounts: Record<string, string>
  /** Quién pagó. Vacío, yo. */
  payerId: string
}
export const noSplit: SplitValues = { personIds: [], isByHand: false, amounts: {}, payerId: '' }

/** Las partes que resultan de lo que se completó, y qué falta corregir. */
export function readSplit(total: number, values: SplitValues) {
  const { personIds, isByHand, amounts } = values
  const split = isByHand
    ? splitByHand(
        total,
        personIds.map((id) => parseMoney(amounts[id] ?? '') ?? 0),
      )
    : splitEvenly(total, personIds.length)
  const payerId = personIds.find((id) => id === values.payerId)
  const problem =
    findSplitProblem(split) ??
    // Si no hay nada mío, no tengo nada que anotar.
    (payerId && split.mine === 0 ? 'Si pagó otra persona, tu parte no puede ser cero' : undefined)
  const others = personIds.map((personId, index) => ({
    personId,
    cents: split.others[index] ?? 0,
  }))
  return { shares: { mine: split.mine, others, payerId }, problem }
}
