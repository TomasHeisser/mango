import { noSplit, type SplitValues } from '../people/split.ts'
import { moneyToText, parseMoney } from '../shared/money.ts'

/*
 * Con quién se divide un fijo, en un solo texto: así las reglas de la base pueden revisarlo entero.
 * `ana=1,beto=2` son partes, y `ana=$500000` es un monto en centavos. Vacío, no se divide.
 */

const ONE = '[^,=]{1,64}=([1-3]|[$][1-9][0-9]{0,13})'
/** El mismo formato está en firestore.rules. */
const FORMAT = new RegExp(`^(${ONE}(,${ONE})*)?$`)
const MAX_SPLIT = 1000

export const isSavedSplit = (value: unknown) =>
  typeof value === 'string' && value.length <= MAX_SPLIT && FORMAT.test(value)

/** Quién paga no se guarda: se dice al pagarlo. */
export const splitToText = ({ personIds, isByHand, amounts, parts = {} }: SplitValues): string =>
  personIds
    .map((id) => `${id}=${isByHand ? `$${parseMoney(amounts[id] ?? '') ?? 0}` : (parts[id] ?? 1)}`)
    .join()

export function splitFromText(text: string): SplitValues {
  const entries = text
    .split(',')
    .filter(Boolean)
    .map((entry) => entry.split('=') as [id: string, share: string])
  const personIds = entries.map(([id]) => id)
  if (!text.includes('$')) {
    const parts = Object.fromEntries(entries.map(([id, share]) => [id, Number(share)]))
    return { ...noSplit, personIds, parts }
  }
  const amounts = entries.map(([id, share]) => [id, moneyToText(Number(share.replace('$', '')))])
  return { ...noSplit, personIds, isByHand: true, amounts: Object.fromEntries(amounts) }
}
