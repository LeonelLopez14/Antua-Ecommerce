import { clamp01 } from './packageTimeline'
import type { PackageConfig } from './packageConfig'
import type { PackageShape } from './createPackageGeometry'

/**
 * Rasgado del paquete como funciones puras (sin Three.js): reciben las posiciones de reposo y
 * escriben las deformadas. PackageModel solo copia el resultado a la malla; los tests comprueban
 * el estado con progreso 0 (Fase 20, defecto 1) y la apertura de la boca (defecto 2).
 */

/** Sellado: sin rasgado ni despegue. Se dibuja la malla entera (`whole`), sin costura. */
export const isSealed = (tear: number, peel: number) => tear <= 0 && peel <= 0

/**
 * Franja de arriba: la parte ya rasgada (de izquierda a derecha, según `tear`) se separa y se curva
 * hacia afuera; después la franja entera gira sobre su extremo derecho y se va (`peel`).
 * Con tear = peel = 0 devuelve exactamente las posiciones de reposo (sin desplazamiento ni giro).
 */
export function deformStrip(
  base: Float32Array,
  out: Float32Array,
  tear: number,
  peel: number,
  config: PackageConfig,
  shape: PackageShape,
): void {
  const { halfW } = shape
  const hingeY = config.height / 2 - config.sealHeight
  const theta = peel * 1.9 // giro de toda la franja sobre su extremo derecho
  const [tx, ty, tz] = config.peelTravel
  for (let i = 0; i < base.length; i += 3) {
    let x = base[i] ?? 0
    let y = base[i + 1] ?? 0
    let z = base[i + 2] ?? 0
    // 1) Rasgado: el tramo ya rasgado se suelta y se curva hacia afuera, más lejos de la costura.
    const u = (x + halfW) / config.width
    const free = clamp01((tear * 1.25 - u) / 0.25)
    if (free > 0) {
      const above = Math.max(0, y - shape.tearLine(x))
      const curl = free * config.peelCurl * (0.25 + above * 2.2)
      y += free * 0.05
      z += Math.sin(curl) * (0.15 + above)
      y -= (1 - Math.cos(curl)) * above * 0.5
    }
    // 2) Despegue: gira sobre el extremo derecho de la costura y viaja hacia arriba y afuera.
    if (theta > 0) {
      const dx = x - halfW
      const dy = y - hingeY
      x = halfW + dx * Math.cos(theta) - dy * Math.sin(theta)
      y = hingeY + dx * Math.sin(theta) + dy * Math.cos(theta)
      x += tx * peel
      y += ty * peel
      z += tz * peel
    }
    out[i] = x
    out[i + 1] = y
    out[i + 2] = z
  }
}

/**
 * Cuerpo: al abrirse la boca, cada pared se separa hacia afuera cerca del borde (shape.flare). El
 * frente va hacia +z y el dorso hacia -z (el signo de z en reposo dice de qué pared es el vértice).
 * Con open = 0 devuelve exactamente las posiciones de reposo.
 */
export function deformBody(base: Float32Array, out: Float32Array, open: number, shape: PackageShape): void {
  for (let i = 0; i < base.length; i += 3) {
    const x = base[i] ?? 0
    const y = base[i + 1] ?? 0
    const z = base[i + 2] ?? 0
    out[i] = x
    out[i + 1] = y
    out[i + 2] = z + Math.sign(z) * shape.flare(x, y, open)
  }
}

/**
 * Flotación en reposo de la bolsa (y de las galletas que lleva adentro): sube y baja y se balancea; a
 * medida que se rasga, se aquieta (es cero desde que la boca está abierta). `time` en segundos.
 */
export function idleOffsets(time: number, tear: number, config: PackageConfig): { y: number; ry: number; rz: number } {
  const calm = 1 - clamp01(tear * 1.5)
  const w = (Math.PI * 2) / (config.idle.duration * 2)
  return {
    y: Math.sin(time * w) * config.idle.float * calm,
    ry: Math.sin(time * w * 0.7) * config.idle.sway * calm,
    rz: Math.sin(time * w * 0.5) * config.idle.sway * 0.25 * calm,
  }
}
