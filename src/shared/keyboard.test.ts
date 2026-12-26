// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { trackKeyboard } from './keyboard.ts'

const viewport = Object.assign(new EventTarget(), { height: 800, scale: 1 })
const isMarked = () => document.documentElement.hasAttribute('data-keyboard')

function resize(height: number, scale = 1) {
  Object.assign(viewport, { height, scale })
  viewport.dispatchEvent(new Event('resize'))
}

beforeEach(() => {
  Object.assign(viewport, { height: 800, scale: 1 })
  vi.stubGlobal('visualViewport', viewport)
  vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(800)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('marca la página solo mientras el teclado está abierto', () => {
  const stop = trackKeyboard()
  expect(isMarked()).toBe(false)
  resize(450)
  expect(isMarked()).toBe(true)
  resize(800)
  expect(isMarked()).toBe(false)

  resize(450)
  stop?.()
  expect(isMarked()).toBe(false)
})

it('no confunde el teclado con la barra del navegador ni con acercar la pantalla', () => {
  trackKeyboard()
  resize(710)
  expect(isMarked()).toBe(false)
  resize(400, 2)
  expect(isMarked()).toBe(false)
})
