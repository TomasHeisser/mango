import type { Direction } from '../people/PersonForm.tsx'
import type { SplitValues } from '../people/split.ts'
import type { Day, Month } from '../shared/dates.ts'
import type { Kind, Method } from './movement.ts'

/** Lo que se completa en el formulario, tal como se escribe. */
export type FormValues = {
  kind: Kind
  amount: string
  categoryId: string
  note: string
  /** Vacía mientras no se la cambie, así un borrador de ayer no se guarda con la fecha de ayer. */
  date?: Day | undefined
  method: Method
  /** Al comprar o vender dólares, cuántos. */
  usd?: string | undefined
  split?: SplitValues | undefined
  /** Solo con crédito. */
  installments?: number | undefined
  firstMonth?: Month | undefined
  tagIds?: string[] | undefined
  /** Si se está anotando una deuda, lo que tiene además del monto y la descripción. */
  debt?: DebtDraft | undefined
}

export type DebtDraft = {
  personIds?: string[]
  direction?: Direction
  /** Con varias personas, si el monto se reparte entre todas. Sin esto, sí. */
  isShared?: boolean
  /** El monto de las personas a las que se les cambió. */
  amounts?: Record<string, string>
  date?: Day
}

export const emptyValues: FormValues = {
  kind: 'expense',
  amount: '',
  categoryId: '',
  note: '',
  method: 'bank',
}

/** Lo mismo con otro tipo. Las categorías de gastos y de ingresos son distintas. */
export const withKind = (values: FormValues, kind: Kind): FormValues => ({
  ...values,
  kind,
  debt: undefined,
  categoryId: '',
  method: values.method === 'credit' ? 'bank' : values.method,
})

/** El `state` de un enlace a la carga con algo ya elegido. Al guardar se vuelve a donde se estaba. */
export const startingWith = (start: Pick<FormValues, 'kind' | 'categoryId' | 'method'>) => ({
  start,
})

// Vive en memoria: alcanza para ir a mirar algo y volver, y no deja montos escritos en el equipo.
let draft: { userId: string; values: FormValues } | undefined

/** Lo que quedó a medio cargar, si hay algo que valga la pena recuperar. */
export function readDraft(userId: string): FormValues | undefined {
  if (draft?.userId !== userId) return undefined
  const { amount, categoryId, note } = draft.values
  return amount || categoryId || note ? draft.values : undefined
}

export function keepDraft(userId: string, values: FormValues) {
  draft = { userId, values }
}

export function forgetDraft() {
  draft = undefined
}
