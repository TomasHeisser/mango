import { describe, expect, it } from 'vitest'
import css from './tokens.css?raw'

type Mode = 'claro' | 'oscuro'

function readColor(name: string, mode: Mode): string {
  const match = css.match(new RegExp(`--color-${name}: light-dark\\((#\\w{6,8}), (#\\w{6,8})\\)`))
  const color = mode === 'claro' ? match?.[1] : match?.[2]
  if (!color) throw new Error(`Falta el color ${name} en tokens.css`)
  return color
}

/** El color de un grupo, que en tokens.css depende solo de su tono. */
function readTone(name: string, hue: number, mode: Mode): string {
  const color = String.raw`oklch\(([\d.]+) ([\d.]+) var\(--hue\)\)`
  const match = css.match(new RegExp(`--tone-${name}: light-dark\\(${color}, ${color}\\)`))
  const [lightness, chroma] = (mode === 'claro' ? match?.slice(1, 3) : match?.slice(3, 5)) ?? []
  if (!lightness || !chroma) throw new Error(`Falta el color de grupo ${name} en tokens.css`)
  return fromOklch(Number(lightness), Number(chroma), hue)
}

function fromOklch(lightness: number, chroma: number, hue: number): string {
  const angle = (hue * Math.PI) / 180
  const [a, b] = [chroma * Math.cos(angle), chroma * Math.sin(angle)]
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3
  const channels = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ]
  const toHex = (channel: number) => {
    const value = Math.min(1, Math.max(0, channel))
    const light = value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055
    return Math.round(light * 255)
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channels.map(toHex).join('')}`
}

const hues = [...css.matchAll(/--hue: (\d+)/g)].map((match) => Number(match[1]))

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

/** Un color con transparencia sobre otro. */
function over(glass: string, behind: string): string {
  const alpha = Number.parseInt(glass.slice(7), 16) / 255
  const channel = (start: number) => {
    const [top = 0, bottom = 0] = [glass, behind].map((color) =>
      Number.parseInt(color.slice(start, start + 2), 16),
    )
    return Math.round(top * alpha + bottom * (1 - alpha))
      .toString(16)
      .padStart(2, '0')
  }
  return `#${channel(1)}${channel(3)}${channel(5)}`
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
  ['text', 'push'],
  ['on-brand', 'brand'],
  ['on-brand', 'brand-pressed'],
  ['on-accent', 'accent-fill'],
  ['on-accent', 'accent-fill-pressed'],
  ...['text', 'text-muted', 'accent', 'danger', 'good'].flatMap((text): [string, string][] => [
    [text, 'bg-top'],
    [text, 'bg-bottom'],
    [text, 'inset'],
  ]),
  ['text', 'pressed'],
  ['text-muted', 'pressed'],
  ['accent', 'pressed'],
  ['danger', 'pressed'],
  ['good', 'bg'],
  ['good', 'surface'],
  ['good', 'pressed'],
  ['text', 'neutral'],
  ['text', 'neutral-pressed'],
  ['icon', 'neutral'],
  // Un selector.
  ['text-muted', 'track'],
  ['text', 'chosen'],
]

describe.each<Mode>(['claro', 'oscuro'])('contraste en modo %s', (mode) => {
  it.each(pairs)('%s sobre %s llega a 4,5:1', (text, background) => {
    expect(contrast(readColor(text, mode), readColor(background, mode))).toBeGreaterThanOrEqual(4.5)
  })

  // El peor caso: un bloque entero de ese color justo detrás, sin contar que se ve desenfocado.
  it.each(['bg', 'text', 'accent', 'accent-fill', 'danger'])(
    'los textos de la barra se leen con %s detrás',
    (behind) => {
      const bar = over(readColor('glass', mode), readColor(behind, mode))
      expect(contrast(readColor('text', mode), bar)).toBeGreaterThanOrEqual(4.5)
    },
  )

  it('hay un color por cada grupo y uno para las personas', () => {
    expect(new Set(hues).size).toBe(8)
  })

  it.each(hues)('el dibujo de tono %i se distingue de su círculo y de una tarjeta', (hue) => {
    const ink = readTone('ink', hue, mode)
    expect(contrast(ink, readTone('soft', hue, mode))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(ink, readColor('surface', mode))).toBeGreaterThanOrEqual(4.5)
  })

  it.each(hues)('la barra de tono %i llega a 3:1 sobre una tarjeta', (hue) => {
    const fill = readTone('fill', hue, mode)
    expect(contrast(fill, readColor('surface', mode))).toBeGreaterThanOrEqual(3)
  })

  // El signo del monto, que es grande, y los subrayados de la frase.
  it.each(['expense', 'income', 'debt'])('el color de %s llega a 3:1 al cargar', (kind) => {
    for (const background of ['bg-top', 'bg-bottom']) {
      const color = readColor(kind, mode)
      expect(contrast(color, readColor(background, mode))).toBeGreaterThanOrEqual(3)
    }
  })

  it.each(['bg', 'surface'])('el borde de los campos sobre %s llega a 3:1', (background) => {
    const border = readColor('field-border', mode)
    expect(contrast(border, readColor(background, mode))).toBeGreaterThanOrEqual(3)
  })
})
