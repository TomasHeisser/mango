import { expect, it } from 'vitest'
import { selectable, starterCategories } from '../categories/category.ts'
import { type Past, suggestCategory, suggestNotes } from './suggest.ts'

const expenses = selectable(starterCategories, 'expense')
const past = (categoryId: string, ...notes: string[]): Past[] =>
  notes.map((note) => ({ kind: 'expense', categoryId, note }))
const suggest = (note: string, history: Past[]) => suggestCategory(note, history, expenses)

it('propone la que más se usó con descripciones parecidas', () => {
  const history = [
    ...past('salidas', 'pizza en el centro'),
    ...past('delivery', 'Pizza napolitana', 'pizza y empanadas'),
  ]
  expect(suggest('PIZZA para dos', history)).toBe('delivery')
  // Pesa más la que comparte más palabras.
  expect(suggest('pizza centro', history)).toBe('salidas')
})

it('acepta palabras a medio escribir y sin acentos', () => {
  const history = past('verduleria', 'Limón y rúcula')
  expect(suggest('ruc', history)).toBe('verduleria')
  expect(suggest('ru', history)).toBeUndefined()
})

it('con la misma descripción vale lo último que se eligió, así aprende de una corrección', () => {
  const history = [...past('salidas', 'pizza'), ...past('delivery', 'pizza', 'pizza', 'pizza')]
  expect(suggest('Pizza ', history)).toBe('salidas')
})

it('si no hay una clara, no propone nada', () => {
  expect(suggest('pizza grande', [...past('salidas', 'pizza'), ...past('delivery', 'pizza')])).toBe(
    undefined,
  )
  expect(suggest('con los de la', past('salidas', 'con los chicos'))).toBeUndefined()
  expect(suggest('', past('salidas', ''))).toBeUndefined()
})

it('sin historial usa el nombre de la categoría, y nunca una que no se puede elegir', () => {
  expect(suggest('nafta para la ruta', [])).toBe('nafta')
  expect(suggest('pizza', past('ya-no-esta', 'pizza'))).toBeUndefined()
})

it('completa con descripciones anteriores del mismo tipo, sin repetir', () => {
  const history: Past[] = [
    ...past('kiosco', 'Pan y leche', 'campana', 'medio pan', 'pan y leche', 'pan'),
    { kind: 'income', categoryId: 'ventas', note: 'pan casero' },
  ]
  expect(suggestNotes('pan', history, 'expense')).toEqual(['Pan y leche', 'medio pan'])
  expect(suggestNotes('p', history, 'expense')).toEqual([])
})
