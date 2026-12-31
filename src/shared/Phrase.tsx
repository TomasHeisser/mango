import type { ReactNode } from 'react'
import { type Day, formatNearDay, isDay, today, weekdayOf } from './dates.ts'
import styles from './Phrase.module.css'

type PhraseProps = {
  /** Cómo empieza: `Gasté`. */
  start: ReactNode
  /** El campo del monto. */
  amount?: ReactNode
  /** Cómo sigue: `en Kiosco hoy, con banco`. */
  children: ReactNode
}

/** Lo que se va a guardar, dicho como se lo contaría: se lee de una vez si está bien. */
export function Phrase({ start, amount, children }: PhraseProps) {
  return (
    <div className={styles.phrase}>
      <div className={styles.line}>{start}</div>
      {amount}
      <div className={styles.line}>{children}</div>
    </div>
  )
}

/** Un dato que se elige en otra parte. Mientras falta, dice qué va ahí. */
export function Blank({ children, missing }: { children: string | undefined; missing: string }) {
  return (
    <span className={styles.blank} data-missing={!children || undefined}>
      <Swap>{children || missing}</Swap>
    </span>
  )
}

type WordProps = {
  /** Qué dato es, para quien no ve la frase completa. */
  label: string
  /** Lo que pasa al tocarla: `Cambiar a efectivo`. */
  hint: string
  children: string
  onClick: () => void
}

/** Un dato con dos valores: tocarlo pasa al otro. */
export function Word({ label, hint, children, onClick }: WordProps) {
  return (
    <button
      type="button"
      className={styles.word}
      aria-label={`${label}: ${children}. ${hint}`}
      onClick={onClick}
    >
      <Swap>{children}</Swap>
    </button>
  )
}

type DateWordProps = {
  value: Day | ''
  onChange: (value: Day | '') => void
  isInvalid: boolean
  describedBy: string
}

/** La fecha en palabras. El campo está encima, invisible: al tocarla se abre el calendario del teléfono. */
export function DateWord({ value, onChange, isInvalid, describedBy }: DateWordProps) {
  return (
    <span className={`${styles.word} pressable`} data-invalid={isInvalid || undefined}>
      <span aria-hidden="true">
        <Swap>{isDay(value) ? dayInWords(value) : 'elegir fecha'}</Swap>
      </span>
      <input
        type="date"
        aria-label="Fecha"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onClick={({ currentTarget }) => {
          try {
            // En la computadora, tocar el texto de una fecha no abre el calendario.
            currentTarget.showPicker()
          } catch {
            // Ya está abierto, o el navegador no lo permite: se puede escribir igual.
          }
        }}
        aria-invalid={isInvalid}
        aria-describedby={describedBy}
      />
    </span>
  )
}

/** `hoy`, `ayer` o `el 20/12`. */
function dayInWords(day: Day) {
  const now = today()
  const near = weekdayOf(day, now)
  return near === 'hoy' || near === 'ayer' ? near : `el ${formatNearDay(day, now)}`
}

/** Con otra clave es otra pieza: la palabra nueva entra en lugar de aparecer de golpe. */
const Swap = ({ children }: { children: string }) => (
  <span key={children} className={styles.swap}>
    {children}
  </span>
)
