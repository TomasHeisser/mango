import type { ChangeEvent, InputHTMLAttributes } from 'react'
import { groupThousands } from './money.ts'

type MoneyInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  value: string
  onChange: (value: string) => void
}

/** Un campo para montos: separa los miles mientras se escribe. */
export function MoneyInput({ value, onChange, ...input }: MoneyInputProps) {
  function change({ target }: ChangeEvent<HTMLInputElement>) {
    const text = groupThousands(target.value, value)
    if (text !== target.value) {
      const cursor = target.selectionStart ?? target.value.length
      const position = positionBefore(text, target.value.slice(cursor))
      target.value = text
      // Escribir el valor manda el cursor al final: se lo deja entre los mismos números.
      target.setSelectionRange(position, position)
    }
    onChange(text)
  }

  return <input inputMode="decimal" autoComplete="off" {...input} value={value} onChange={change} />
}

/** Dónde empieza en `text` lo que quedaba a la derecha del cursor, sin contar los puntos. */
function positionBefore(text: string, rest: string): number {
  let left = rest.replaceAll('.', '').length
  let position = text.length
  while (left > 0) {
    position -= 1
    if (text[position] !== '.') left -= 1
  }
  // Antes del punto y no después: si no, al borrar hacia atrás no pasaría nada.
  return text[position - 1] === '.' && position < text.length ? position - 1 : position
}
