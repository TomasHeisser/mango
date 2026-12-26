import { expect, it } from 'vitest'
import { findSplitProblem, readSplit, splitByHand, splitEvenly, splitFrom } from './split.ts'

it.each([
  [3_000_000, 2, 1_000_000, 1_000_000],
  [1_000, 2, 334, 333],
  [1, 3, 1, 0],
])('divide %i entre %i personas y yo', (total, others, mine, each) => {
  const split = splitEvenly(total, Array(others).fill(1))
  expect(split).toEqual({ mine, others: Array.from({ length: others }, () => each) })
  expect(split.mine + split.others.reduce((sum, cents) => sum + cents, 0)).toBe(total)
})

it('con montos a mano, mi parte es lo que falta', () => {
  expect(splitByHand(1_000, [300, 200])).toEqual({ mine: 500, others: [300, 200] })
})

it('quien paga por dos pone el doble', () => {
  expect(splitEvenly(4_000, [2, 1])).toEqual({ mine: 1_000, others: [2_000, 1_000] })
})

it.each([
  ['partes iguales', 1_000, [333, 333], [1, 1]],
  ['una persona paga por dos', 4_000, [2_000, 1_000], [2, 1]],
  ['una sola persona paga por tres', 4_000, [3_000], [3]],
  ['montos a mano', 4_000, [500, 1_000], undefined],
  ['nada mío', 1_000, [1_000], undefined],
])('reconoce cómo se dividió: %s', (_, total, others, parts) => {
  const owed = others.map((cents, index) => ({ personId: `p${index}`, cents }))
  const split = splitFrom(total, owed)
  expect(split.isByHand).toBe(parts === undefined)
  expect(split.parts && Object.values(split.parts)).toEqual(parts)
  // Se lea como se lea, las partes son las mismas.
  expect(readSplit(total, split).shares.others).toEqual(owed)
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
