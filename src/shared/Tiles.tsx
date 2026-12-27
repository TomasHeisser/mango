import type { ReactNode } from 'react'
import type { Tone } from '../categories/category.ts'
import fields from './fields.module.css'
import { Problem } from './fields.tsx'
import styles from './Tiles.module.css'

export type Tile = {
  value: string
  name: string
  /** Un dibujo o una letra. */
  icon: ReactNode
  tone?: Tone | undefined
}

/** Dos filas de cuatro. Si no entran todas, el último lugar es para verlas. */
export const PLACES = 8

type TilesProps = {
  legend: ReactNode
  tiles: Tile[]
  /** Con una lista se eligen varias. */
  value: string | string[]
  /** Avisa cuál se tocó. */
  onChange: (value: string) => void
  /** El mismo en varias grillas, para que funcionen como una sola elección. */
  name: string
  problem?: string | undefined
  /** Algo más al final, con la misma forma. */
  children?: ReactNode
}

/** Una palabra que puede no entrar en su columna. */
const hasLongWord = (name: string) => name.split(' ').some((word) => word.length > 11)

/** Una grilla para elegir una o varias. Cada cosa se reconoce por su lugar, su dibujo y su color. */
export function Tiles(props: TilesProps) {
  const { legend, tiles, value, onChange, name, problem, children } = props
  const isMany = Array.isArray(value)
  const isChosen = (one: string) => (isMany ? value.includes(one) : one === value)
  return (
    <fieldset className={styles.tiles} aria-describedby={`${name}-problem`}>
      <legend className={fields.label}>{legend}</legend>
      <Problem id={`${name}-problem`}>{problem}</Problem>
      <div className={styles.grid}>
        {tiles.map((tile) => (
          <label key={tile.value} className={`${styles.tile} pressable`} data-tone={tile.tone}>
            <input
              className={fields.radio}
              type={isMany ? 'checkbox' : 'radio'}
              name={name}
              checked={isChosen(tile.value)}
              onChange={() => onChange(tile.value)}
              // Tocar la que ya está marcada la confirma: el navegador no lo avisa como un cambio.
              onClick={() => !isMany && isChosen(tile.value) && onChange(tile.value)}
            />
            <span className={styles.icon} aria-hidden="true">
              {tile.icon}
            </span>
            <span className={styles.name} data-long={hasLongWord(tile.name) || undefined}>
              {tile.name}
            </span>
          </label>
        ))}
        {children}
      </div>
    </fieldset>
  )
}

type TileButtonProps = { name: string; icon: ReactNode; isOpen: boolean; onClick: () => void }

/** Lo último de la grilla: muestra u oculta las que no entraron. */
export function TileButton({ name, icon, isOpen, onClick }: TileButtonProps) {
  return (
    <button type="button" className={styles.tile} aria-expanded={isOpen} onClick={onClick}>
      <span className={styles.icon} aria-hidden="true">
        {icon}
      </span>
      <span className={styles.name}>{name}</span>
    </button>
  )
}
