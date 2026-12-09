import { useEffect, useState } from 'react'
import { fetchProducts } from '../api/products'
import { COOKIE_LOOKS } from '../illustrations/cookieIllustrations'

/** Una galleta del selector de la Home: lo mínimo para mostrarla y llevar a su ficha. */
export interface CookieChoice {
  slug: string
  name: string
  /** Primera oración de la descripción. */
  summary: string
  fromPrice: number
  tags: string[]
}

/** Galleta con la que arranca el selector: la protagonista del paquete (cookieConfig) es la clásica. */
export const FEATURED_SLUGS = ['seed-clasica-chips', 'demo-clasica-chips'] as const

const firstSentence = (text: string) => {
  const match = /^.*?[.!?](\s|$)/.exec(text.trim())
  return (match ? match[0] : text).trim()
}

type State = { status: 'loading' | 'error'; items: [] } | { status: 'ready'; items: CookieChoice[] }

/**
 * Las galletas del catálogo que tienen diseño propio (ilustración y 3D), con nombre, descripción corta
 * y precio "desde" de la API. Si la API falla, la lista queda vacía y la Home se ve igual sin selector.
 */
export function useCookieCatalog(enabled = true): State & { initialIndex: number } {
  const [state, setState] = useState<State>({ status: 'loading', items: [] })

  // `enabled`: se pide recién cuando hace falta (el selector no es parte del primer pintado).
  useEffect(() => {
    if (!enabled) return
    const controller = new AbortController()
    fetchProducts(controller.signal)
      .then((products) => {
        const items = products
          .filter((p) => p.isActive && p.slug in COOKIE_LOOKS)
          .map((p) => ({
            slug: p.slug,
            name: p.name,
            summary: firstSentence(p.description.replace(/\s*\(Producto de ejemplo\.\)\s*$/, '')),
            fromPrice: p.fromPrice,
            tags: p.tags.map((t) => t.slug),
          }))
        setState({ status: 'ready', items })
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: 'error', items: [] })
      })
    return () => controller.abort()
  }, [enabled])

  const featured = state.items.findIndex((item) => (FEATURED_SLUGS as readonly string[]).includes(item.slug))
  return { ...state, initialIndex: Math.max(0, featured) }
}
