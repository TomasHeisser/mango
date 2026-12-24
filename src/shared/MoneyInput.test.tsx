// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { MoneyInput } from './MoneyInput.tsx'

function Example() {
  const [value, setValue] = useState('')
  return <MoneyInput aria-label="Monto" value={value} onChange={setValue} />
}

const input = () => screen.getByLabelText<HTMLInputElement>('Monto')

beforeEach(() => {
  render(<Example />)
})
afterEach(cleanup)

it('separa los miles mientras se escribe', async () => {
  await userEvent.type(input(), '310000')
  expect(input().value).toBe('310.000')
})

it('al corregir en el medio, el cursor queda entre los mismos números', async () => {
  await userEvent.type(input(), '12500')
  // 12.5|00
  await userEvent.type(input(), '7', { initialSelectionStart: 4 })
  expect(input().value).toBe('125.700')
  expect(input().selectionStart).toBe(5)
})

it('borrar hacia atrás pasa por encima de un punto', async () => {
  await userEvent.type(input(), '12500')
  // 12.|500
  await userEvent.type(input(), '{Backspace}{Backspace}', { initialSelectionStart: 3 })
  expect(input().value).toBe('1.500')
})
