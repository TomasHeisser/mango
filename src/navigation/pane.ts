import { createContext, use } from 'react'

type Pane = {
  /** Qué lugar ocupa la pantalla en la computadora. Sin esto, está sola. */
  place?: 'list' | 'detail'
  /** Lo que está abierto al lado de la lista. */
  openPath?: string | undefined
}

export const PaneContext = createContext<Pane>({})
export const usePane = () => use(PaneContext)

/** Lo que necesita una fila que abre su detalle: se marca, y cambiar de fila no llena el historial. */
export function useRow(path: string) {
  const { place, openPath } = usePane()
  return {
    'data-row': place && path,
    'aria-current': openPath === path || undefined,
    replace: openPath !== undefined,
  }
}
