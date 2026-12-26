import { IconCalendarEvent } from '@tabler/icons-react'
import { useId } from 'react'
import styles from './DateField.module.css'
import { type Day, formatNearDay, isDay, today } from './dates.ts'
import fields from './fields.module.css'
import { Problem } from './fields.tsx'

type DateFieldProps = {
  label: string
  /** Vacía si se la borró desde el calendario. */
  value: Day | ''
  onChange: (value: Day | '') => void
  problem?: string | undefined
}

/**
 * Dice "Hoy", y al tocarlo se abre el calendario del dispositivo. El campo de fecha está encima,
 * invisible: así funciona igual con el dedo, con el teclado y con un lector de pantalla.
 */
export function DateField({ label, value, onChange, problem }: DateFieldProps) {
  const id = useId()
  return (
    <div className={fields.field}>
      <label className={fields.label} htmlFor={id}>
        {label}
      </label>
      <div className={styles.date} data-other={value !== today() || undefined}>
        <span aria-hidden="true">{isDay(value) ? formatNearDay(value) : 'Elegir'}</span>
        <IconCalendarEvent aria-hidden="true" size={20} />
        <input
          id={id}
          type="date"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          // En la computadora, tocar el texto de una fecha no abre el calendario.
          onClick={({ currentTarget }) => openPicker(currentTarget)}
          aria-invalid={Boolean(problem)}
          aria-describedby={`${id}-problem`}
        />
      </div>
      <Problem id={`${id}-problem`}>{problem}</Problem>
    </div>
  )
}

function openPicker(input: HTMLInputElement) {
  try {
    input.showPicker()
  } catch {
    // Ya está abierto, o el navegador no lo permite: el campo se puede usar igual.
  }
}
