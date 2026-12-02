import { useSyncExternalStore } from 'react'
import { useThemeStore } from '../stores/themeStore'

const QUERY = '(prefers-color-scheme: dark)'

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(QUERY)
  media.addEventListener('change', onChange)
  return () => media.removeEventListener('change', onChange)
}

const systemDark = (): boolean => window.matchMedia(QUERY).matches

/**
 * Tema efectivo: el que eligió la persona o, con "sistema", el del sistema operativo. Lo usa lo que no
 * puede resolverse con la variante `dark:` de CSS (por ejemplo, los colores de una escena 3D).
 */
export function useIsDarkTheme(): boolean {
  const preference = useThemeStore((state) => state.preference)
  const system = useSyncExternalStore(subscribe, systemDark, () => false)
  return preference === 'dark' || (preference === 'system' && system)
}
