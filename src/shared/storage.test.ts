import { afterEach, expect, it, vi } from 'vitest'
import { keepStorage } from './storage.ts'

afterEach(() => vi.unstubAllGlobals())

it('pide conservar los datos, y no falla si el navegador no puede o se niega', () => {
  const persist = vi.fn(() => Promise.reject(new Error('no')))
  vi.stubGlobal('navigator', { storage: { persist } })
  keepStorage()
  expect(persist).toHaveBeenCalledOnce()

  vi.stubGlobal('navigator', {})
  expect(keepStorage).not.toThrow()
})
