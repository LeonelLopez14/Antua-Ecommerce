/**
 * Mapeo de producto (slug) a ilustración. Cada tipo de galleta del catálogo es una configuración del
 * sistema de src/illustrations/cookieShapes.ts. La tabla de tipos y variaciones vive en
 * docs/catalogo-visual.md: este archivo la implementa, y un test verifica que cubra todo el catálogo.
 *
 * Los colores de masa y toppings son de MATERIAL (como los de la galleta 3D, src/three/cookie/
 * cookieConfig.ts): la única excepción a la paleta de DESIGN.md, porque no se usan en la UI. Los fondos
 * y las insignias sí salen de los tokens.
 *
 * Sin dependencias de React ni del navegador: lo usan también los scripts (public/ilustraciones/).
 */
import type { Badge, CookieLook, IllustrationOptions, Presentation } from './cookieShapes.ts'

/** Masa clásica (la de la galleta 3D). */
const CLASSIC = { dough: '#D9A066', edge: '#A8642E' }
const CACAO = { dough: '#6B4430', edge: '#4E3022' }

/**
 * Un tipo por producto del catálogo (seed de desarrollo y datos de demostración).
 * `seed` cambia la disposición de chips y migas para que dos productos parecidos no sean idénticos.
 */
export const COOKIE_LOOKS: Readonly<Record<string, CookieLook>> = {
  // --- Seed de desarrollo ---
  'seed-almendras-coco': { dough: '#E8C48F', edge: '#C49455', topping: 'nuts', toppingColor: '#F3E2C2', toppingAccent: '#FFFBE9', toppingCount: 7, texture: 'crumbly', seed: 11 },
  'seed-avellanas-blanco': { ...CLASSIC, topping: 'chunks', toppingColor: '#F5EBD8', toppingAccent: '#8A5A33', toppingCount: 9, texture: 'smooth', seed: 12 },
  'seed-avena-pasas': { dough: '#D3A46B', edge: '#A87A45', topping: 'oats', toppingColor: '#F1DFBE', toppingAccent: '#5A2F3A', toppingCount: 16, texture: 'crumbly', seed: 13 },
  'seed-caja-regalo': { ...CLASSIC, topping: 'chips', toppingColor: '#3A2216', toppingCount: 12, texture: 'smooth', seed: 14 },
  'seed-clasica-chips': { ...CLASSIC, topping: 'chips', toppingColor: '#3A2216', toppingCount: 16, texture: 'smooth', seed: 7 },
  'seed-doble-cacao': { ...CACAO, topping: 'chunks', toppingColor: '#2B1A12', toppingAccent: '#C89A6A', toppingCount: 9, texture: 'cracked', seed: 15 },
  'seed-jengibre': { dough: '#C27E43', edge: '#9A5C2A', topping: 'sprinkles', toppingColor: '#7A3E1C', toppingAccent: '#E8C48F', toppingCount: 14, texture: 'cracked', seed: 16 },
  'seed-limon-amapola': { dough: '#F0D58F', edge: '#CDA85D', topping: 'seeds', toppingColor: '#2E2D2C', toppingCount: 18, texture: 'smooth', seed: 17 },
  'seed-mani': { dough: '#D7A05F', edge: '#A9733A', topping: 'plain', toppingColor: '#A9733A', toppingCount: 0, texture: 'cracked', seed: 18 },
  'seed-temporada': { dough: '#D98B45', edge: '#B56D2E', topping: 'sprinkles', toppingColor: '#FFF2BD', toppingAccent: '#7E8A74', toppingCount: 16, texture: 'smooth', seed: 19 },
  'seed-triple-chocolate': { dough: '#5E3A28', edge: '#43281C', topping: 'chunks', toppingColor: '#2B1A12', toppingAccent: '#F5EBD8', toppingCount: 11, texture: 'cracked', seed: 20 },
  'seed-vainilla-sin-azucar': { dough: '#EDCB91', edge: '#CFA96B', topping: 'plain', toppingColor: '#CFA96B', toppingCount: 0, texture: 'smooth', seed: 21 },
  // --- Datos de demostración ---
  'demo-clasica-chips': { ...CLASSIC, topping: 'chips', toppingColor: '#3A2216', toppingCount: 14, texture: 'smooth', seed: 31 },
  'demo-doble-cacao': { ...CACAO, topping: 'chunks', toppingColor: '#C89A6A', toppingCount: 9, texture: 'cracked', seed: 32 },
  'demo-almendra-naranja': { dough: '#E3B77A', edge: '#C4955A', topping: 'nuts', toppingColor: '#F2D3A2', toppingAccent: '#E8892E', toppingCount: 8, texture: 'crumbly', seed: 33 },
  'demo-coco-limon': { dough: '#EFD9A8', edge: '#D3B77F', topping: 'flakes', toppingColor: '#FFFBE9', toppingAccent: '#E9D36A', toppingCount: 22, texture: 'crumbly', seed: 34 },
  'demo-avena-banana': { dough: '#C9995C', edge: '#A8783F', topping: 'oats', toppingColor: '#F5E3C0', toppingAccent: '#5C3A24', toppingCount: 16, texture: 'crumbly', seed: 35 },
  'demo-mani-cacao': { dough: '#A9714A', edge: '#835535', topping: 'nuts', toppingColor: '#E7C08E', toppingCount: 8, texture: 'cracked', seed: 36 },
  'demo-vainilla-eritritol': { dough: '#EDCB91', edge: '#CFA96B', topping: 'sprinkles', toppingColor: '#B97F45', toppingCount: 12, texture: 'smooth', seed: 37 },
  'demo-datiles-nuez': { dough: '#9C6B45', edge: '#7A5233', topping: 'chunks', toppingColor: '#5C3A24', toppingAccent: '#3E2216', toppingCount: 9, texture: 'crumbly', seed: 38 },
  'demo-calabaza-especias': { dough: '#D98B45', edge: '#B56D2E', topping: 'sprinkles', toppingColor: '#FFF2BD', toppingAccent: '#7A3E1C', toppingCount: 16, texture: 'cracked', seed: 39 },
  'demo-frutilla-blanco': { dough: '#E8C48F', edge: '#C9A06A', topping: 'berries', toppingColor: '#C2414B', toppingAccent: '#F5EBD8', toppingCount: 9, texture: 'smooth', seed: 40 },
  'demo-caja-surtida': { ...CLASSIC, topping: 'chips', toppingColor: '#3A2216', toppingCount: 12, texture: 'smooth', seed: 41 },
  'demo-caja-sin-gluten': { dough: '#E3B77A', edge: '#C4955A', topping: 'nuts', toppingColor: '#F2D3A2', toppingCount: 6, texture: 'crumbly', seed: 42 },
}

/**
 * Etiquetas de cada producto del catálogo (las mismas de los seeds; un test lo verifica). Las usan la
 * página de revisión y la exportación de SVG para dibujar fondo e insignias; en la tienda las
 * etiquetas llegan de la API.
 */
export const CATALOG_TAGS: Readonly<Record<string, readonly string[]>> = {
  'seed-almendras-coco': ['veganas', 'sin-azucar'],
  'seed-avellanas-blanco': ['clasicas'],
  'seed-avena-pasas': ['sin-gluten'],
  'seed-caja-regalo': ['packs'],
  'seed-clasica-chips': ['clasicas'],
  'seed-doble-cacao': ['veganas'],
  'seed-jengibre': ['sin-gluten'],
  'seed-limon-amapola': ['clasicas'],
  'seed-mani': ['clasicas'],
  'seed-temporada': ['clasicas'],
  'seed-triple-chocolate': ['clasicas'],
  'seed-vainilla-sin-azucar': ['sin-azucar'],
  'demo-clasica-chips': ['clasicas'],
  'demo-doble-cacao': ['clasicas'],
  'demo-almendra-naranja': ['sin-gluten'],
  'demo-coco-limon': ['sin-gluten'],
  'demo-avena-banana': ['veganas'],
  'demo-mani-cacao': ['veganas'],
  'demo-vainilla-eritritol': ['sin-azucar'],
  'demo-datiles-nuez': ['sin-azucar', 'veganas'],
  'demo-calabaza-especias': ['de-temporada'],
  'demo-frutilla-blanco': ['de-temporada'],
  'demo-caja-surtida': ['packs', 'clasicas'],
  'demo-caja-sin-gluten': ['packs', 'sin-gluten'],
}

/** Galleta genérica: para un producto que todavía no tiene ilustración propia. */
export const GENERIC_LOOK: CookieLook = { ...CLASSIC, topping: 'chips', toppingColor: '#3A2216', toppingCount: 12, texture: 'smooth', seed: 1 }

/**
 * Fondo por categoría (la primera etiqueta). Tokens de DESIGN.md §2, o una mezcla de un token con
 * `bg` (#FFFBE9) para que la ilustración se distinga de la tarjeta, que es `bg`.
 */
export const CATEGORY_TILES: Readonly<Record<string, string>> = {
  clasicas: '#FFF2BD', // accent-secondary
  'sin-gluten': '#F7F5FF', // surface
  veganas: '#E1E4CD', // accent-tertiary (#A8B89A) al 35 % sobre bg
  'sin-azucar': '#F6EAD6', // dark-accent-main (#D7A46A) al 20 % sobre bg
  'de-temporada': '#F1E7D3', // accent-main (#8D572E) al 12 % sobre bg
  packs: '#FFF2BD', // accent-secondary
}
const DEFAULT_TILE = '#FFF2BD'

/** Etiqueta del catálogo → insignia (cada una tiene su texto en pantalla: TagBadge). */
const TAG_BADGES: Readonly<Record<string, Badge>> = {
  'sin-gluten': 'sin-gluten',
  veganas: 'vegana',
  'sin-azucar': 'sin-azucar',
  'de-temporada': 'temporada',
}

/** Nombre de variante del catálogo (x1, x6, x12) → presentación. Cualquier otra cosa, una galleta. */
export function presentationFor(variantName: string | null | undefined): Presentation {
  return variantName === 'x6' || variantName === 'x12' ? variantName : 'x1'
}

export interface IllustrationInput {
  slug: string
  /** Slugs de las etiquetas (categorías) del producto. */
  tags?: readonly string[]
  /** Nombre de la variante (x1, x6, x12). */
  variantName?: string | null
  bite?: boolean
}

export interface ResolvedIllustration {
  look: CookieLook
  options: IllustrationOptions
  /** false: el slug no está en el mapeo y se usó la genérica. */
  known: boolean
}

const warned = new Set<string>()

/**
 * Configuración de la ilustración de un producto. Si el slug no tiene una propia, devuelve la
 * genérica y, en desarrollo, lo avisa una vez por consola (para agregarla a COOKIE_LOOKS).
 */
export function resolveIllustration({ slug, tags = [], variantName, bite = false }: IllustrationInput): ResolvedIllustration {
  const own = COOKIE_LOOKS[slug]
  if (!own && slug !== '' && !warned.has(slug) && isDev()) {
    warned.add(slug)
    console.warn(`[ilustraciones] "${slug}" no tiene ilustración propia: se usa la genérica (src/illustrations/cookieIllustrations.ts).`)
  }
  const badges = tags.map((tag) => TAG_BADGES[tag]).filter((b): b is Badge => b !== undefined)
  return {
    look: own ?? GENERIC_LOOK,
    known: own !== undefined,
    options: {
      presentation: presentationFor(variantName),
      gift: tags.includes('packs'),
      badges,
      bite,
      tile: CATEGORY_TILES[tags.find((t) => t in CATEGORY_TILES) ?? ''] ?? DEFAULT_TILE,
    },
  }
}

/** Desarrollo: Vite define import.meta.env.DEV; en Node (scripts) no existe y no avisa. */
function isDev(): boolean {
  const env = (import.meta as ImportMeta & { env?: { DEV?: boolean } }).env
  return env?.DEV === true
}
