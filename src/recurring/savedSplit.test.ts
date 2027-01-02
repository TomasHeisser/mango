import { expect, it } from 'vitest'
import { noSplit } from '../people/split.ts'
import { isSavedSplit, splitFromText, splitToText } from './savedSplit.ts'

it('guarda las partes, y vuelve igual', () => {
  const split = { ...noSplit, personIds: ['ana', 'beto'], parts: { ana: 1, beto: 2 } }
  expect(splitToText(split)).toBe('ana=1,beto=2')
  expect(splitFromText('ana=1,beto=2')).toEqual(split)
  // Sin tocar las partes, es una cada uno. Quién paga se dice al pagarlo.
  expect(splitToText({ ...noSplit, personIds: ['ana'], payerId: 'ana' })).toBe('ana=1')
})

it('guarda los montos escritos a mano', () => {
  const split = { ...noSplit, personIds: ['ana'], isByHand: true, amounts: { ana: '5.000,50' } }
  expect(splitToText(split)).toBe('ana=$500050')
  expect(splitFromText('ana=$500050')).toEqual(split)
})

it('sin nadie queda vacío', () => {
  expect(splitToText(noSplit)).toBe('')
  expect(splitFromText('').personIds).toEqual([])
})

it('reconoce lo que no se puede guardar', () => {
  for (const text of ['', 'ana=1', 'ana=3,beto=$100']) expect(isSavedSplit(text)).toBe(true)
  const wrong = [5, 'ana', 'ana=0', 'ana=4', 'ana=$0', '=1', 'ana=1,', `${'a'.repeat(65)}=1`]
  for (const text of wrong) expect(isSavedSplit(text)).toBe(false)
})
