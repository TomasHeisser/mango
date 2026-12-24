// @vitest-environment jsdom
import { cleanup, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, expect, it, vi } from 'vitest'
import { Page } from '../navigation/Page.tsx'
import { Amount } from './Amount.tsx'

afterEach(cleanup)

const open = () =>
  render(
    <MemoryRouter>
      <Page title="Mes">
        <p>
          <Amount cents={1_250_000} sign="−" />
        </p>
      </Page>
    </MemoryRouter>,
  )
const amount = () => screen.getByRole('paragraph').textContent?.replace(/\u00a0/g, ' ')

it('un toque oculta los montos sin dejar pistas, y otro los muestra', async () => {
  open()
  expect(amount()).toBe('−$ 12.500')

  await userEvent.click(screen.getByRole('button', { name: 'Ocultar montos' }))
  expect(amount()).toBe('$ ••••Monto oculto')

  await userEvent.click(screen.getByRole('button', { name: 'Mostrar montos' }))
  expect(amount()).toBe('−$ 12.500')
})

it('recuerda la preferencia al volver a abrir la app', async () => {
  open()
  await userEvent.click(screen.getByRole('button', { name: 'Ocultar montos' }))
  cleanup()

  vi.resetModules()
  const { useHiddenAmounts } = await import('./hiddenAmounts.ts')
  expect(renderHook(() => useHiddenAmounts()).result.current).toBe(true)
})
