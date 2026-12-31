const symbols = new Intl.Segmenter('es', { granularity: 'grapheme' })

/**
 * La inicial de un nombre, para su círculo. Un emoji, o una letra con su acento, puede estar hecho de
 * varias partes: se toma el símbolo completo, porque una parte suelta se vería como un signo roto.
 */
export function initialOf(name: string): string {
  const [first] = symbols.segment(name.trim())
  return first?.segment.toUpperCase() ?? ''
}
