import { expect, it } from 'vitest'
import { initialOf } from './initial.ts'

it.each([
  ['ana', 'A'],
  ['ñata', 'Ñ'],
  // La tilde como un signo aparte, igual que la escriben algunos teclados.
  ['e\u0301lida', 'E\u0301'],
  ['🥭 Mango', '🥭'],
  ['👩🏽‍🚀 Ana', '👩🏽‍🚀'],
  ['🇦🇷 Tía', '🇦🇷'],
  ['  beto', 'B'],
  ['', ''],
])('de «%s» toma «%s»', (name, initial) => {
  expect(initialOf(name)).toBe(initial)
})
