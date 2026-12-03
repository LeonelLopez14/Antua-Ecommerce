/**
 * Línea de tiempo del paquete de la Home: dado el progreso del scroll (0 a 1), devuelve el estado de
 * cada pieza. Es una función pura (sin Three.js ni DOM):
 * - la escena 3D la lee en cada cuadro (useFrame), sin estado de React por cuadro;
 * - el estado depende SOLO del progreso, así que subir con el scroll desanda la animación;
 * - se prueba sin WebGL (packageTimeline.test.ts).
 *
 * Los tramos (en fracciones del recorrido) se ajustan en PACKAGE_STAGES. Guía: docs/guia-paquete-3d.md.
 */

export interface Stage {
  start: number
  end: number
}

/** Tramos del recorrido. Se pueden solapar: así un paso empieza antes de que termine el anterior. */
export const PACKAGE_STAGES = {
  /** Paquete cerrado, flotando. Texto de bienvenida. */
  rest: { start: 0, end: 0.1 },
  /** La línea de rasgado avanza de izquierda a derecha. */
  tear: { start: 0.08, end: 0.3 },
  /** La franja superior se despega, se curva hacia afuera y se va. */
  peel: { start: 0.22, end: 0.42 },
  /** Las galletas salen por la abertura y se acomodan en abanico. */
  emerge: { start: 0.36, end: 0.66 },
  /** El paquete baja y se desvanece. */
  dropPackage: { start: 0.5, end: 0.72 },
  /** La cámara se acerca a la galleta protagonista. */
  zoom: { start: 0.64, end: 0.92 },
  /** Texto de presentación y botones. */
  finale: { start: 0.86, end: 1 },
} as const satisfies Record<string, Stage>

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
/** Progreso dentro de un tramo, 0 antes y 1 después. */
export const within = ({ start, end }: Stage, p: number) => clamp01((p - start) / (end - start))
export const smoothstep = (t: number) => t * t * (3 - 2 * t)
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const lerp3 = (a: readonly number[], b: readonly number[], t: number): [number, number, number] => [
  lerp(a[0] ?? 0, b[0] ?? 0, t),
  lerp(a[1] ?? 0, b[1] ?? 0, t),
  lerp(a[2] ?? 0, b[2] ?? 0, t),
]

export interface CookieSlot {
  /** Posición final en el abanico, sobre el paquete. */
  target: [number, number, number]
  /** Giro final (radianes, eje y) y escala final. */
  spin: number
  scale: number
}

/**
 * Galletas que salen del paquete: en abanico sobre la abertura. La del centro es la protagonista.
 * `spread`: distancia horizontal de las de los extremos al centro (unidades de escena).
 */
export function fanSlots(count: number, spread = 1.55): CookieSlot[] {
  const half = (count - 1) / 2
  return Array.from({ length: count }, (_, i) => {
    const k = half === 0 ? 0 : (i - half) / half // -1 … 1
    const center = i === Math.round(half)
    return {
      target: [k * spread, 1.45 - Math.abs(k) * 0.45, center ? 0.35 : -0.15 - Math.abs(k) * 0.2],
      spin: k * 0.5,
      scale: center ? 0.62 : 0.42,
    }
  })
}

/** Cámara: posición y campo de visión al principio y al final (sobre la protagonista). */
export const CAMERA = {
  from: { position: [0, 0.35, 7.2] as const, fov: 34 },
  to: { position: [0, 1.5, 3.3] as const, fov: 30 },
  /** Hacia dónde mira: del centro del paquete a la protagonista. */
  lookFrom: [0, 0.1, 0] as const,
}

export interface PackageFrame {
  /** Avance del rasgón a lo largo de la línea (0 a 1). */
  tear: number
  /** Despegue de la franja (0 pegada, 1 ya se fue). */
  peel: number
  /** Paquete: desplazamiento vertical y opacidad. */
  packageY: number
  packageOpacity: number
  /** Inclinación hacia la cámara (radianes): deja ver la boca abierta mientras salen las galletas. */
  tilt: number
  /** Salida de cada galleta (0 adentro, 1 en su lugar del abanico), con un leve escalonado. */
  cookies: number[]
  camera: { position: [number, number, number]; fov: number; lookAt: [number, number, number] }
  /** Opacidad de las capas de texto HTML (ver textLayers). */
  intro: number
  middle: number
  finale: number
}

/**
 * Opacidad de las tres capas de texto HTML: la bienvenida (con el h1), una frase mientras se abre
 * el paquete y la presentación final con los enlaces. Nunca hay dos a la vez del todo visibles.
 */
export function textLayers(progress: number): { intro: number; middle: number; finale: number } {
  const p = clamp01(progress)
  return {
    intro: 1 - smoothstep(within({ start: 0.04, end: 0.16 }, p)),
    middle: smoothstep(within({ start: 0.2, end: 0.3 }, p)) * (1 - smoothstep(within({ start: 0.56, end: 0.66 }, p))),
    finale: smoothstep(within(PACKAGE_STAGES.finale, p)),
  }
}

/** Estado de la escena para un progreso del scroll. */
export function packageFrame(progress: number, cookieCount: number, slots = fanSlots(cookieCount)): PackageFrame {
  const p = clamp01(progress)
  const S = PACKAGE_STAGES
  const emerge = within(S.emerge, p)
  const zoom = easeInOutCubic(within(S.zoom, p))
  const center = slots[Math.round((cookieCount - 1) / 2)]?.target ?? [0, 1.45, 0.35]
  return {
    tear: easeInOutCubic(within(S.tear, p)),
    peel: easeOutCubic(within(S.peel, p)),
    packageY: -2.4 * easeInOutCubic(within(S.dropPackage, p)),
    packageOpacity: 1 - smoothstep(within(S.dropPackage, p)),
    tilt: 0.42 * easeInOutCubic(within({ start: S.tear.end - 0.06, end: S.emerge.start + 0.04 }, p)),
    // Escalonado: cada galleta arranca un poco después que la anterior.
    cookies: Array.from({ length: cookieCount }, (_, i) => {
      const delay = (i / Math.max(1, cookieCount)) * 0.35
      return easeOutCubic(clamp01((emerge - delay) / (1 - 0.35)))
    }),
    camera: {
      position: lerp3(CAMERA.from.position, [center[0], center[1] + 0.05, CAMERA.to.position[2]], zoom),
      fov: lerp(CAMERA.from.fov, CAMERA.to.fov, zoom),
      lookAt: lerp3(CAMERA.lookFrom, center, zoom),
    },
    ...textLayers(p),
  }
}

/**
 * Lugar de cada galleta ADENTRO de la bolsa (coordenadas del paquete, antes de flotar o inclinarse):
 * una pila escalonada que se ve a través del plástico. La que sale primero (índice 0) va arriba,
 * cerca de la abertura; se alternan apenas a izquierda y derecha, y las de abajo quedan más atrás.
 */
export function insidePosition(index: number, count: number): [number, number, number] {
  const top = 0.5
  const bottom = -0.95
  const step = count > 1 ? (top - bottom) / (count - 1) : 0
  return [(index % 2 ? 1 : -1) * 0.12, top - index * step, 0.08 - index * 0.04]
}

/**
 * Posición de una galleta: sale de su lugar adentro de la bolsa (`start`, ya en coordenadas de la
 * escena) hasta su lugar en el abanico, con un arco.
 */
export function cookiePosition(
  slot: CookieSlot,
  t: number,
  start: readonly [number, number, number] = [slot.target[0] * 0.15, 0.25, 0],
): [number, number, number] {
  const [x, y, z] = lerp3(start, slot.target, t)
  // Arco: sube un poco más en la mitad del recorrido.
  return [x, y + Math.sin(Math.PI * t) * 0.35, z]
}
