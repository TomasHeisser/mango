// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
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
