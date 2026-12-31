// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, expect, it } from 'vitest'
import { CategoryPicker } from './CategoryPicker.tsx'
import { starterCategories } from './category.ts'

afterEach(cleanup)

const uses = new Map([
  ['nafta', 9],
  ['salidas', 8],
])
function Picker({ start = '' }: { start?: string }) {
  const [value, setValue] = useState(start)
  return (
    <>
      <button type="button" onClick={() => setValue('futbol')}>
        Sugerir Fútbol
      </button>
      <CategoryPicker
        categories={starterCategories}
        kind="expense"
        value={value}
        onChange={setValue}
        uses={uses}
      />
    </>
  )
}
const shown = () => screen.getAllByRole<HTMLInputElement>('radio').map(({ labels }) => name(labels))
const name = (labels: NodeListOf<HTMLLabelElement> | null) => labels?.[0]?.textContent

it('una elegida que no estaba a la vista ocupa el último lugar, sin correr las demás', async () => {
  render(<Picker />)
  const before = shown()
  expect(before.slice(0, 2)).toEqual(['Nafta', 'Salidas'])
  expect(before).toHaveLength(7)

  await userEvent.click(screen.getByRole('button', { name: 'Sugerir Fútbol' }))
  expect(shown()).toEqual([...before.slice(0, -1), 'Fútbol'])
  // La que se está por tocar sigue en su lugar, antes y después de elegirla.
  await userEvent.click(screen.getByRole('radio', { name: 'Salidas' }))
  expect(shown()).toEqual(before)
})

it('una elegida en Todas queda a la vista, con el foco', async () => {
  render(<Picker />)
  const before = shown()
  await userEvent.click(screen.getByRole('button', { name: 'Todas' }))
  await userEvent.click(screen.getByRole('radio', { name: 'Gimnasio' }))
  expect(shown()).toEqual([...before.slice(0, -1), 'Gimnasio'])
  expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Gimnasio' }))
})
