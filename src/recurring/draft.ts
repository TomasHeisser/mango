import type { Kind, Method } from '../movements/movement.ts'
import type { SplitValues } from '../people/split.ts'
import type { Month } from '../shared/dates.ts'
import { moneyToText } from '../shared/money.ts'
import type { Frequency, Recurring } from './recurring.ts'
import { splitFromText } from './savedSplit.ts'

/** Lo que se completa en el formulario, tal como se escribe. */
export type RecurringValues = {
  kind: Kind
  name: string
  amount: string
  categoryId: string
  every: Frequency
  day: string
  /** Vacío mientras no se lo cambie: es el mes en que se guarda. */
  start: Month | null
  end: Month | null
  method: Method
  /** Con quién se divide. Mientras no se toque, vale lo de la última vez. */
  split?: SplitValues | undefined
}

export const emptyRecurring: RecurringValues = {
  kind: 'expense',
  name: '',
  amount: '',
  categoryId: '',
  every: 1,
  day: '',
  start: null,
  end: null,
  method: 'bank',
}

export const recurringValuesOf = (recurring: Recurring): RecurringValues => ({
  kind: recurring.kind,
  name: recurring.name,
  amount: moneyToText(recurring.cents),
  categoryId: recurring.categoryId,
  every: recurring.every,
  day: recurring.day?.toString() ?? '',
  start: recurring.start,
  end: recurring.end,
  method: recurring.method,
  split: recurring.split === undefined ? undefined : splitFromText(recurring.split),
})
