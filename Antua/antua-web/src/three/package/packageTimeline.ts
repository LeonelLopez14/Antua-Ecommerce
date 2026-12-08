/**
 * Línea de tiempo del paquete de la Home: dado el progreso del scroll (0 a 1), devuelve el estado del
 * paquete, la cámara y los textos. Es una función pura (sin Three.js ni DOM):
 * - la escena 3D la lee en cada cuadro (useFrame), sin estado de React por cuadro;
 * - el estado depende SOLO del progreso, así que subir con el scroll desanda la animación;
 * - se prueba sin WebGL (packageTimeline.test.ts).
 *
 * Las galletas tienen su propia coreografía pura (cookieChoreography.ts). Los tramos se ajustan en
 * PACKAGE_STAGES. Guía: docs/guia-paquete-3d.md.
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
  /** La boca se abre: las paredes se separan hacia afuera (lugar para que salgan las galletas). */
  open: { start: 0.2, end: 0.4 },
  /** Las galletas suben por la abertura y se acomodan (tramos por capa en cookieChoreography.ts). */
  emerge: { start: 0.36, end: 0.66 },
  /** El paquete baja y se desvanece, cuando ya salió la última galleta. */
  dropPackage: { start: 0.6, end: 0.78 },
  /** La cámara se acerca a la galleta del centro. */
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

/** Lugar de la galleta del centro del carrusel: adonde mira la cámara al final. */
export const CAROUSEL_CENTER: readonly [number, number, number] = [0, 1.45, 0.35]

/** Cámara: posición y campo de visión al principio y al final (sobre la galleta del centro). */
export const CAMERA = {
  from: { position: [0, 0.35, 7.2] as const, fov: 34 },
  // Lo bastante lejos para ver a la del centro y a sus dos vecinas (el carrusel del selector).
  to: { position: [0, 1.5, 5] as const, fov: 32 },
  /** Hacia dónde mira: del centro del paquete a la galleta del centro. */
  lookFrom: [0, 0.1, 0] as const,
}

export interface PackageFrame {
  /** Avance del rasgón a lo largo de la línea (0 a 1). */
  tear: number
  /** Despegue de la franja (0 pegada, 1 ya se fue). */
  peel: number
  /** Apertura de la boca (0 cerrada, 1 abierta del todo). */
  open: number
  /** Paquete: desplazamiento vertical y opacidad. */
  packageY: number
  packageOpacity: number
  /** Inclinación hacia la cámara (radianes): deja ver la boca abierta mientras salen las galletas. */
  tilt: number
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

/**
 * Estado del paquete, la cámara y los textos para un progreso del scroll. Con progreso 0: sellado
 * (sin rasgado, sin despegue, sin apertura), entero y quieto en su lugar.
 */
export function packageFrame(progress: number): PackageFrame {
  const p = clamp01(Number.isFinite(progress) ? progress : 0)
  const S = PACKAGE_STAGES
  const zoom = easeInOutCubic(within(S.zoom, p))
  const center = CAROUSEL_CENTER
  return {
    tear: easeInOutCubic(within(S.tear, p)),
    peel: easeOutCubic(within(S.peel, p)),
    open: easeInOutCubic(within(S.open, p)),
    packageY: -2.4 * easeInOutCubic(within(S.dropPackage, p)),
    packageOpacity: 1 - smoothstep(within(S.dropPackage, p)),
    tilt: 0.42 * easeInOutCubic(within({ start: S.tear.end - 0.06, end: S.emerge.start + 0.04 }, p)),
    camera: {
      position: lerp3(CAMERA.from.position, [center[0], center[1] + 0.05, CAMERA.to.position[2]], zoom),
      fov: lerp(CAMERA.from.fov, CAMERA.to.fov, zoom),
      lookAt: lerp3(CAMERA.lookFrom, center, zoom),
    },
    ...textLayers(p),
  }
}
