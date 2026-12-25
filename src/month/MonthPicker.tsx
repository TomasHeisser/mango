import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { Link, useSearchParams } from 'react-router'
import { addMonths, formatMonth, isDay, type Month, monthOf, today } from '../shared/dates.ts'
import styles from './MonthPicker.module.css'

/** El mes elegido está en la dirección (`?mes=2026-11`), así funciona el botón Atrás. */
export function useSelectedMonth(): Month {
  const [params] = useSearchParams()
  const selected = params.get('mes') ?? ''
  return isDay(`${selected}-01`) ? selected : monthOf(today())
}

type MonthPickerProps = {
  selected: Month
  /** El que se está viendo: por un instante puede ser todavía el anterior. */
  shown: Month
}

export function MonthPicker({ selected, shown }: MonthPickerProps) {
  const previous = addMonths(selected, -1)
  const next = addMonths(selected, 1)
  const [params] = useSearchParams()

  // Lo demás que se haya elegido en la pantalla no cambia.
  function to(month: Month) {
    const target = new URLSearchParams(params)
    target.set('mes', month)
    return `?${target}`
  }

  return (
    <div className={styles.picker}>
      <Link
        to={to(previous)}
        className={`${styles.arrow} pressable`}
        aria-label={`Ir a ${formatMonth(previous)}`}
      >
        <IconChevronLeft aria-hidden="true" />
      </Link>
      <h2 aria-live="polite">{formatMonth(shown)}</h2>
      <Link
        to={to(next)}
        className={`${styles.arrow} pressable`}
        aria-label={`Ir a ${formatMonth(next)}`}
      >
        <IconChevronRight aria-hidden="true" />
      </Link>
    </div>
  )
}
