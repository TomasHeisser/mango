import { IconChevronDown, IconChevronLeft, IconChevronRight } from '@tabler/icons-react'
import { useId, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import {
  addMonths,
  formatMonth,
  isDay,
  type Month,
  monthNameOf,
  monthOf,
  today,
} from '../shared/dates.ts'
import styles from './MonthPicker.module.css'

/** El mes elegido está en la dirección (`?mes=2026-11`), así funciona el botón Atrás. */
export function useSelectedMonth(): Month {
  const [params] = useSearchParams()
  const selected = params.get('mes') ?? ''
  return isDay(`${selected}-01`) ? selected : monthOf(today())
}

/** La dirección de otro mes. Lo demás que se haya elegido en la pantalla no cambia. */
function useMonthLink() {
  const [params] = useSearchParams()
  return (month: Month) => {
    const target = new URLSearchParams(params)
    target.set('mes', month)
    return `?${target}`
  }
}

type MonthPickerProps = {
  selected: Month
  /** El que se está viendo: por un instante puede ser todavía el anterior. */
  shown: Month
}

/** Va en el encabezado. Al tocar el nombre se elige cualquier mes, sin pasar por los del medio. */
export function MonthPicker({ selected, shown }: MonthPickerProps) {
  const [isChoosing, setIsChoosing] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const id = useId()

  function close() {
    setIsChoosing(false)
    // Lo que tenía el foco deja de existir.
    toggle.current?.focus()
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape cierra el calendario desde cualquiera de sus botones.
    <div
      className={styles.picker}
      onKeyDown={(event) => {
        if (!isChoosing || event.key !== 'Escape') return
        // Cierra solo esto, y no lo que esté abierto al lado.
        event.preventDefault()
        close()
      }}
    >
      <div className={styles.bar}>
        <Arrow to={addMonths(selected, -1)} Icon={IconChevronLeft} />
        <h2 className={styles.name} aria-live="polite">
          <button
            ref={toggle}
            type="button"
            className={`${styles.toggle} pressable`}
            aria-expanded={isChoosing}
            aria-controls={id}
            onClick={() => setIsChoosing(!isChoosing)}
          >
            {/* Sin el "de" entra también con la letra grande. */}
            {formatMonth(shown).replace(' de ', ' ')}
            <IconChevronDown aria-hidden="true" size={18} />
          </button>
        </h2>
        <Arrow to={addMonths(selected, 1)} Icon={IconChevronRight} />
      </div>
      <div id={id} className={styles.calendar} hidden={!isChoosing}>
        {isChoosing && <Calendar key={selected} selected={selected} onChoose={close} />}
      </div>
    </div>
  )
}

/** Si se vino de otra pantalla, cambiar de mes no la aleja: Volver sigue llevando ahí. */
function useKeepingOrigin() {
  const { state } = useLocation()
  return state?.cameFromApp ? { state, replace: true } : {}
}

function Arrow({ to, Icon }: { to: Month; Icon: typeof IconChevronLeft }) {
  const linkTo = useMonthLink()
  const origin = useKeepingOrigin()
  return (
    <Link
      to={linkTo(to)}
      {...origin}
      className={`${styles.arrow} pressable`}
      aria-label={`Ir a ${formatMonth(to)}`}
    >
      <Icon aria-hidden="true" />
    </Link>
  )
}

/** Los doce meses de un año, y las flechas para cambiarlo. */
function Calendar({ selected, onChoose }: { selected: Month; onChoose: () => void }) {
  const [year, setYear] = useState(Number(selected.slice(0, 4)))
  const linkTo = useMonthLink()
  const origin = useKeepingOrigin()
  const months = Array.from({ length: 12 }, (_, index) => addMonths(`${year}-01`, index))

  return (
    <>
      <div className={styles.year}>
        <button
          type="button"
          className={`${styles.arrow} pressable`}
          aria-label="Año anterior"
          onClick={() => setYear(year - 1)}
        >
          <IconChevronLeft aria-hidden="true" />
        </button>
        <strong aria-live="polite">{year}</strong>
        <button
          type="button"
          className={`${styles.arrow} pressable`}
          aria-label="Año siguiente"
          onClick={() => setYear(year + 1)}
        >
          <IconChevronRight aria-hidden="true" />
        </button>
      </div>
      <ul className={styles.months}>
        {months.map((month) => (
          <li key={month}>
            <Link
              to={linkTo(month)}
              {...origin}
              className={`${styles.month} pressable`}
              aria-label={formatMonth(month)}
              aria-current={month === selected ? 'date' : undefined}
              onClick={onChoose}
            >
              {monthNameOf(month).slice(0, 3)}
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
