import { useSyncExternalStore } from 'react'
import { type Day, type Month, today } from '../shared/dates.ts'
import { lastClosing, openDay, type SavedClosing } from './closing.ts'
import { useClosings } from './useClosings.ts'

const listeners = new Set<() => void>()
/** Los meses cerrados que se están corrigiendo. Al cerrar Mango vuelven a bloquearse. */
let unlocked: readonly Month[] = []

export function setLocked(month: Month, isLocked: boolean) {
  unlocked = isLocked ? unlocked.filter((one) => one !== month) : [...unlocked, month]
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export type Locks = {
  isLocked: (month: Month) => boolean
  /** El día con el que se carga algo nuevo. */
  openDay: Day
  closings: SavedClosing[]
}

/** Qué meses están cerrados. Si no se pudo saber, no traba la carga. */
export function useLocks(userId: string): Locks | undefined {
  const closings = useClosings(userId)
  const open = useSyncExternalStore(subscribe, () => unlocked)
  if (!closings) return undefined
  if (closings === 'error') return { isLocked: () => false, openDay: today(), closings: [] }
  const last = lastClosing(closings)
  return {
    // También los anteriores al primer cierre: la cuenta ya no se puede modificar hacia atrás.
    isLocked: (month) => last !== undefined && month <= last.id && !open.includes(month),
    openDay: openDay(today(), closings),
    closings,
  }
}
