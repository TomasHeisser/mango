import { type FormEvent, type ReactNode, useId, useState } from 'react'
import { flushSync } from 'react-dom'
import { CategoryPicker } from '../categories/CategoryPicker.tsx'
import { type Category, selectable } from '../categories/category.ts'
import type { Debt, SavedPerson } from '../people/debts.ts'
import { SplitFields } from '../people/SplitFields.tsx'
import { noSplit, readSplit, type SplitValues } from '../people/split.ts'
import { DollarField } from '../plans/DollarField.tsx'
import { isDollarCategory } from '../plans/trade.ts'
import { addMonths, type Day, isDay, type Month, monthOf } from '../shared/dates.ts'
import styles from '../shared/fields.module.css'
import { AmountField, Field, focusFirstProblem, Options, Problem } from '../shared/fields.tsx'
import { parseMoney } from '../shared/money.ts'
import { Blank, DateWord, Phrase, Word } from '../shared/Phrase.tsx'
import { SaveBar } from '../shared/SaveBar.tsx'
import { TagFields } from '../tags/TagFields.tsx'
import type { SavedTag } from '../tags/tags.ts'
import creditStyles from './CreditFields.module.css'
import { CreditFields } from './CreditFields.tsx'
import { emptyValues, type FormValues, valuesOf, withKind } from './draft.ts'
import {
  findProblems,
  kindOptions,
  MAX_NOTE,
  type Movement,
  methodNames,
  type Problems,
} from './movement.ts'
import type { Purchase } from './purchase.ts'
import { type Past, suggestCategory, suggestNotes } from './suggest.ts'

export type MovementFormProps = {
  categories: Category[]
  /** Cuántas veces se usó cada categoría, para mostrar primero las habituales. */
  uses?: Map<string, number>
  /** Movimientos anteriores, para sugerir a partir de la descripción. */
  history?: Past[]
  defaultDate: Day
  /** Un mes cerrado no acepta movimientos. */
  isLocked?: (month: Month) => boolean
  /**
   * Lo que no se puede cambiar de algo dividido. Si pagó otra persona, el tipo y el medio; si además
   * las partes ya están firmes, tampoco el monto.
   */
  lock?: 'payer' | 'amount' | undefined
  /** Por qué no se puede cambiar. */
  hint?: ReactNode
  /** El movimiento que se corrige. Sin esto, el formulario empieza vacío. */
  initial?: Movement
  /** Cómo está dividido. En ese caso, el monto de `initial` es el total. */
  initialSplit?: SplitValues | undefined
  /** Lo que había quedado a medio cargar. */
  draft?: FormValues | undefined
  onChange?: (values: FormValues) => void
  /** Abre el teclado en el monto. */
  autoFocus?: boolean
  /** Con quiénes se puede dividir. Sin esto no ofrece dividir ni comprar con crédito. */
  people?: SavedPerson[] | undefined
  /** Lo anotado con ellas, para mostrar primero a las habituales. */
  debts?: Debt[] | undefined
  onAddPerson?: (name: string) => string
  /** El último grupo con el que se dividió algo. */
  lastGroup?: SplitValues | undefined
  tags: SavedTag[]
  onAddTag: (name: string) => string
  onSave: (movement: Movement, purchase: Omit<Purchase, 'movement'>) => void
}

const latest = (...months: Month[]) => months.sort().at(-1) as Month
/** Con un peso por cuota alcanza para que ninguna quede en cero al dividirla. */
const MIN_INSTALLMENT = 100

export function MovementForm({
  categories,
  uses,
  history = [],
  defaultDate,
  isLocked,
  lock,
  hint,
  initial,
  initialSplit,
  draft,
  onChange,
  autoFocus = false,
  people,
  debts,
  onAddPerson,
  lastGroup,
  tags,
  onAddTag,
  onSave,
}: MovementFormProps) {
  const [values, setValues] = useState<FormValues>(
    () => draft ?? (initial ? valuesOf(initial, initialSplit) : emptyValues),
  )
  const [wasSubmitted, setWasSubmitted] = useState(false)
  const id = useId()

  const { kind, amount, note, method, tagIds = [] } = values
  // Solo mientras no se elija una: la sugerencia nunca cambia lo que ya se decidió.
  const suggested = values.categoryId
    ? undefined
    : suggestCategory(note, history, selectable(categories, kind))
  const nameOf = (id: string) => categories.find((one) => one.id === id)?.name
  const categoryId = values.categoryId || suggested || ''
  const date = values.date ?? defaultDate
  const cents = parseMoney(amount)
  const movement = {
    kind,
    status: initial?.status ?? 'confirmed',
    date,
    categoryId,
    note: note.trim(),
    method,
    ...(initial?.others && { others: initial.others }),
    ...(tagIds.length > 0 && { tagIds }),
  }
  const isPurchase = people !== undefined && kind === 'expense'
  const hasCredit = isPurchase && method === 'credit'
  // Se puede pagar desde el mes de la compra, si todavía está abierto.
  const boughtIn = monthOf(isDay(date) ? date : defaultDate)
  const from = latest(boughtIn, monthOf(defaultDate))
  const usual = latest(addMonths(boughtIn, 1), from)
  const { installments = 1 } = values
  const firstMonth = values.firstMonth && values.firstMonth >= from ? values.firstMonth : usual

  const splitValues = values.split ?? noSplit
  const isSplit = isPurchase && splitValues.personIds.length > 0
  const split = isSplit
    ? readSplit(cents ?? 0, hasCredit ? { ...splitValues, payerId: '' } : splitValues)
    : undefined
  // Un pago con dólares los conserva aunque cambie de categoría.
  const hasDollars =
    (isDollarCategory(categoryId) || initial?.usd !== undefined) && !hasCredit && !isSplit && !lock
  const dollars = hasDollars ? (values.usd ?? '') : ''
  const usd = dollars.trim() ? parseMoney(dollars) : undefined
  const recurringMonth = initial?.recurringId ? monthOf(initial.date) : undefined
  function find(): Problems & { split?: string | undefined; usd?: string } {
    const found = {
      ...findProblems({ ...movement, cents }, recurringMonth, isLocked),
      ...((usd === null || usd === 0) && { usd: 'Escribí cuántos dólares, por ejemplo 100' }),
    }
    if (found.cents) return found
    if (hasCredit && (cents ?? 0) < installments * MIN_INSTALLMENT) {
      return { ...found, cents: 'El monto es muy chico para tantas cuotas' }
    }
    return split?.problem ? { ...found, split: split.problem } : found
  }
  // Los problemas se muestran recién al intentar guardar, no mientras se completa.
  const problems = wasSubmitted ? find() : {}

  function set(changes: Partial<FormValues>) {
    const next = { ...values, ...changes }
    setValues(next)
    onChange?.(next)
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    // Los problemas tienen que estar en la pantalla para poder ir al primero.
    flushSync(() => setWasSubmitted(true))
    if (cents === null || Object.keys(find()).length > 0) return focusFirstProblem(form)
    onSave(
      { ...movement, cents, ...(usd && { usd }) },
      {
        shares: split?.shares,
        credit: hasCredit ? { installments, firstMonth } : undefined,
        categoryName: nameOf(categoryId) ?? '',
      },
    )
  }

  return (
    <form className={styles.form} data-kind={kind} onSubmit={submit} noValidate>
      {hint && <p className={creditStyles.hint}>{hint}</p>}
      {/* En uno nuevo se elige en el encabezado de la pantalla. */}
      {initial && !lock && initial.method !== 'credit' && (
        <Options
          isJoined
          legend="Tipo"
          options={kindOptions}
          value={kind}
          onChange={(next) => next !== kind && set(withKind(values, next))}
        />
      )}

      <Phrase
        start={kind === 'expense' ? 'Gasté' : 'Me entraron'}
        amount={
          lock !== 'amount' && (
            <AmountField
              id={`${id}-amount`}
              value={amount}
              onChange={(amount) => set({ amount })}
              problem={problems.cents}
              autoFocus={autoFocus}
              isInPhrase
            />
          )
        }
      >
        {kind === 'expense' ? 'en ' : 'de '}
        <Blank missing="una categoría">{nameOf(categoryId)}</Blank>
        {initial?.purchasedOn && initial.status === 'pending' ? ', se paga ' : ' '}
        <DateWord
          value={date}
          onChange={(date) => set({ date })}
          isInvalid={Boolean(problems.date)}
          describedBy={`${id}-date`}
        />
        {/* El crédito no se cambia después: tiene cuotas y fecha de pago. */}
        {lock || initial?.method === 'credit' ? (
          method !== 'other' && `, con ${inWords(method)}`
        ) : (
          <>
            {kind === 'expense' ? ', con ' : ', en '}
            <Word
              label="Medio"
              hint={`Cambiar a ${inWords(otherThan(method))}`}
              onClick={() => set({ method: otherThan(method) })}
            >
              {inWords(method)}
            </Word>
          </>
        )}
      </Phrase>
      <Problem id={`${id}-date`}>{problems.date}</Problem>

      <CategoryPicker
        key={kind}
        categories={categories}
        kind={kind}
        value={categoryId}
        onChange={(categoryId) => set({ categoryId })}
        uses={uses}
        problem={problems.categoryId}
      />

      <SaveBar isInside />

      <div>
        <Field
          label="Descripción (opcional)"
          autoComplete="off"
          maxLength={MAX_NOTE}
          value={note}
          onChange={(event) => set({ note: event.target.value })}
          completions={suggestNotes(note, history, kind)}
        />
        {/* Mientras se escribe, las categorías pueden haber quedado fuera de la vista. */}
        <p className={styles.suggestion} aria-live="polite">
          {suggested && `Categoría sugerida: ${nameOf(suggested)}`}
        </p>
      </div>

      {hasDollars && (
        <DollarField
          label="Cuántos dólares (opcional)"
          value={dollars}
          onChange={(usd) => set({ usd })}
          cents={cents}
          date={date}
          isBuying={kind === 'expense'}
          problem={problems.usd}
        />
      )}

      {isPurchase && !initial && (
        <button
          type="button"
          className={creditStyles.credit}
          aria-pressed={hasCredit}
          onClick={() => set({ method: hasCredit ? 'bank' : 'credit' })}
        >
          Con crédito
        </button>
      )}
      {hasCredit && (
        <CreditFields
          total={cents ?? 0}
          installments={installments}
          onInstallments={(installments) => set({ installments })}
          from={from}
          firstMonth={firstMonth}
          onFirstMonth={(firstMonth) => set({ firstMonth })}
        />
      )}
      {isPurchase && onAddPerson && (
        <SplitFields
          people={people}
          debts={debts}
          onAddPerson={onAddPerson}
          total={cents ?? 0}
          value={splitValues}
          onChange={(split) => set({ split })}
          canOthersPay={!hasCredit}
          lastGroup={lastGroup}
          problem={problems.split}
        />
      )}

      <TagFields
        tags={tags}
        value={tagIds}
        onChange={(tagIds) => set({ tagIds })}
        onAddTag={onAddTag}
      />
    </form>
  )
}

const inWords = (method: Movement['method']) => methodNames[method].toLowerCase()

/** Lo que se cambia de un toque. El crédito tiene su propio botón, porque pide más datos. */
const otherThan = (method: Movement['method']) => (method === 'bank' ? 'cash' : 'bank')
