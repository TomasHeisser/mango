import { expect, it } from 'vitest'
import { type Copy, sortCopies } from './copies.ts'

/** Una copia por día desde el 1 de enero de 2027, con el día como código. */
const daily = (count: number): Copy[] =>
  Array.from({ length: count }, (_, index) => {
    const day = new Date(Date.UTC(2027, 0, 1 + index)).toISOString().slice(0, 10)
    return { id: day, day }
  })
const ids = (copies: Copy[]) => copies.map(({ id }) => id)

it('conserva los últimos 30 días con copia', () => {
  expect(sortCopies(daily(30)).expired).toEqual([])
  const { daily: kept, expired } = sortCopies(daily(31))
  expect(ids(expired)).toEqual(['2027-01-01'])
  expect(kept).toHaveLength(30)
})

it('la última de cada mes queda para siempre', () => {
  // Lo que hace el script: cada día agrega una y se queda con las diarias.
  let register: Copy[] = []
  const deleted: string[] = []
  for (const copy of daily(120)) {
    const { daily: kept, expired } = sortCopies([...register, copy])
    deleted.push(...ids(expired))
    register = kept
  }
  const left = ids(daily(120)).filter((id) => !deleted.includes(id))
  expect(left.slice(0, -30)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31'])
})

it('dos copias del mismo día cuentan como una, y no se vencen porque pase el tiempo', () => {
  const copies = [
    ...daily(29),
    { id: 'otra', day: '2027-01-29' },
    { id: 'nueva', day: '2028-06-01' },
  ]
  expect(sortCopies(copies).expired).toEqual([])
})
