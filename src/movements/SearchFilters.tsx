import { IconFilterOff } from '@tabler/icons-react'
import { useState } from 'react'
import { CategoryOptions } from '../categories/CategoryOptions.tsx'
import type { Category } from '../categories/category.ts'
import { Disclosure } from '../shared/Disclosure.tsx'
import { dayIn, formatMonth, monthOf } from '../shared/dates.ts'
import fieldStyles from '../shared/fields.module.css'
import { Field, MoneyField, SelectField } from '../shared/fields.tsx'
import { parseMoney } from '../shared/money.ts'
import type { SavedTag } from '../tags/tags.ts'
import { methodNames } from './movement.ts'
import { rememberSearch } from './recentSearches.ts'
import styles from './SearchPage.module.css'
import { type Filters, inAllMonths, noFilters, type Period, periods } from './search.ts'

type SearchFiltersProps = {
  categories: Category[]
  tags: SavedTag[]
  filters: Filters
  onChange: (filters: Filters) => void
}

const amountProblem = (text: string) =>
  text.trim() && parseMoney(text) === null ? 'Escribí un monto, por ejemplo 12.500' : undefined

const statuses = [
  ['', 'Todos'],
  ['confirmed', 'Confirmados'],
  ['pending', 'Pendientes'],
] as const

function nameOfPeriod({ period, from, to }: Filters): string | undefined {
  if (period !== 'custom') return periods.find(([id]) => id === period)?.[1]
  const month = monthOf(from)
  const isWholeMonth = from && from === dayIn(month, 1) && to === dayIn(month, 31)
  return isWholeMonth ? formatMonth(month) : 'Fechas elegidas'
}

export function SearchFilters({ categories, tags, filters, onChange }: SearchFiltersProps) {
  const set = (change: Partial<Filters>) => onChange({ ...filters, ...change })
  const { kinds, methods, period, from, to, categoryId, tagId, status, min, max } = filters
  const advanced = [
    categories.find(({ id }) => id === categoryId)?.name,
    tags.find(({ id }) => id === tagId)?.name,
    statuses.find(([id]) => id && id === status)?.[1],
    ...methods.map((method) => methodNames[method]),
    (min.trim() || max.trim()) && 'Monto',
  ].filter(Boolean)
  const hasFilters = advanced.length + kinds.length > 0
  const hasPeriod = period !== 'all'
  const [isBlank] = useState(!filters.text && !hasFilters)

  /** Un botón que se prende y se apaga. Con los dos de un par prendidos, se ven ambos. */
  function toggle<Value>(
    label: string,
    chosen: Value[],
    value: Value,
    save: (next: Value[]) => void,
  ) {
    const isOn = chosen.includes(value)
    return (
      <button
        type="button"
        className={styles.chip}
        aria-pressed={isOn}
        onClick={() => save(isOn ? chosen.filter((other) => other !== value) : [...chosen, value])}
      >
        {label}
      </button>
    )
  }

  return (
    <search className={styles.filters}>
      <Field
        label="Descripción, categoría o etiqueta"
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        // En el teléfono, el teclado taparía los atajos o los resultados.
        autoFocus={isBlank && navigator.maxTouchPoints === 0}
        onBlur={(event) => rememberSearch(event.target.value)}
        value={filters.text}
        onChange={(event) => set({ text: event.target.value })}
      />
      <div className={styles.chips}>
        {/* A la vista y no plegado: si no, al buscar algo viejo parecería que no está. */}
        <button
          type="button"
          className={styles.chip}
          aria-pressed={hasPeriod}
          onClick={() =>
            onChange(hasPeriod ? inAllMonths(filters) : { ...filters, period: 'month' })
          }
        >
          {hasPeriod ? nameOfPeriod(filters) : 'Este mes'}
        </button>
        {toggle('Gastos', kinds, 'expense', (next) => set({ kinds: next }))}
        {toggle('Ingresos', kinds, 'income', (next) => set({ kinds: next }))}
        {hasFilters && (
          <button
            type="button"
            className={styles.reset}
            aria-label="Quitar filtros"
            title="Quitar filtros"
            onClick={() => onChange({ ...noFilters, text: filters.text, period, from, to })}
          >
            <IconFilterOff aria-hidden="true" size={20} />
          </button>
        )}
      </div>
      {/* Plegado aunque haya filtros puestos: dice cuáles son y deja a la vista los resultados. */}
      <Disclosure summary={['Más filtros', advanced.join(', ')].filter(Boolean).join(': ')}>
        <div className={styles.advanced}>
          <div className={fieldStyles.pair}>
            <SelectField
              label="Período"
              options={[...periods]}
              value={period}
              onChange={(value) => set({ period: value as Period })}
            />
            <SelectField
              label="Estado"
              options={[...statuses]}
              value={status}
              onChange={(value) => set({ status: value as Filters['status'] })}
            />
          </div>
          {period === 'custom' && (
            <div className={fieldStyles.pair}>
              <Field
                label="Desde"
                type="date"
                value={filters.from}
                onChange={(event) => set({ from: event.target.value })}
              />
              <Field
                label="Hasta"
                type="date"
                value={filters.to}
                onChange={(event) => set({ to: event.target.value })}
              />
            </div>
          )}
          <fieldset className={fieldStyles.options}>
            <legend className={fieldStyles.label}>Medio</legend>
            {toggle('Banco', methods, 'bank', (next) => set({ methods: next }))}
            {toggle('Efectivo', methods, 'cash', (next) => set({ methods: next }))}
            {toggle('Crédito', methods, 'credit', (next) => set({ methods: next }))}
          </fieldset>
          <SelectField
            label="Categoría"
            options={[['', 'Todas']]}
            value={categoryId}
            onChange={(value) => set({ categoryId: value })}
          >
            <CategoryOptions categories={categories} />
          </SelectField>
          {tags.length > 0 && (
            <SelectField
              label="Etiqueta"
              options={[['', 'Todas'], ...tags.map(({ id, name }) => [id, name] as const)]}
              value={tagId}
              onChange={(value) => set({ tagId: value })}
            />
          )}
          <div className={fieldStyles.pair}>
            <MoneyField
              label="Monto desde"
              value={min}
              onChange={(min) => set({ min })}
              problem={amountProblem(min)}
            />
            <MoneyField
              label="Monto hasta"
              value={max}
              onChange={(max) => set({ max })}
              problem={amountProblem(max)}
            />
          </div>
        </div>
      </Disclosure>
    </search>
  )
}
