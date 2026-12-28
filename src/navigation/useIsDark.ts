import { useSyncExternalStore } from 'react'
import { useTheme } from '../shared/theme.ts'

const query = () => window.matchMedia?.('(prefers-color-scheme: dark)')

function subscribe(listener: () => void) {
  const media = query()
  media?.addEventListener('change', listener)
  return () => media?.removeEventListener('change', listener)
}

/** Si se ve en modo oscuro. Con Automático, el dispositivo puede cambiarlo con la app abierta. */
export function useIsDark(): boolean {
  const theme = useTheme()
  const isDeviceDark = useSyncExternalStore(subscribe, () => query()?.matches ?? false)
  return theme === 'auto' ? isDeviceDark : theme === 'dark'
}
