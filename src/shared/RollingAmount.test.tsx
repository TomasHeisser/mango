// @vitest-environment jsdom
import { act, cleanup, render, waitFor } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { toggleHiddenAmounts } from './hiddenAmounts.ts'
import { RollingAmount } from './RollingAmount.tsx'

afterEach(cleanup)

const digits = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('[style*="--digit"]'),
]

it('se lee una sola vez, y al cambiar cada número sigue en su lugar', () => {
  const { container, rerender } = render(<RollingAmount cents={99_900} of="dic" />)
  expect(container.textContent?.replace('\u00a0', ' ')).toBe('$ 999')
  const units = digits(container).at(-1)

  rerender(<RollingAmount cents={100_100} of="dic" />)
  expect(container.textContent?.replace('\u00a0', ' ')).toBe('$ 1.001')
  expect(digits(container).map((one) => one.style.getPropertyValue('--digit'))).toEqual([...'1001'])
  // Es la misma pieza, así que gira en lugar de aparecer.
  expect(digits(container).at(-1)).toBe(units)
})

it('al volver a verlo gira desde el monto anterior, salvo que sea de otra cosa', async () => {
  const shown = (container: HTMLElement) =>
    digits(container)
      .map((one) => one.style.getPropertyValue('--digit'))
      .join('')
  render(<RollingAmount cents={50_000} of="dic" />).unmount()

  const again = render(<RollingAmount cents={30_000} of="dic" />)
  expect(shown(again.container)).toBe('500')
  // Se lee el de ahora, no el que está girando.
  expect(again.container.textContent).toContain('300')
  await waitFor(() => expect(shown(again.container)).toBe('300'))

  expect(shown(render(<RollingAmount cents={10_000} of="nov" />).container)).toBe('100')
})

it('con los montos ocultos no deja ver sus números', () => {
  const { container } = render(<RollingAmount cents={99_900} of="dic" />)
  act(toggleHiddenAmounts)
  expect(digits(container)).toEqual([])
  expect(container.textContent).not.toContain('999')
  act(toggleHiddenAmounts)
})
