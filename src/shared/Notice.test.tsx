// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Notice } from './Notice.tsx'
import { closeNotice, showNotice } from './notices.ts'

const notice = (text: string) => screen.getByText(text).parentElement
const isVisible = (text: string) => notice(text)?.getAttribute('aria-hidden') === 'false'
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms))

beforeEach(() => {
  vi.useFakeTimers()
  closeNotice()
  render(<Notice />)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

it('se cierra solo, y los errores esperan a que los cierren', () => {
  act(() => showNotice({ text: 'Gasto guardado' }))
  expect(isVisible('Gasto guardado')).toBe(true)
  wait(5000)
  expect(isVisible('Gasto guardado')).toBe(false)

  act(() => showNotice({ text: 'No se pudo guardar', isError: true }))
  wait(60_000)
  expect(isVisible('No se pudo guardar')).toBe(true)
})

it('no se va mientras se tiene el mouse encima', () => {
  act(() => showNotice({ text: 'Gasto guardado' }))
  const element = notice('Gasto guardado')
  if (!element) throw new Error('Falta el aviso')
  fireEvent.pointerEnter(element)
  wait(60_000)
  expect(isVisible('Gasto guardado')).toBe(true)
  fireEvent.pointerLeave(element)
  wait(5000)
  expect(isVisible('Gasto guardado')).toBe(false)
})

it('si se repite el mismo texto, es un aviso nuevo', () => {
  act(() => showNotice({ text: 'Gasto guardado' }))
  const first = notice('Gasto guardado')
  act(() => showNotice({ text: 'Gasto guardado' }))
  expect(notice('Gasto guardado')).not.toBe(first)
})

it('espera mientras se está en otra aplicación', () => {
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
  act(() => showNotice({ text: 'Gasto borrado' }))
  fireEvent(document, new Event('visibilitychange'))
  wait(60_000)
  expect(isVisible('Gasto borrado')).toBe(true)

  hidden.mockReturnValue(false)
  fireEvent(document, new Event('visibilitychange'))
  wait(5000)
  expect(isVisible('Gasto borrado')).toBe(false)
})

describe('al deslizarlo', () => {
  function slide(text: string, to: number) {
    const element = notice(text)
    if (!element) throw new Error('Falta el aviso')
    element.setPointerCapture = vi.fn()
    const at = (clientY: number) => ({ pointerId: 1, isPrimary: true, clientY })
    fireEvent.pointerDown(element, at(100))
    fireEvent.pointerMove(element, at(to))
    return { element, release: () => fireEvent.pointerUp(element, at(to)) }
  }

  it('sigue al dedo y se cierra si se lo sube', () => {
    act(() => showNotice({ text: 'Gasto guardado' }))
    const { element, release } = slide('Gasto guardado', 60)
    expect(element.style.transform).toBe('translateY(-40px)')
    expect(isVisible('Gasto guardado')).toBe(true)
    release()
    expect(isVisible('Gasto guardado')).toBe(false)
  })

  it('hacia abajo no se cierra, y un toque sigue siendo un toque', () => {
    act(() => showNotice({ text: 'Gasto guardado' }))
    const { element, release } = slide('Gasto guardado', 200)
    release()
    expect(isVisible('Gasto guardado')).toBe(true)
    expect(element.style.transform).toBe('')

    const tap = slide('Gasto guardado', 96)
    tap.release()
    expect(tap.element.setPointerCapture).not.toHaveBeenCalled()
    expect(isVisible('Gasto guardado')).toBe(true)
  })
})
