import { useState } from 'react'
import { CategoryOptions } from '../categories/CategoryOptions.tsx'
import type { Category } from '../categories/category.ts'
import fieldStyles from '../shared/fields.module.css'
import { Field, SelectField } from '../shared/fields.tsx'
import { parseMoney } from '../shared/money.ts'
import styles from './SearchPage.module.css'
import { type Filters, noFilters, type Period, periods } from './search.ts'

type SearchFiltersProps = {
  categories: Category[]
  filters: Filters
  onChange: (filters: Filters) => void
}

const amountProblem = (text: string) =>
  text.trim() && parseMoney(text) === null ? 'Escribí un monto, por ejemplo 12.500' : undefined

export function SearchFilters({ categories, filters, onChange }: SearchFiltersProps) {
  const set = (change: Partial<Filters>) => onChange({ ...filters, ...change })
  const { kinds, methods, period, categoryId, status, min, max } = filters
  const advanced = [period !== 'all', categoryId, status, min.trim() || max.trim()].filter(Boolean)
  // Después de abrir la pantalla, se despliega y se pliega solo al tocarlo.
  const [startsOpen] = useState(advanced.length > 0)
  const hasFilters = advanced.length + kinds.length + methods.length > 0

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
        label="Descripción o categoría"
        type="search"
        autoComplete="off"
        enterKeyHint="search"
        // Con una búsqueda ya hecha, el teclado taparía los resultados.
        autoFocus={filters === noFilters}
        value={filters.text}
        onChange={(event) => set({ text: event.target.value })}
      />
      <div className={styles.chips}>
        {toggle('Gastos', kinds, 'expense', (next) => set({ kinds: next }))}
        {toggle('Ingresos', kinds, 'income', (next) => set({ kinds: next }))}
        {toggle('Banco', methods, 'bank', (next) => set({ methods: next }))}
        {toggle('Efectivo', methods, 'cash', (next) => set({ methods: next }))}
        {hasFilters && (
          <button
            type="button"
            className={styles.clear}
            onClick={() => onChange({ ...noFilters, text: filters.text })}
          >
            Quitar filtros
          </button>
        )}
      </div>
      <details open={startsOpen}>
        <summary className={styles.summary}>
          Más filtros{advanced.length > 0 && ` (${advanced.length})`}
        </summary>
        <div className={styles.advanced}>
          <div className={fieldStyles.row}>
            <SelectField
              label="Período"
              options={[...periods]}
              value={period}
              onChange={(value) => set({ period: value as Period })}
            />
            <SelectField
              label="Estado"
              options={[
                ['', 'Todos'],
                ['confirmed', 'Confirmados'],
                ['pending', 'Pendientes'],
              ]}
              value={status}
              onChange={(value) => set({ status: value as Filters['status'] })}
            />
          </div>
          {period === 'custom' && (
            <div className={fieldStyles.row}>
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
          <SelectField
            label="Categoría"
            options={[['', 'Todas']]}
            value={categoryId}
            onChange={(value) => set({ categoryId: value })}
          >
            <CategoryOptions categories={categories} />
          </SelectField>
          <div className={fieldStyles.row}>
            <Field
              label="Monto desde"
              inputMode="decimal"
              autoComplete="off"
              value={min}
              onChange={(event) => set({ min: event.target.value })}
              problem={amountProblem(min)}
            />
            <Field
              label="Monto hasta"
              inputMode="decimal"
              autoComplete="off"
              value={max}
              onChange={(event) => set({ max: event.target.value })}
              problem={amountProblem(max)}
            />
          </div>
        </div>
      </details>
    </search>
  )
}
