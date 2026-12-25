import { useEffect, useSyncExternalStore } from 'react'
import { type Market, readInflation, readRates } from './market.ts'

const SOURCE = 'https://api.argentinadatos.com/v1'
const KEY = 'mango:cotizaciones'
/** Cambian una vez por día. */
const FRESH_FOR = 6 * 60 * 60 * 1000

const listeners = new Set<() => void>()
let market: Market | undefined
let isLoading = false

function change(next: Market | undefined) {
  market = next
  for (const listener of listeners) listener()
}

/** Lo último que se descargó, para usar sin conexión. */
function readSaved(): Market | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Market | null
    return saved?.rates?.length && saved.inflation?.length ? saved : undefined
  } catch {
    return undefined
  }
}

async function get(path: string): Promise<unknown> {
  // Solo la dirección: sin cookies ni de qué página se pide.
  const response = await fetch(`${SOURCE}${path}`, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
  if (!response.ok) throw new Error(`La fuente respondió ${response.status}`)
  return response.json()
}

async function refresh() {
  if (isLoading || (market && Date.now() - market.savedAt < FRESH_FOR)) return
  isLoading = true
  try {
    const [rates, inflation] = await Promise.all([
      get('/cotizaciones/dolares/blue').then(readRates),
      get('/finanzas/indices/inflacion').then(readInflation),
    ])
    // Una respuesta vacía no reemplaza lo que ya había.
    if (rates.length === 0 || inflation.length === 0) return
    const next = { savedAt: Date.now(), rates, inflation }
    change(next)
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // Sin conexión, o si la fuente falla, sigue lo guardado: quien lo muestra dice de cuándo es.
  } finally {
    isLoading = false
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** El dólar y la inflación. Mientras no haya ningún dato es `undefined`: nada depende de esto. */
export function useMarket(): Market | undefined {
  useEffect(() => {
    if (!market) change(readSaved())
    refresh()
  }, [])
  return useSyncExternalStore(subscribe, () => market)
}
