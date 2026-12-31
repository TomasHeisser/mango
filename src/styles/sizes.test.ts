import { expect, it } from 'vitest'
import page from '../../index.html?raw'
import fields from '../shared/fields.module.css?raw'
import base from './base.css?raw'
import tokens from './tokens.css?raw'

const styles = import.meta.glob<string>('../**/*.css', {
  query: '?raw',
  import: 'default',
  eager: true,
})

/** La letra más chica que se elige en Ajustes del iPhone. */
const SMALLEST_ROOT = 14

it('lo que se toca mide 44 px o más, también con la letra más chica', () => {
  expect(tokens).toMatch(/--size-touch: max\(44px, /)
  const small = Object.entries(styles).flatMap(([path, css]) =>
    [...css.matchAll(/min-height: ([\d.]+)rem;/g)]
      .filter(([, height]) => Number(height) * SMALLEST_ROOT < 44)
      .map(([rule]) => `${path} ${rule}`),
  )
  // El botón de una fila se ve más bajo, y se toca también por fuera de su borde.
  expect(small).toEqual(['../shared/buttons.module.css min-height: 2.125rem;'])
})

it('los campos no bajan de 16 px, y se puede acercar la pantalla', () => {
  expect(base).toMatch(/textarea \{\s+font-size: max\(1em, 16px\);/)
  // El monto se achica para entrar, pero hasta ahí.
  expect(fields).toMatch(/clamp\(\s+16px,/)
  expect(page).not.toMatch(/user-scalable|maximum-scale/)
})
