// @vitest-environment jsdom
import { cleanup, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import css from './Amount.module.css?raw'
import { Amount } from './Amount.tsx'
import { HideButton } from './HideButton.tsx'

afterEach(cleanup)

const open = (isPrivate = true) =>
  render(
    <>
      <HideButton />
      <p>
        <Amount cents={1_250_000} sign="−" isPrivate={isPrivate} />
      </p>
    </>,
  )
const amount = () => screen.getByRole('paragraph').textContent?.replace(/\u00a0/g, ' ')

it('un toque oculta el saldo sin dejar pistas, y otro los muestra', async () => {
  open()
  expect(amount()).toBe('−$ 12.500')

  await userEvent.click(screen.getByRole('button', { name: 'Ocultar saldos' }))
  expect(amount()).toBe('$ ••••Monto oculto')

  await userEvent.click(screen.getByRole('button', { name: 'Mostrar saldos' }))
  expect(amount()).toBe('−$ 12.500')
})

it('no oculta el detalle: movimientos, categorías ni pendientes', async () => {
  open(false)
  await userEvent.click(screen.getByRole('button', { name: 'Ocultar saldos' }))
  expect(amount()).toBe('−$ 12.500')
  await userEvent.click(screen.getByRole('button', { name: 'Mostrar saldos' }))
})

it('recuerda la preferencia al volver a abrir la app', async () => {
  open()
  await userEvent.click(screen.getByRole('button', { name: 'Ocultar saldos' }))
  cleanup()

  vi.resetModules()
  const { useHiddenAmounts } = await import('./hiddenAmounts.ts')
  expect(renderHook(() => useHiddenAmounts()).result.current).toBe(true)
})

it('dice cuánto mide, con su signo, para achicarse antes que cortarse', () => {
  render(<Amount cents={1_234_567_890} sign="−" />)
  const amount = screen.getByText(/^−\$.12\.345\.678,90$/)
  expect(amount.style.getPropertyValue('--length')).toBe('16')
  expect(css).toMatch(/font-size: min\(\s*1em,/)
  expect(css).toContain('white-space: nowrap')
})
