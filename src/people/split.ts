import { moneyToText, parseMoney } from '../shared/money.ts'

/** Cuánto le toca a cada uno, en centavos. */
export type Split = { mine: number; others: number[] }

/** Hasta por cuántos puede pagar alguien. */
export const MAX_PARTS = 3

/**
 * Divide en partes iguales entre las demás personas y yo. Los centavos que sobran quedan en mi
 * parte: a todos los demás les toca lo mismo.
 *
 * @param parts por cuántos paga cada una. Una pareja que paga junta es una persona con dos partes.
 */
export function splitEvenly(total: number, parts: number[]): Split {
  const each = Math.floor(total / (sum(parts) + 1))
  return splitByHand(
    total,
    parts.map((count) => count * each),
  )
}

/** Por cuántos paga cada persona, si lo que le toca a cada una sale de partes iguales. */
function partsIn(total: number, others: number[]): number[] | undefined {
  // Una parte es lo que pongo yo o, por el redondeo, lo de quien menos pone.
  for (const one of [Math.min(...others), total - sum(others)]) {
    const parts = others.map((cents) => (one > 0 ? Math.round(cents / one) : 0))
    const even = splitEvenly(total, parts).others
    if (
      parts.every((count) => count >= 1 && count <= MAX_PARTS) &&
      others.every((cents, index) => cents === even[index])
    ) {
      return parts
    }
  }
  return undefined
}

/** Con montos a mano se escribe lo de los demás, y lo que falta para el total es mi parte. */
export function splitByHand(total: number, others: number[]): Split {
  return { mine: total - sum(others), others }
}

const sum = (amounts: number[]) => amounts.reduce((total, one) => total + one, 0)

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
  /** Por cuántos paga cada persona, si paga por más de uno. */
  parts?: Record<string, number> | undefined
  /** Quién pagó. Vacío, yo. */
  payerId: string
}
export const noSplit: SplitValues = { personIds: [], isByHand: false, amounts: {}, payerId: '' }

/** Cómo se completó una división, a partir de lo que le tocó a cada persona. */
export function splitFrom(total: number, owed: { personId: string; cents: number }[]): SplitValues {
  const parts = partsIn(
    total,
    owed.map(({ cents }) => cents),
  )
  const byPerson = <T>(read: (index: number, cents: number) => T) =>
    Object.fromEntries(owed.map(({ personId, cents }, index) => [personId, read(index, cents)]))
  return {
    personIds: owed.map(({ personId }) => personId),
    isByHand: owed.length > 0 && !parts,
    amounts: byPerson((_, cents) => moneyToText(cents)),
    parts: parts && byPerson((index) => parts[index] ?? 1),
    payerId: '',
  }
}

/** Las partes que resultan de lo que se completó, y qué falta corregir. */
export function readSplit(total: number, values: SplitValues) {
  const { personIds, isByHand, amounts, parts = {} } = values
  const split = isByHand
    ? splitByHand(
        total,
        personIds.map((id) => parseMoney(amounts[id] ?? '') ?? 0),
      )
    : splitEvenly(
        total,
        personIds.map((id) => parts[id] ?? 1),
      )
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
