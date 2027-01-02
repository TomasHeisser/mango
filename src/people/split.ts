import { moneyToText, parseMoney } from '../shared/money.ts'

/** Cuánto le toca a cada uno, en centavos. */
export type Split = { mine: number; others: number[] }

/** Hasta por cuántos puede pagar alguien. */
export const MAX_PARTS = 3

/** Lo que debe cada uno se redondea para arriba a $ 100: una lista de números redondos se lee mejor. */
const STEP = 100_00

/**
 * Divide en partes iguales entre las demás personas y yo, redondeadas. Quien pagó pone el resto, que
 * por el redondeo es un poco menos. Si el total es muy chico para redondear, son exactas.
 *
 * @param parts por cuántos paga cada una. Una pareja que paga junta es una persona con dos partes.
 * @param payer cuál de ellas pagó. Sin esto, yo.
 */
export function splitEvenly(total: number, parts: number[], payer?: number): Split {
  const each = Math.ceil(total / (sum(parts) + 1) / STEP) * STEP
  const split = giveOut(total, parts, each, payer)
  const rest = payer === undefined ? split.mine : (split.others[payer] ?? 0)
  return rest > 0 ? split : splitExactly(total, parts, payer)
}

/** Sin redondear, como se dividía antes. Los centavos que sobran le quedan a quien pagó. */
const splitExactly = (total: number, parts: number[], payer?: number) =>
  giveOut(total, parts, Math.floor(total / (sum(parts) + 1)), payer)

function giveOut(total: number, parts: number[], each: number, payer?: number): Split {
  const others = parts.map((count) => count * each)
  if (payer === undefined) return splitByHand(total, others)
  others[payer] = total - each - sum(others.filter((_, index) => index !== payer))
  return { mine: each, others }
}

/**
 * Cuánto le toca a cada una si un total se reparte entre varias personas, sin mí. A todas lo mismo,
 * redondeado para arriba: la suma puede pasarse un poco del total. Si es muy chico, al peso.
 */
export function shareOut(total: number, count: number): number {
  const exact = total / count
  const step = exact < STEP ? 1_00 : STEP
  return Math.ceil(exact / step) * step
}

/** Por cuántos paga cada persona, si lo que le toca a cada una sale de dividir así. */
function partsIn(
  total: number,
  others: number[],
  divide: (total: number, parts: number[]) => Split,
): number[] | undefined {
  // Quien menos pone puede estar pagando por uno o por más.
  for (let least = 1; least <= MAX_PARTS; least++) {
    const parts = others.map((cents) => Math.round((cents * least) / Math.min(...others)))
    const even = divide(total, parts).others
    if (
      parts.every((count) => count <= MAX_PARTS) &&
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

/**
 * Cómo se completó una división, a partir de lo que le tocó a cada persona. Las que se hicieron antes
 * de redondear conservan sus montos, como si se hubieran escrito a mano: corregir otra cosa del gasto
 * no puede cambiar lo que debe alguien.
 */
export function splitFrom(total: number, owed: { personId: string; cents: number }[]): SplitValues {
  const others = owed.map(({ cents }) => cents)
  const rounded = partsIn(total, others, splitEvenly)
  const parts = rounded ?? partsIn(total, others, splitExactly)
  const byPerson = <T>(read: (index: number, cents: number) => T) =>
    Object.fromEntries(owed.map(({ personId, cents }, index) => [personId, read(index, cents)]))
  return {
    personIds: owed.map(({ personId }) => personId),
    isByHand: owed.length > 0 && !rounded,
    amounts: byPerson((_, cents) => moneyToText(cents)),
    parts: parts && byPerson((index) => parts[index] ?? 1),
    payerId: '',
  }
}

/** La misma división para otro gasto: si eran partes iguales, se vuelven a calcular. */
export const repeating = (split: SplitValues): SplitValues =>
  split.parts ? { ...split, isByHand: false, amounts: {} } : split

/** La misma división, sin quienes ya no están en Personas. Si no queda nadie, no hay división. */
export function onlyWith(split: SplitValues | undefined, people: { id: string }[]) {
  const personIds = split?.personIds.filter((id) => people.some((one) => one.id === id)) ?? []
  return split && personIds.length > 0 ? { ...split, personIds } : undefined
}

/** Las partes que resultan de lo que se completó, y qué falta corregir. */
export function readSplit(total: number, values: SplitValues) {
  const { personIds, isByHand, amounts, parts = {} } = values
  const payer = personIds.indexOf(values.payerId)
  const split = isByHand
    ? splitByHand(
        total,
        personIds.map((id) => parseMoney(amounts[id] ?? '') ?? 0),
      )
    : splitEvenly(
        total,
        personIds.map((id) => parts[id] ?? 1),
        payer < 0 ? undefined : payer,
      )
  const payerId = personIds[payer]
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
