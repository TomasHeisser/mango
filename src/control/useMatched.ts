import { useEffect } from 'react'
import { applyChanges } from '../data/changes.ts'
import { type Account, cashNotedIn, lastClosing } from './closing.ts'
import type { Control } from './useControl.ts'

/**
 * Recuerda la última vez que la cuenta coincidió, para saber después qué cambió. También cuenta si
 * llega a coincidir por anotar lo que faltaba, sin tocar los saldos.
 *
 * @param isSaved si los saldos ya son los guardados: mientras se escribe pueden coincidir de casualidad.
 */
export function useMatched(
  userId: string,
  { closings, movements, debts, matched }: Control,
  account: Account | undefined,
  isSaved: boolean,
) {
  const since = lastClosing(closings)?.id
  const isMatch = isSaved && account?.difference === 0 && since && matched !== undefined
  const cash = account?.closing.cash
  const bank = account?.closing.bank
  const cashNoted = cashNotedIn(movements, debts)
  const isKnown =
    matched?.since === since &&
    matched?.cash === cash &&
    matched?.bank === bank &&
    matched?.cashNoted === cashNoted

  useEffect(() => {
    if (!isMatch || isKnown || cash === undefined || bank === undefined) return
    const data = { at: Date.now(), cash, bank, cashNoted, since }
    // Es una ayuda: si no se guarda no se pierde nada de lo que se cargó, y no hace falta avisar.
    applyChanges(userId, [{ in: 'control', id: 'matched', data }]).catch(() => {})
  }, [userId, isMatch, isKnown, cash, bank, cashNoted, since])
}
