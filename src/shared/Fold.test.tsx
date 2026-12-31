// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Disclosure } from './Disclosure.tsx'
import { Fold } from './Fold.tsx'

type Fake = { onfinish?: () => void; cancel: () => void }
let animations: Fake[] = []

beforeEach(() => {
  animations = []
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  Element.prototype.animate = vi.fn(() => {
    const animation: Fake = { cancel: vi.fn() }
    animations.push(animation)
    return animation as never
  })
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  Reflect.deleteProperty(Element.prototype, 'animate')
})

const finish = () => act(async () => animations.at(-1)?.onfinish?.())
const frame = () => act(() => new Promise(requestAnimationFrame))

it('lo que se cierra se va al terminar, y mientras tanto no se puede tocar', async () => {
  const { rerender } = render(<Fold isOpen>Detalle</Fold>)
  // Lo que ya estaba abierto no se mueve al entrar.
  expect(animations).toHaveLength(0)
  rerender(<Fold isOpen={false}>Detalle</Fold>)
  expect(screen.getByText('Detalle').hasAttribute('inert')).toBe(true)
  await finish()
  expect(screen.queryByText('Detalle')).toBeNull()
})

it('con movimiento reducido se cierra en el momento', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  const { rerender } = render(<Fold isOpen>Detalle</Fold>)
  rerender(<Fold isOpen={false}>Detalle</Fold>)
  expect(screen.queryByText('Detalle')).toBeNull()
  expect(animations).toHaveLength(0)
})

it('un desplegable se cierra al terminar, y si se lo vuelve a tocar antes queda abierto', async () => {
  render(<Disclosure summary="Más">Detalle</Disclosure>)
  const details = screen.getByRole('group') as HTMLDetailsElement
  const summary = screen.getByText('Más')
  await userEvent.click(summary)
  await frame()
  expect(details.open).toBe(true)
  await finish()

  await userEvent.click(summary)
  expect(details.open).toBe(true)
  await userEvent.click(summary)
  await finish()
  expect(details.open).toBe(true)

  await userEvent.click(summary)
  await finish()
  expect(details.open).toBe(false)

  // Dos toques antes del primer cuadro: gana el último.
  await act(async () => {
    summary.click()
    summary.click()
  })
  const before = animations.length
  await frame()
  expect(animations).toHaveLength(before)
  await finish()
  expect(details.open).toBe(false)
})
