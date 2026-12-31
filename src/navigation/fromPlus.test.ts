// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { growFromPlus } from './fromPlus.ts'

const { dataset, style } = document.documentElement
let isAllowed = true
let finish: () => void

beforeEach(() => {
  isAllowed = true
  vi.useFakeTimers()
  vi.stubGlobal('matchMedia', () => ({ matches: isAllowed }))
  document.startViewTransition = vi.fn((change: () => Promise<void>) => {
    change()
    return { finished: new Promise<void>((resolve) => (finish = resolve)) }
  }) as never
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
  style.cssText = ''
  delete dataset.task
})

const withPlus = () => {
  document.body.innerHTML = '<a data-plus></a>'
  const rect = { top: 700, left: 300, right: 360, bottom: 760, width: 60 } as DOMRect
  vi.spyOn(document.querySelector('a') as HTMLElement, 'getBoundingClientRect').mockReturnValue(
    rect,
  )
}

it('crece desde donde está el botón, y al terminar no deja rastro', async () => {
  withPlus()
  const go = vi.fn()
  growFromPlus('open', go)
  expect(go).toHaveBeenCalledOnce()
  expect(dataset.task).toBe('open')
  expect(style.getPropertyValue('--plus-top')).toBe('700px')
  finish()
  await vi.runAllTimersAsync()
  expect(dataset.task).toBeUndefined()
})

it('vuelve al mismo lugar aunque el botón no esté a la vista', () => {
  withPlus()
  growFromPlus('open', vi.fn())
  document.body.innerHTML = ''
  growFromPlus('close', vi.fn())
  expect(dataset.task).toBe('close')
  expect(style.getPropertyValue('--plus-size')).toBe('60px')
})

it('con movimiento reducido, o sin saber de dónde salió, solo cambia la pantalla', () => {
  const go = vi.fn()
  growFromPlus('close', go)
  isAllowed = false
  withPlus()
  growFromPlus('open', go)
  expect(go).toHaveBeenCalledTimes(2)
  expect(document.startViewTransition).not.toHaveBeenCalled()
})
