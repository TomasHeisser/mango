import { type PointerEvent, useState } from 'react'
import { formatMonth, type Month } from '../shared/dates.ts'
import { useHiddenAmounts } from '../shared/hiddenAmounts.ts'
import { type Currency, formatMoney } from '../shared/money.ts'
import styles from './Analysis.module.css'

/** `reference` es contra lo que se compara, si hay algo. Sin valor, la línea se corta. */
export type Point = { month: Month; cents: number | undefined; reference?: number }

type LineChartProps = {
  /** De qué se trata, para quien no lo ve. */
  label: string
  points: Point[]
  currency: Currency
  selected: number
  onSelect: (index: number) => void
}

/**
 * Una línea en el tiempo. Se recorre con el dedo, el mouse o las flechas: quien la usa muestra
 * arriba el valor elegido, así no lo tapa la mano.
 */
export function LineChart({ label, points, currency, selected, onSelect }: LineChartProps) {
  const [isDragging, setIsDragging] = useState(false)
  const isHidden = useHiddenAmounts()
  const values = points.flatMap(({ cents, reference }) => [cents, reference].filter(isNumber))
  const { low, high, ticks } = scaleOf(values)
  const xOf = (index: number) => (points.length > 1 ? (index / (points.length - 1)) * 100 : 50)
  const yOf = (cents: number) => ((high - cents) / (high - low)) * 100

  function pick(event: PointerEvent<HTMLElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect()
    const ratio = Math.min(Math.max((event.clientX - left) / width, 0), 1)
    onSelect(Math.round(ratio * (points.length - 1)))
  }

  const at = points[selected]
  const first = points[0]
  const last = points.at(-1)
  return (
    <div>
      <div
        className={styles.chart}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          setIsDragging(true)
          pick(event)
        }}
        onPointerMove={(event) => (isDragging || event.pointerType === 'mouse') && pick(event)}
        onPointerUp={() => setIsDragging(false)}
        onPointerCancel={() => setIsDragging(false)}
      >
        {ticks.map((cents) => (
          <span
            key={cents}
            className={styles.tick}
            style={{ top: `${yOf(cents)}%` }}
            aria-hidden="true"
          >
            <span>{isHidden ? '••' : roughly(cents / 100)}</span>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className={styles.reference} d={pathOf(points.map(({ reference }) => reference))} />
          <path className={styles.line} d={pathOf(points.map(({ cents }) => cents))} />
        </svg>
        {at && (
          <span className={styles.cross} style={{ left: `${xOf(selected)}%` }} aria-hidden="true">
            {at.cents !== undefined && (
              <span className={styles.dot} style={{ top: `${yOf(at.cents)}%` }} />
            )}
          </span>
        )}
        <input
          type="range"
          className="visually-hidden"
          aria-label={label}
          aria-valuetext={at && describe(at)}
          min={0}
          max={points.length - 1}
          value={selected}
          onChange={(event) => onSelect(Number(event.target.value))}
        />
      </div>
      {first && last && first !== last && (
        <div className={styles.ends} aria-hidden="true">
          <span>{formatMonth(first.month)}</span>
          <span>{formatMonth(last.month)}</span>
        </div>
      )}
    </div>
  )

  function describe({ month, cents }: Point) {
    if (cents === undefined) return `${formatMonth(month)}: sin datos`
    return `${formatMonth(month)}: ${isHidden ? 'monto oculto' : formatMoney(cents, currency)}`
  }

  function pathOf(cents: (number | undefined)[]) {
    return cents
      .map((value, index) => {
        if (value === undefined) return ''
        const start = cents[index - 1] === undefined ? 'M' : 'L'
        return `${start}${xOf(index).toFixed(2)} ${yOf(value).toFixed(2)}`
      })
      .join('')
  }
}

const grouped = new Intl.NumberFormat('es-AR')

/** `1,5 M` o `500 mil`: en el eje alcanza con una idea, y el valor exacto está arriba. */
export function roughly(value: number): string {
  const size = Math.abs(value)
  if (size >= 1_000_000) return `${grouped.format(value / 1_000_000)} M`
  return size >= 10_000 ? `${grouped.format(value / 1_000)} mil` : grouped.format(value)
}

const isNumber = (value: number | undefined) => value !== undefined

/** Un eje que incluye el cero, con marcas en números redondos. */
export function scaleOf(values: number[]): { low: number; high: number; ticks: number[] } {
  const [min, max] = [Math.min(0, ...values), Math.max(0, ...values)]
  const rough = (max - min || 100) / 3
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = Math.max(([1, 2, 5, 10].find((one) => one * power >= rough) ?? 10) * power, 100)
  const low = Math.floor(min / step) * step
  const high = Math.max(Math.ceil(max / step) * step, low + step)
  const count = Math.round((high - low) / step)
  return { low, high, ticks: Array.from({ length: count + 1 }, (_, i) => low + i * step) }
}
