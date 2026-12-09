import { COOKIE_LOOKS, GENERIC_LOOK } from '../../illustrations/cookieIllustrations'
import type { CookieLook, Topping } from '../../illustrations/cookieShapes'
import { cookieConfig, type CookieConfig } from './cookieConfig'

/**
 * Galleta 3D de cada tipo del catálogo (Fase 19, selector de la Home). Sale de la MISMA ficha que la
 * ilustración (COOKIE_LOOKS): masa, borde, color y cantidad de toppings, textura y semilla. Así cada
 * producto tiene un aspecto 3D propio y reconocible, y si cambia la ilustración cambia el 3D.
 * Tabla completa en docs/guia-paquete-3d.md.
 *
 * La galleta 3D tiene una sola clase de topping (piezas facetadas): lo que cambia entre tipos es su
 * color, tamaño y cantidad (chips chicos y muchos, trozos grandes y pocos, semillas diminutas…).
 */
const TOPPING_SHAPE: Record<Topping, { size: number; count: (n: number) => number; spacing: number }> = {
  chips: { size: 0.075, count: (n) => Math.round(n * 1.6), spacing: 2.1 },
  chunks: { size: 0.12, count: (n) => n + 3, spacing: 2.6 },
  nuts: { size: 0.11, count: (n) => n + 4, spacing: 2.6 },
  flakes: { size: 0.055, count: (n) => n + 14, spacing: 1.6 },
  oats: { size: 0.07, count: (n) => n + 8, spacing: 1.8 },
  seeds: { size: 0.028, count: (n) => n * 4, spacing: 1.4 },
  sprinkles: { size: 0.045, count: (n) => n * 2, spacing: 1.5 },
  berries: { size: 0.09, count: (n) => n + 4, spacing: 2.4 },
  drizzle: { size: 0.05, count: (n) => n * 2, spacing: 1.6 },
  plain: { size: 0.03, count: () => 0, spacing: 1 },
}

/** Relieve según la textura: las agrietadas y las de miga tienen la superficie y el borde más irregulares. */
const TEXTURE: Record<CookieLook['texture'], { surfaceNoise: number; edgeNoise: number; dome: number }> = {
  smooth: { surfaceNoise: 0.022, edgeNoise: 0.05, dome: 0.05 },
  crumbly: { surfaceNoise: 0.032, edgeNoise: 0.075, dome: 0.06 },
  cracked: { surfaceNoise: 0.045, edgeNoise: 0.065, dome: 0.08 },
}

/** Configuración 3D a partir de una ficha. `light`: menos triángulos (teléfonos). */
export function cookie3DFromLook(look: CookieLook, light = false): CookieConfig {
  const topping = TOPPING_SHAPE[look.topping]
  const texture = TEXTURE[look.texture]
  return {
    ...cookieConfig,
    ...texture,
    radialSegments: light ? 72 : 128,
    capSegments: light ? 12 : 20,
    chipCount: topping.count(look.toppingCount),
    chipSize: topping.size,
    chipSpacing: topping.spacing,
    doughColor: look.dough,
    doughEdgeColor: look.edge,
    chipColor: look.toppingColor,
    seed: look.seed,
  }
}

/** La galleta del paquete de siempre: "Clásica con chips" es la protagonista original (cookieConfig). */
const PROTAGONIST_SLUG = 'seed-clasica-chips'

/** Configuración 3D del tipo de un producto (la genérica si el slug no tiene ficha). */
export function cookie3DFor(slug: string, light = false): CookieConfig {
  if (slug === PROTAGONIST_SLUG) {
    return light ? { ...cookieConfig, radialSegments: 72, capSegments: 12 } : cookieConfig
  }
  return cookie3DFromLook(COOKIE_LOOKS[slug] ?? GENERIC_LOOK, light)
}
