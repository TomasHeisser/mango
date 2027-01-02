import { groups, MAX_CATEGORY_NAME } from '../categories/category.ts'
import { MAX_BALANCE } from '../control/closing.ts'
import { MAX_CENTS, MAX_INSTALLMENTS, MAX_NOTE, MAX_ORIGIN } from '../movements/movement.ts'
import { MAX_PERSON_NAME } from '../people/debts.ts'
import { MAX_PLAN_NAME } from '../plans/plans.ts'
import { frequencies, MAX_NAME } from '../recurring/recurring.ts'
import { isSavedSplit } from '../recurring/savedSplit.ts'
import { isDay } from '../shared/dates.ts'
import { MAX_TAG_NAME, MAX_TAGS } from '../tags/tags.ts'
import type { Backup } from './backup.ts'

/*
 * Lo que el servidor acepta, dato por dato. Restaurar guarda de a tandas: si rechazara una por la mitad,
 * lo anterior ya estaría reemplazado. Por eso se revisa todo antes de escribir.
 *
 * Son los mismos límites de firestore.rules. Una prueba compara las dos respuestas.
 */

const MAX_ID = 64
const MAX_MOVEMENT_ID = 100
const MAX_TAGS_TEXT = 660

type Check = (value: unknown) => boolean

const isWhole = (min: number, max: number) => (value: unknown) =>
  Number.isSafeInteger(value) && Number(value) >= min && Number(value) <= max
const isText = (min: number, max: number) => (value: unknown) =>
  typeof value === 'string' && value.length >= min && value.length <= max
const isOneOf = (values: readonly unknown[]) => (value: unknown) => values.includes(value)
const optional = (check: Check) => (value: unknown) => value === undefined || check(value)
const orNull = (check: Check) => (value: unknown) => value === null || check(value)

const isDate: Check = (value) => typeof value === 'string' && isDay(value)
const isMonth: Check = (value) => isDate(`${value}-01`)
const isFlag = isOneOf([true, false])
const isOrder = isWhole(Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER)
const isAmount = isWhole(1, MAX_CENTS)
const isBalance = isWhole(-MAX_BALANCE, MAX_BALANCE)
const isNotZero = (max: number) => (value: unknown) => value !== 0 && isWhole(-max, max)(value)
const isRef = isText(1, MAX_ID)
const isKind = isOneOf(['expense', 'income'])
/** Con una barra, sería otra dirección. */
const isId: Check = (value) =>
  isText(1, 500)(value) && !/^\.{1,2}$|^__.*__$|\//.test(value as string)
const areTags: Check = (value) =>
  Array.isArray(value) &&
  isWhole(1, MAX_TAGS)(value.length) &&
  new Set(value).size === value.length &&
  value.every((id) => isText(1, MAX_TAGS_TEXT)(id) && !id.includes(',')) &&
  value.join().length <= MAX_TAGS_TEXT

type Checks<Item> = { [Field in keyof Required<Item>]: Check }

const checks: { [Name in keyof Backup]: Checks<Backup[Name][number]> } = {
  movements: {
    id: isId,
    createdAt: isWhole(Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER),
    kind: isKind,
    status: isOneOf(['confirmed', 'pending', 'skipped']),
    cents: isWhole(0, MAX_CENTS),
    date: isDate,
    categoryId: isRef,
    note: isText(0, MAX_NOTE),
    method: isOneOf(['bank', 'cash', 'credit', 'other']),
    recurringId: optional(isRef),
    origin: optional(isText(1, MAX_ORIGIN)),
    others: optional(isAmount),
    purchasedOn: optional(isDate),
    installment: optional(isWhole(1, MAX_INSTALLMENTS)),
    installments: optional(isWhole(1, MAX_INSTALLMENTS)),
    purchaseId: optional(isRef),
    planId: optional(isRef),
    usd: optional(isAmount),
    tagIds: optional(areTags),
  },
  categories: {
    id: isId,
    name: isText(1, MAX_CATEGORY_NAME),
    kind: isKind,
    group: isOneOf(groups.map(([group]) => group)),
    order: isOrder,
    archived: isFlag,
  },
  recurring: {
    id: isId,
    name: isText(1, MAX_NAME),
    kind: isKind,
    categoryId: isRef,
    cents: isAmount,
    // Un fijo con crédito se carga como una compra.
    method: isOneOf(['bank', 'cash']),
    every: isOneOf(frequencies.map(([months]) => months)),
    start: isMonth,
    end: orNull(isMonth),
    day: orNull(isWhole(1, 31)),
    order: isOrder,
    paused: isFlag,
    split: optional(isSavedSplit),
  },
  closings: {
    id: isMonth,
    opening: isBalance,
    cash: isBalance,
    bank: isBalance,
    people: isBalance,
    card: isBalance,
    ahead: isBalance,
    imported: isFlag,
  },
  people: {
    id: isId,
    name: isText(1, MAX_PERSON_NAME),
    phone: optional((value) => /^[0-9]{8,15}$/.test(String(value))),
    partnerId: optional(isRef),
  },
  debts: {
    id: isId,
    personId: isRef,
    cents: isNotZero(MAX_CENTS),
    date: isDate,
    note: isText(0, MAX_NOTE),
    movementId: optional(isText(1, MAX_MOVEMENT_ID)),
    method: optional(isOneOf(['bank', 'cash'])),
    closedOn: optional(isDate),
  },
  plans: {
    id: isId,
    name: isText(1, MAX_PLAN_NAME),
    total: isAmount,
    currency: isOneOf(['ARS', 'USD']),
    categoryId: isRef,
  },
  dollars: {
    id: isId,
    date: isDate,
    usd: isNotZero(MAX_BALANCE),
    note: isText(0, MAX_NOTE),
    planId: optional(isRef),
  },
  tags: {
    id: isId,
    name: (value) => isText(1, MAX_TAG_NAME)(value) && !String(value).includes(','),
    archived: isFlag,
  },
}

/** Los campos que el servidor rechazaría. Vacío si se puede guardar. */
export function invalidFields<Name extends keyof Backup>(
  name: Name,
  item: Backup[Name][number],
): string[] {
  const data = item as unknown as Record<string, unknown>
  const known = checks[name] as Record<string, Check>
  const invalid = Object.keys(known).filter((field) => !known[field]?.(data[field]))
  const unknown = Object.keys(data).filter((field) => !(field in known))
  return [...invalid, ...unknown, ...mismatched(data)]
}

/** Los que están bien por separado, pero no juntos. */
function mismatched(data: Record<string, unknown>): string[] {
  const { cents, others = 0, installment = 1, installments = 1, start, end, id, partnerId } = data
  return [
    ...(cents === 0 && others === 0 ? ['cents'] : []),
    ...(Number(installment) > Number(installments) ? ['installment'] : []),
    ...(typeof end === 'string' && end < String(start) ? ['end'] : []),
    ...(partnerId !== undefined && partnerId === id ? ['partnerId'] : []),
  ]
}
