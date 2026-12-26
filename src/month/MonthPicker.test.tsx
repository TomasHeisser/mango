// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { MonthPicker, useSelectedMonth } from './MonthPicker.tsx'

function Screen() {
  const month = useSelectedMonth()
  return (
    <>
      <MonthPicker selected={month} shown={month} />
      <output>{useLocation().search}</output>
    </>
  )
}

beforeEach(() => {
  render(
    <MemoryRouter initialEntries={['/analisis?en=dolares&mes=2026-12']}>
      <Screen />
    </MemoryRouter>,
  )
})
afterEach(cleanup)

const toggle = () => screen.getByRole('button', { name: /^\w+ 20\d\d$/ })

it('llega a un mes lejano sin pasar por los del medio, y conserva lo demás', async () => {
  await userEvent.click(toggle())
  expect(screen.getByRole('link', { current: 'date' }).textContent).toBe('dic')
  await userEvent.click(screen.getByRole('button', { name: 'Año anterior' }))
  await userEvent.click(screen.getByRole('link', { name: 'Noviembre de 2025' }))

  expect(screen.getByRole('status').textContent).toBe('?en=dolares&mes=2025-11')
  expect(toggle().textContent).toBe('Noviembre 2025')
  expect(screen.queryByRole('button', { name: 'Año anterior' })).toBeNull()
  expect(document.activeElement).toBe(toggle())
})

it('Escape cierra el calendario sin cambiar de mes', async () => {
  await userEvent.click(toggle())
  await userEvent.click(screen.getByRole('button', { name: 'Año siguiente' }))
  await userEvent.keyboard('{Escape}')
  expect(toggle().getAttribute('aria-expanded')).toBe('false')
  expect(toggle().textContent).toBe('Diciembre 2026')
})
