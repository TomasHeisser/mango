import { describe, expect, it } from 'vitest'
import {
  findSplitProblem,
  readSplit,
  repeating,
  shareOut,
  splitByHand,
  splitEvenly,
  splitFrom,
} from './split.ts'

it.each([
  [3_000_000, 2, 1_000_000, 1_000_000],
  [1_000, 2, 334, 333],
  [1, 3, 1, 0],
])('divide %i entre %i personas y yo', (total, others, mine, each) => {
  const split = splitEvenly(total, Array(others).fill(1))
  expect(split).toEqual({ mine, others: Array.from({ length: others }, () => each) })
  expect(split.mine + split.others.reduce((sum, cents) => sum + cents, 0)).toBe(total)
})

it.each([
  [
    'redondea a $ 100 para arriba, y mi parte es lo que queda',
    10_000,
    [1, 1],
    [3_400, 3_400, 3_200],
  ],
  ['si ya es redondo no cambia', 9_000, [1, 1], [3_000, 3_000, 3_000]],
  ['quien paga por dos pone el doble', 13_300, [2, 1], [6_800, 3_400, 3_100]],
  ['los centavos del total quedan en mi parte', 10_000.5, [1], [5_100, 4_900.5]],
  ['muy chico para redondear', 200, [1, 1, 1], [50, 50, 50, 50]],
])('%s', (_, total, parts, expected) => {
  const { mine, others } = splitEvenly(total * 100, parts)
  expect([...others, mine].map((cents) => cents / 100)).toEqual(expected)
})

it('si pagó otra persona se redondea lo que le debo, y el resto es de ella', () => {
  const values = { personIds: ['ana', 'beto'], isByHand: false, amounts: {}, payerId: 'beto' }
  const { shares } = readSplit(1_000_000, values)
  expect(shares.mine).toBe(340_000)
  expect(shares.others.map(({ cents }) => cents)).toEqual([340_000, 320_000])
})

it('una división de antes de redondear conserva sus montos, y al repetirla se redondea', () => {
  const owed = ['ana', 'beto'].map((personId) => ({ personId, cents: 333_333 }))
  const saved = splitFrom(1_000_000, owed)
  expect(readSplit(1_000_000, saved).shares.others).toEqual(owed)
  const [first] = readSplit(1_000_000, repeating(saved)).shares.others
  expect(first?.cents).toBe(340_000)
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
  ['redondeado', 1_000_000, [340_000, 340_000], [1, 1]],
  ['redondeado, una persona paga por tres', 1_000_000, [750_000], [3]],
  ['redondeado, dos parejas', 1_700_000, [680_000, 680_000], [2, 2]],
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

describe('shareOut', () => {
  it('reparte todo sin mí, y la última persona pone el resto', () => {
    expect(shareOut(10_000_00, 3)).toEqual([3_400_00, 3_400_00, 3_200_00])
    expect(shareOut(10_000_00, 2)).toEqual([5_000_00, 5_000_00])
  })

  it('un total muy chico va sin redondear', () => {
    expect(shareOut(100_00, 3)).toEqual([33_33, 33_33, 33_34])
  })
})
