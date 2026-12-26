import type { Kind } from '../movements/movement.ts'
import type { SavedMovement } from '../movements/store.ts'
import { addMonths, type Day, type Month, monthOf } from '../shared/dates.ts'
import { type Account, cashNotedIn, lastClosing } from './closing.ts'
import type { Control } from './useControl.ts'

/*
 * Pistas para encontrar una diferencia. Ninguna es una certeza ni cambia la cuenta: ayudan a hacer
 * memoria. Todos los montos son centavos, y negativos si falta plata.
 */

/** Cuánto cambió cada saldo sin que haya nada anotado. */
export type Unexplained = { cash: number; bank: number }

/**
 * De dónde falta o dónde sobra, desde la última vez que la cuenta coincidió. Las dos partes siempre
 * suman la diferencia. Sin una coincidencia desde el último cierre no se puede saber.
 */
export function unexplainedIn(control: Control, account: Account): Unexplained | undefined {
  const { matched, movements, debts, closings } = control
  if (!matched || matched.since !== lastClosing(closings)?.id) return undefined
  const noted = cashNotedIn(movements, debts) - matched.cashNoted
  const cash = account.closing.cash - matched.cash - noted
  return { cash, bank: account.difference - cash }
}

/** En el cajero y al depositar se mueven montos redondos: $ 10.000. */
const ROUND = 1_000_000

export type Transfer = {
  /** Cuánto pasó al efectivo. Negativo si pasó al banco. */
  toCash: number
  /** Lo que sigue sin explicación. */
  rest: Unexplained
}

/**
 * Si uno subió y el otro bajó, plata que pasó de un lado al otro. Si solo uno de los cambios es
 * redondo, el pasaje es ese y el resto falta del otro lado. Si no, es el menor de los dos.
 */
export function findTransfer({ cash, bank }: Unexplained): Transfer | undefined {
  if (cash * bank >= 0) return undefined
  const isCashRound = cash % ROUND === 0
  const isBankRound = bank % ROUND === 0
  const amounts = [Math.abs(cash), Math.abs(bank)] as const
  const amount =
    isCashRound === isBankRound ? Math.min(...amounts) : isCashRound ? amounts[0] : amounts[1]
  const toCash = Math.sign(cash) * amount
  return { toCash, rest: { cash: cash - toCash, bank: bank + toCash } }
}

/** Si se sabe que falta solo del efectivo, lo que se anote ya queda con ese medio. */
export const methodFor = (rest: Unexplained | undefined): 'cash' | 'bank' =>
  rest && rest.cash !== 0 && rest.bank === 0 ? 'cash' : 'bank'

/** Algo que se suele anotar. */
export type Habit = {
  categoryId: string
  /** El monto de siempre: el del medio, así uno muy grande no lo cambia. */
  cents: number
  /** Cuántos hay este mes. */
  count: number
}

const MONTHS = 6
/** Con menos meses no es una costumbre. */
const MIN_MONTHS = 3
const MAX_HABITS = 5

/**
 * Lo que se suele anotar y puede faltar. Pesa más si su monto se parece a la diferencia y si este mes
 * todavía no está. Los montos menores también cuentan, porque pueden faltar varias cosas.
 *
 * @param now lo anotado en el período que sigue abierto.
 * @param known categorías que ya se siguen de otra forma, como las de los fijos.
 */
export function habitsFor(
  difference: number,
  history: SavedMovement[],
  now: SavedMovement[],
  month: Month,
  known: ReadonlySet<string>,
): Habit[] {
  const kind: Kind = difference < 0 ? 'expense' : 'income'
  const missing = Math.abs(difference)
  const from = addMonths(month, -MONTHS)
  const isSame = (one: SavedMovement) => one.kind === kind && one.status !== 'skipped'
  const past = history.filter(
    (one) =>
      isSame(one) &&
      one.status === 'confirmed' &&
      !known.has(one.categoryId) &&
      monthOf(one.date) >= from &&
      monthOf(one.date) < month,
  )
  const current = now.filter(isSame)

  const byCategory = new Map<string, SavedMovement[]>()
  for (const one of past) {
    byCategory.set(one.categoryId, [...(byCategory.get(one.categoryId) ?? []), one])
  }
  const habits: (Habit & { weight: number })[] = []
  for (const [categoryId, all] of byCategory) {
    if (new Set(all.map(({ date }) => monthOf(date))).size < MIN_MONTHS) continue
    const count = current.filter((one) => one.categoryId === categoryId).length
    const weights = all.map(({ cents }) =>
      cents > missing * 1.3 ? 0 : cents >= missing * 0.7 ? 5 : 1,
    )
    const weight = weights.reduce<number>((sum, one) => sum + one, 0) * (count === 0 ? 2 : 1)
    if (weight > 0) habits.push({ categoryId, cents: middleOf(all), count, weight })
  }
  return habits
    .sort((a, b) => b.weight - a.weight)
    .slice(0, MAX_HABITS)
    .map(({ weight: _, ...habit }) => habit)
}

function middleOf(movements: SavedMovement[]): number {
  const sorted = movements.map(({ cents }) => cents).sort((a, b) => a - b)
  return sorted[Math.floor((sorted.length - 1) / 2)] ?? 0
}

const MAX_REVIEWS = 3

/**
 * Pendientes que quizás ya se pagaron, o se cobraron si sobra plata: los que son justo por la
 * diferencia y los vencidos, salvo que sean por más de lo que falta.
 */
export function pendingFor(difference: number, now: SavedMovement[], day: Day): SavedMovement[] {
  const kind: Kind = difference < 0 ? 'expense' : 'income'
  const isExact = ({ cents }: SavedMovement) => cents === Math.abs(difference)
  return now
    .filter((one) => one.status === 'pending' && one.kind === kind)
    .filter((one) => isExact(one) || (one.date <= day && one.cents < Math.abs(difference)))
    .sort((a, b) => Number(isExact(b)) - Number(isExact(a)) || a.date.localeCompare(b.date))
    .slice(0, MAX_REVIEWS)
}

/**
 * Personas con las que puede haber un pago sin anotar. Si falta plata, a quienes les debo; si sobra,
 * quienes me deben. Primero las que entran en la diferencia.
 */
export function peopleFor(difference: number, nets: Map<string, number>): [string, number][] {
  const missing = Math.abs(difference)
  const fits = (cents: number) => Number(Math.abs(cents) <= missing)
  return [...nets]
    .filter(([, net]) => net * difference > 0)
    .sort(([, a], [, b]) => fits(b) - fits(a) || Math.abs(b) - Math.abs(a))
    .slice(0, MAX_REVIEWS)
}

/** Lo que cierra la cuenta si está de más: por ejemplo, un gasto anotado dos veces. */
export function extrasFor(difference: number, now: SavedMovement[]): SavedMovement[] {
  const kind: Kind = difference < 0 ? 'income' : 'expense'
  return now
    .filter(
      (one) =>
        one.status === 'confirmed' && one.kind === kind && one.cents === Math.abs(difference),
    )
    .slice(0, MAX_REVIEWS)
}
