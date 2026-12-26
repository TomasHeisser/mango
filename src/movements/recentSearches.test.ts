// @vitest-environment jsdom
import { beforeEach, expect, it } from 'vitest'
import { readSearches, rememberSearch } from './recentSearches.ts'

beforeEach(() => localStorage.clear())

it('guarda las tres últimas, sin repetir ni las muy cortas', () => {
  for (const text of ['cena', 'p', 'regalo', ' Pádel ', 'cena', '', 'luz', 'padel']) {
    rememberSearch(text)
  }
  expect(readSearches()).toEqual(['padel', 'luz', 'cena'])
})

it('si lo guardado no se entiende, empieza de nuevo', () => {
  localStorage.setItem('mango-busquedas', '{')
  expect(readSearches()).toEqual([])
})
