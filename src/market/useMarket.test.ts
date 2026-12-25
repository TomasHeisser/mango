// @vitest-environment jsdom
import { cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const KEY = 'mango:cotizaciones'
const saved = {
  savedAt: 0,
  rates: [{ day: '2026-12-01', sell: 100_000, buy: 99_000 }],
  inflation: [['2026-11', 2]],
}
const answers = (blue: unknown) =>
  vi.fn(async (url: string) =>
    Response.json(url.includes('blue') ? blue : [{ fecha: '2026-11-30', valor: 3 }]),
  )

// Lo descargado queda en memoria: cada prueba empieza de cero.
async function open() {
  vi.resetModules()
  const { useMarket } = await import('./useMarket.ts')
  return renderHook(() => useMarket())
}

beforeEach(() => localStorage.clear())
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

it('descarga los datos y los guarda, sin mandar nada de la persona', async () => {
  const fetch = answers([{ fecha: '2026-12-23', venta: 1_705, compra: 1_685 }])
  vi.stubGlobal('fetch', fetch)
  const { result } = await open()
  await waitFor(() => expect(result.current?.rates[0]?.sell).toBe(170_500))
  expect(JSON.parse(localStorage.getItem(KEY) ?? '').inflation).toEqual([['2026-11', 3]])
  expect(fetch).toHaveBeenCalledWith(
    'https://api.argentinadatos.com/v1/cotizaciones/dolares/blue',
    { credentials: 'omit', referrerPolicy: 'no-referrer' },
  )
})

it.each([
  ['sin conexión', vi.fn(() => Promise.reject(new Error('sin conexión')))],
  ['si la respuesta viene vacía', answers([])],
])('%s usa lo último que se guardó', async (_, fetch) => {
  localStorage.setItem(KEY, JSON.stringify(saved))
  vi.stubGlobal('fetch', fetch)
  const { result } = await open()
  await waitFor(() => expect(fetch).toHaveBeenCalled())
  expect(result.current).toEqual(saved)
  expect(JSON.parse(localStorage.getItem(KEY) ?? '')).toEqual(saved)
})

it('no vuelve a descargar lo que es de hace un rato', async () => {
  localStorage.setItem(KEY, JSON.stringify({ ...saved, savedAt: Date.now() }))
  const fetch = vi.fn()
  vi.stubGlobal('fetch', fetch)
  const { result } = await open()
  expect(result.current?.inflation).toEqual([['2026-11', 2]])
  expect(fetch).not.toHaveBeenCalled()
})
