import { useEffect, useSyncExternalStore } from 'react'
import { type Location, useLocation, useNavigate } from 'react-router'
import { TOGETHER } from '../people/partners.ts'
import { fromHere } from './BackLink.tsx'

const KEY = 'mango:atajos'
const listeners = new Set<() => void>()

/** La preferencia es de este dispositivo: no se sincroniza. */
let isOn = localStorage.getItem(KEY) !== 'no'

/** Las letras se pueden apagar: a quien dicta o tiembla se le activarían solas. */
export function setShortcuts(next: boolean) {
  isOn = next
  if (next) localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, 'no')
  for (const listener of listeners) listener()
}

export function useShortcutsOn(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => isOn,
  )
}

/** En una persona, cargar anota una deuda con ella. En la lista, todavía falta elegir con quién. */
const personIn = (pathname: string) => pathname.match(/^\/personas(?:\/(.+))?$/)

/** Con qué se abre la carga desde cada pantalla. */
export function startNew({ pathname, search, state }: Location) {
  const person = personIn(pathname)
  // Con dos personas a la vista falta elegir de cuál es, pero se vuelve a las dos.
  const isTogether =
    person?.[1] !== undefined && new URLSearchParams(search).get('ver') === TOGETHER
  const debt = isTogether ? { personId: '', isTogether } : { personId: person?.[1] ?? '' }
  return {
    isDebt: person !== null,
    // Se carga algo y se sigue con lo que se estaba mirando.
    state: pathname === '/nuevo' ? state : { ...fromHere, ...(person && { debt }) },
  }
}

/** Lo que se tarda en pasar de una fila a otra: al recorrerlas rápido se abre solo la última. */
const SETTLE_MS = 120

const isField = (target: EventTarget | null) =>
  target instanceof HTMLElement && target.matches('input, textarea, select')
const isText = (target: EventTarget | null) =>
  isField(target) && !(target as HTMLElement).matches('[type="radio"], [type="checkbox"]')

/** N carga, / busca, Esc cierra lo abierto, y las flechas recorren la lista que está al lado. */
export function useShortcuts() {
  const navigate = useNavigate()
  const location = useLocation()
  const hasLetters = useShortcutsOn()

  useEffect(() => {
    function press(event: KeyboardEvent) {
      const { key, target, defaultPrevented, isComposing } = event
      if (defaultPrevented || isComposing || event.metaKey || event.ctrlKey || event.altKey) return

      if (key === 'Escape') {
        // La primera vez solo sale del campo, para no perder lo escrito sin querer.
        if (isText(target)) (target as HTMLElement).blur()
        else document.querySelector<HTMLElement>('[data-close]')?.click()
      } else if ((key === 'ArrowDown' || key === 'ArrowUp') && !isField(target)) {
        if (moveInList(key === 'ArrowDown' ? 1 : -1)) event.preventDefault()
      } else if (hasLetters && !isText(target)) {
        if (key.toLowerCase() === 'n' && location.pathname !== '/nuevo') {
          event.preventDefault()
          navigate('/nuevo', { state: startNew(location).state })
        } else if (key === '/') {
          event.preventDefault()
          const box = document.querySelector<HTMLElement>('input[type="search"]')
          if (box) box.focus()
          else navigate('/movimientos/buscar', { state: fromHere })
        }
      }
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [navigate, location, hasLetters])
}

let opening: ReturnType<typeof setTimeout> | undefined

function moveInList(step: number): boolean {
  const rows = [...document.querySelectorAll<HTMLElement>('[data-split] [data-row]')]
  if (rows.length === 0) return false
  const focused = rows.indexOf(document.activeElement as HTMLElement)
  const at = focused >= 0 ? focused : rows.findIndex((row) => row.ariaCurrent === 'true')
  const next = rows[at < 0 ? 0 : at + step]
  if (next) {
    next.focus({ preventScroll: true })
    next.scrollIntoView({ block: 'nearest' })
    clearTimeout(opening)
    opening = setTimeout(() => next.isConnected && next.click(), SETTLE_MS)
  }
  return true
}
