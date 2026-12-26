import { describe, expect, it } from 'vitest'
import css from './tokens.css?raw'

type Mode = 'claro' | 'oscuro'

function readColor(name: string, mode: Mode): string {
  const match = css.match(new RegExp(`--color-${name}: light-dark\\((#\\w{6}), (#\\w{6})\\)`))
  const color = mode === 'claro' ? match?.[1] : match?.[2]
  if (!color) throw new Error(`Falta el color ${name} en tokens.css`)
  return color
}

/** Luminancia relativa según WCAG 2.2. */
function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((start) => {
    const channel = Number.parseInt(hex.slice(start, start + 2), 16) / 255
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrast(a: string, b: string): number {
  const [dark = 0, light = 0] = [luminance(a), luminance(b)].sort((x, y) => x - y)
  return (light + 0.05) / (dark + 0.05)
}

const pairs: [text: string, background: string][] = [
  ['text', 'bg'],
  ['text', 'surface'],
  ['text-muted', 'bg'],
  ['text-muted', 'surface'],
  ['accent', 'bg'],
  ['accent', 'surface'],
  ['accent', 'accent-soft'],
  ['danger', 'bg'],
  ['danger', 'surface'],
  ['on-accent', 'accent-fill'],
  ['on-accent', 'accent-fill-pressed'],
  ['text', 'pressed'],
  ['text-muted', 'pressed'],
  ['accent', 'pressed'],
  ['danger', 'pressed'],
  // El fondo de las pestañas de Análisis.
  ['text-muted', 'border'],
]

describe.each<Mode>(['claro', 'oscuro'])('contraste en modo %s', (mode) => {
  it.each(pairs)('%s sobre %s llega a 4,5:1', (text, background) => {
    expect(contrast(readColor(text, mode), readColor(background, mode))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(['bg', 'surface'])('el borde de los campos sobre %s llega a 3:1', (background) => {
    const border = readColor('field-border', mode)
    expect(contrast(border, readColor(background, mode))).toBeGreaterThanOrEqual(3)
  })
})
