// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { watchForUpdates } from './updates.ts'

const waiting = { state: 'installed' } as ServiceWorker
const update = vi.fn(() => Promise.reject(new Error('sin conexión')))

function mockServiceWorker(controller: object | null) {
  const registration = { waiting, update, addEventListener: vi.fn() }
  const container = { controller, register: () => Promise.resolve(registration) }
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: container })
}

beforeEach(() => vi.stubEnv('DEV', false))

afterEach(() => {
  vi.unstubAllEnvs()
  update.mockClear()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

it('avisa si quedó una versión nueva esperando', async () => {
  mockServiceWorker({})
  const onReady = vi.fn()
  const stop = watchForUpdates(onReady)
  await vi.waitFor(() => expect(onReady).toHaveBeenCalledWith(waiting))
  stop()
})

it('no avisa en la primera instalación', async () => {
  mockServiceWorker(null)
  const onReady = vi.fn()
  const stop = watchForUpdates(onReady)
  await new Promise((resolve) => setTimeout(resolve))
  expect(onReady).not.toHaveBeenCalled()
  stop()
})

it('busca versiones al volver a la app y deja de hacerlo al cerrarse', async () => {
  mockServiceWorker(null)
  const stop = watchForUpdates(vi.fn())
  await new Promise((resolve) => setTimeout(resolve))

  document.dispatchEvent(new Event('visibilitychange'))
  expect(update).toHaveBeenCalledTimes(1)

  stop()
  document.dispatchEvent(new Event('visibilitychange'))
  expect(update).toHaveBeenCalledTimes(1)
})

it('no hace nada si el navegador no lo admite', () => {
  expect(() => watchForUpdates(vi.fn())()).not.toThrow()
})
