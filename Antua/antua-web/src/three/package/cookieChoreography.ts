/**
 * Coreografía de las galletas como funciones PURAS del progreso (Fase 20): la escena solo aplica lo que
 * devuelven, y los tests muestrean toda la animación y comprueban numéricamente que ninguna galleta
 * atraviesa el paquete ni a otra (cookieChoreography.test.ts). Guía: docs/guia-paquete-3d.md.
 *
 * Coordenadas: las del paquete ("bolsa") son las de su malla, antes de bajar o inclinarse; las de la
 * escena incluyen el descenso (packageY) y la inclinación (tilt) de packageFrame. La flotación en
 * reposo no entra acá: es cero desde que empieza el rasgado y la escena la aplica igual a la bolsa
 * y a las galletas que lleva adentro.
 */
import type { Vec3 } from './collision'
import { CAROUSEL_CENTER, clamp01, easeInOutCubic, packageFrame, smoothstep, within } from './packageTimeline'

/**
 * Lo que ocupa una galleta 3D a escala 1, para todos los tipos del catálogo: el disco (radio con el
 * ruido del borde) y su espesor (masa, domo, relieve y chips). Un test lo verifica contra la geometría
 * real de cada tipo (cookieBounds.test.ts).
 */
export const COOKIE_BOUNDS = { radius: 1.1, top: 0.36, bottom: -0.16 } as const

/** La caja de una galleta en sus coordenadas: centro (corrido hacia arriba: domo y chips) y medidas. */
export const COOKIE_BOX = {
  center: [0, (COOKIE_BOUNDS.top + COOKIE_BOUNDS.bottom) / 2, 0] as Vec3,
  half: [COOKIE_BOUNDS.radius, (COOKIE_BOUNDS.top - COOKIE_BOUNDS.bottom) / 2, COOKIE_BOUNDS.radius] as Vec3,
}

/** Inclinación final de las galletas (hacia la cámara), la misma que la galleta 3D de siempre. */
export const COOKIE_TILT = 0.85

export interface CookiePose {
  position: Vec3
  /** Euler 'XYZ', en radianes. La galleta está acostada en XZ (su espesor va en Y). */
  rotation: Vec3
  scale: number
  /** 0 a 1: se aplica como escala (las galletas no son transparentes); 0 = no se dibuja. */
  opacity: number
  /** Dónde está: adentro de la bolsa, subiendo dentro de ella, en vuelo o en su lugar del carrusel. */
  phase: 'inside' | 'rising' | 'flying' | 'placed'
}

// ---------------------------------------------------------------------------------------------
// Carrusel (selector del final y abanico de salida: son la misma disposición)
// ---------------------------------------------------------------------------------------------

/** Ajustes del carrusel. Las separaciones salen del radio real × la escala, no de valores fijos. */
export const CAROUSEL = {
  /** La galleta del centro: lugar y escala. La cámara del final mira acá. */
  center: CAROUSEL_CENTER,
  scale: 0.62,
  /** Escala relativa de las vecinas: |k| = 1 y |k| = 2 (la del centro es 1). */
  neighbors: [0.62, 0.45] as const,
  /** Teléfonos: vecinas más chicas (la pantalla es angosta). */
  neighborsCompact: [0.5, 0.36] as const,
  /** Aire entre bordes vecinos (unidades de escena). */
  gap: 0.08,
  /** Cuánto bajan y retroceden las vecinas por cada lugar. */
  drop: 0.12,
  depth: 0.45,
  /** Cuántas se ven a cada lado (k de -2 a 2: cinco a la vez). */
  side: 2,
} as const

/** Posición relativa k de la galleta i respecto de `current`, con vuelta circular, en (-N/2, N/2]. */
export function relativeIndex(i: number, current: number, count: number): number {
  if (count <= 1) return 0
  let k = (((i - current) % count) + count) % count
  if (k > count / 2) k -= count
  return k
}

/** Hasta dónde llega el carrusel: con pocas galletas, se apagan antes del salto de la vuelta circular. */
const edgeOf = (count: number) => Math.min(CAROUSEL.side + 0.5, count / 2)

/** Desvanecimiento en el borde del carrusel: 1 adentro, 0 en el borde (antes del salto circular). */
export const fadeOf = (distance: number, count: number) => clamp01((edgeOf(count) - Math.abs(distance)) / 0.5)

/** Escala relativa según la distancia al centro, ya con el desvanecimiento en el borde. */
export function relativeScale(distance: number, count: number, compact = false): number {
  const [s1, s2] = compact ? CAROUSEL.neighborsCompact : CAROUSEL.neighbors
  const u = Math.abs(distance)
  const base = u <= 1 ? 1 + (s1 - 1) * u : u <= 2 ? s1 + (s2 - s1) * (u - 1) : s2 + (s2 * 0.6 - s2) * Math.min(1, u - 2)
  return base * fadeOf(u, count)
}

/**
 * Distancia horizontal del centro hasta la posición k (k ≥ 0). Se integra la "pendiente" 2·R·escala
 * evaluada una posición más adentro: como la escala nunca crece hacia afuera, entre k y k+1 siempre
 * hay al menos R·(escala(k) + escala(k+1)) + gap, para cualquier k real. Por eso dos vecinas nunca se
 * cruzan, ni en reposo ni a mitad de un cambio.
 */
const offsetCache = new Map<string, Float64Array>()
const STEP = 0.01
function horizontalOffset(distance: number, count: number, compact: boolean): number {
  const key = `${count}|${compact}`
  let table = offsetCache.get(key)
  if (!table) {
    const n = Math.ceil((CAROUSEL.side + 1) / STEP) + 1
    table = new Float64Array(n)
    const R = COOKIE_BOUNDS.radius * CAROUSEL.scale
    for (let j = 1; j < n; j++) {
      const u = (j - 0.5) * STEP
      const slope = 2 * R * relativeScale(Math.max(0, u - 1), count, compact) + CAROUSEL.gap
      table[j] = table[j - 1]! + slope * STEP
    }
    offsetCache.set(key, table)
  }
  const u = Math.min(Math.abs(distance), CAROUSEL.side + 1) / STEP
  const j = Math.floor(u)
  const a = table[Math.min(j, table.length - 1)]!
  const b = table[Math.min(j + 1, table.length - 1)]!
  return a + (b - a) * (u - j)
}

/**
 * Lugar de la galleta i en el carrusel cuando el selector está en `current` (un número real: GSAP lo
 * anima al cambiar). Monótono: las galletas ocupan huecos vecinos y se mueven juntas, sin cruzarse;
 * la del centro va adelante y más grande; las de los extremos se achican hasta cero antes de dar la
 * vuelta, así nunca cruzan el centro.
 */
export function getCarouselLayout(i: number, current: number, count: number, compact = false): CookiePose {
  return carouselPoseAt(relativeIndex(i, current, count), count, compact)
}

export function carouselPoseAt(k: number, count: number, compact = false): CookiePose {
  const u = Math.abs(k)
  const rel = relativeScale(k, count, compact)
  const [, cy, cz] = CAROUSEL.center
  return {
    position: [Math.sign(k) * horizontalOffset(u, count, compact), cy - CAROUSEL.drop * Math.min(u, CAROUSEL.side + 0.5), cz - CAROUSEL.depth * Math.min(u, CAROUSEL.side + 0.5)],
    rotation: [COOKIE_TILT, 0, 0],
    scale: CAROUSEL.scale * rel,
    opacity: fadeOf(u, count),
    phase: 'placed',
  }
}

/** Las posiciones visibles alrededor del centro (k de -2 a 2, o menos si el catálogo es chico). */
export function visibleOffsets(count: number): number[] {
  const out: number[] = []
  for (let k = -CAROUSEL.side; k <= CAROUSEL.side; k++) if (fadeOf(k, count) > 0) out.push(k)
  return out
}

// ---------------------------------------------------------------------------------------------
// Salida del paquete
// ---------------------------------------------------------------------------------------------

/** Escala de las galletas adentro de la bolsa. */
export const INSIDE_SCALE = 0.32

/**
 * Lugar de cada galleta ADENTRO de la bolsa (coordenadas de la bolsa), según su posición k en el
 * carrusel: tres capas de profundidad que caben en el espesor real de la almohada. Paradas y de frente
 * (su espesor va hacia la cámara), corridas en x e y para que se vean a través del plástico.
 * - Adelante: la del centro (k = 0). Al medio: k = ±1. Atrás: k = ±2.
 */
export function insideSlot(k: number): { position: Vec3; layer: 0 | 1 | 2 } {
  const u = Math.min(2, Math.round(Math.abs(k)))
  const side = Math.sign(k)
  if (u === 0) return { position: [0, 0.12, 0.18], layer: 2 }
  if (u === 1) return { position: [side * 0.45, -0.1, 0], layer: 1 }
  return { position: [side * 0.42, -0.58, -0.18], layer: 0 }
}

/**
 * Tramos de cada capa dentro de la salida: primero suben las de atrás, después las del medio y al
 * final la del centro (así ninguna se cruza con la que todavía no salió). Cada una sube casi vertical
 * hasta pasar el borde de la abertura y recién ahí vuela a su lugar.
 */
export const EMERGE_LAYERS = [
  { rise: { start: 0.36, end: 0.44 }, fly: { start: 0.44, end: 0.54 } },
  { rise: { start: 0.42, end: 0.5 }, fly: { start: 0.5, end: 0.6 } },
  { rise: { start: 0.48, end: 0.56 }, fly: { start: 0.56, end: 0.66 } },
] as const

/** Margen sobre el borde dentado antes de que una galleta pueda separarse. */
const EXIT_CLEARANCE = 0.05

/** Altura (en la bolsa) a la que una galleta parada quedó entera por encima del borde de la abertura. */
export function exitHeight(edgeTop: number): number {
  return edgeTop + COOKIE_BOUNDS.radius * INSIDE_SCALE + EXIT_CLEARANCE
}

/** De la bolsa a la escena: inclinación (rotación en x) y descenso del paquete. */
export function bagToScene([x, y, z]: Vec3, tilt: number, packageY: number): Vec3 {
  return [x, y * Math.cos(tilt) - z * Math.sin(tilt) + packageY, y * Math.sin(tilt) + z * Math.cos(tilt)]
}

/** Parada y de frente: el espesor de la galleta (su eje Y) apunta a la cámara. */
const UPRIGHT = Math.PI / 2

export interface PoseContext {
  /** Galletas en el catálogo (o en la lista de respaldo). */
  count: number
  /** Borde más alto de la abertura, en la bolsa (packageShape(config).edgeTop). */
  edgeTop: number
  compact?: boolean
}

/**
 * Pose de la galleta que está en la posición k del carrusel (k real; para la salida se redondea), en
 * coordenadas de la BOLSA mientras está adentro o subiendo. Para los tests de las paredes.
 */
export function getCookieBagPose(k: number, progress: number, ctx: PoseContext): CookiePose | null {
  const slot = insideSlot(k)
  const layer = EMERGE_LAYERS[slot.layer]
  const p = clamp01(progress)
  if (p >= layer.fly.start) return null
  const rise = easeInOutCubic(within(layer.rise, p))
  const [x, y, z] = slot.position
  return {
    position: [x, y + (exitHeight(ctx.edgeTop) - y) * rise, z],
    rotation: [UPRIGHT, 0, 0],
    scale: INSIDE_SCALE * relativeOpacity(k, ctx),
    opacity: relativeOpacity(k, ctx),
    phase: rise > 0 ? 'rising' : 'inside',
  }
}

/** Con pocas galletas, las posiciones que no existen no se dibujan. */
const relativeOpacity = (k: number, ctx: PoseContext) => (fadeOf(Math.round(k), ctx.count) > 0 ? 1 : 0)

/**
 * Pose de la galleta en la posición k del carrusel, en coordenadas de la ESCENA, para un progreso del
 * scroll. Adentro y subiendo, sigue a la bolsa; después vuela a su lugar del carrusel (getCarouselLayout).
 */
export function getCookiePose(k: number, progress: number, ctx: PoseContext): CookiePose {
  const p = clamp01(progress)
  const frame = packageFrame(p)
  const bag = getCookieBagPose(k, p, ctx)
  if (bag) {
    return {
      ...bag,
      position: bagToScene(bag.position, frame.tilt, frame.packageY),
      rotation: [UPRIGHT + frame.tilt, 0, 0],
    }
  }
  const slot = insideSlot(k)
  const layer = EMERGE_LAYERS[slot.layer]
  const target = carouselPoseAt(k, ctx.count, ctx.compact)
  const fly = within(layer.fly, p)
  if (fly >= 1) return target
  // Punto de salida: arriba de la abertura, donde terminó de subir (sigue a la bolsa en ese instante).
  const exitBag: Vec3 = [slot.position[0], exitHeight(ctx.edgeTop), slot.position[2]]
  const start = bagToScene(exitBag, frame.tilt, frame.packageY)
  const t = easeInOutCubic(fly)
  const lift = Math.sin(Math.PI * smoothstep(fly)) * 0.18 // un arco suave hacia arriba
  const opacity = relativeOpacity(k, ctx)
  return {
    position: [
      start[0] + (target.position[0] - start[0]) * t,
      start[1] + (target.position[1] - start[1]) * t + lift,
      start[2] + (target.position[2] - start[2]) * t,
    ],
    rotation: [UPRIGHT + frame.tilt + (COOKIE_TILT - UPRIGHT - frame.tilt) * t, 0, 0],
    scale: (INSIDE_SCALE + (target.scale - INSIDE_SCALE) * t) * opacity,
    opacity,
    phase: 'flying',
  }
}

/** Cuándo terminó de salir la última galleta (desde ahí manda el carrusel). */
export const EMERGE_END = EMERGE_LAYERS[2].fly.end
