import { expect, it } from 'vitest'
import { findSplitProblem, readSplit, splitByHand, splitEvenly } from './split.ts'

it.each([
  [3_000_000, 2, 1_000_000, 1_000_000],
  [1_000, 2, 334, 333],
  [1, 3, 1, 0],
])('divide %i entre %i personas y yo', (total, others, mine, each) => {
  const split = splitEvenly(total, others)
  expect(split).toEqual({ mine, others: Array.from({ length: others }, () => each) })
  expect(split.mine + split.others.reduce((sum, cents) => sum + cents, 0)).toBe(total)
})

it('con montos a mano, mi parte es lo que falta', () => {
  expect(splitByHand(1_000, [300, 200])).toEqual({ mine: 500, others: [300, 200] })
})

it('explica qué falta corregir', () => {
  expect(findSplitProblem(splitByHand(1_000, [1_000]))).toBeUndefined()
  expect(findSplitProblem(splitByHand(1_000, []))).toMatch(/con quién/)
  expect(findSplitProblem(splitByHand(1_000, [500, 0]))).toMatch(/cuánto le toca/)
  expect(findSplitProblem(splitByHand(1_000, [600, 500]))).toMatch(/más que el total/)
})

it('si pagó otra persona, tengo que tener una parte', () => {
  const values = { personIds: ['ana'], isByHand: true, amounts: { ana: '10' }, payerId: 'ana' }
  expect(readSplit(1_000, values).problem).toMatch(/tu parte no puede ser cero/)
  expect(readSplit(1_000, { ...values, payerId: '' }).problem).toBeUndefined()
  // Quien pagó tiene que seguir en la lista.
  expect(readSplit(1_000, { ...values, payerId: 'beto' }).shares.payerId).toBeUndefined()
})
