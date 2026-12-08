import { describe, expect, it } from 'vitest'
import { apply, mulMat, obb, obbSeparation, rotationXYZ, type OBB, type Vec3 } from './collision'
import {
  COOKIE_BOUNDS,
  COOKIE_BOX,
  carouselPoseAt,
  getCarouselLayout,
  getCookieBagPose,
  getCookiePose,
  relativeIndex,
  visibleOffsets,
  type CookiePose,
  type PoseContext,
} from './cookieChoreography'
import { packageShape } from './createPackageGeometry'
import { packageConfig, packageConfigMobile } from './packageConfig'
import { packageFrame } from './packageTimeline'

/**
 * Tests geométricos de la coreografía (Fase 20, defectos 2 y 3). Se muestrea toda la animación y se
 * mide con volúmenes ORIENTADOS (la caja real de cada galleta, ver cookieBounds.test.ts):
 * (a) mientras una galleta está por debajo del borde de la abertura, ningún punto de ella pasa las
 *     paredes del paquete (el espesor interior real, con la boca abierta según el progreso);
 * (b) ninguna pareja de galletas se interseca;
 * (c) las que ya salieron no se meten en el paquete;
 * (d) en el carrusel, ninguna pareja visible se toca para ningún valor de `current`.
 * Si alguno falla, la animación tiene un atravesamiento.
 */

/** Holgura mínima exigida (unidades de escena). */
const MARGIN = 0.004

/** La caja de una galleta en la escena, a partir de su pose. */
function cookieBox(pose: CookiePose): OBB {
  const R = rotationXYZ(pose.rotation)
  const offset = apply(R, COOKIE_BOX.center.map((v) => v * pose.scale) as unknown as Vec3)
  const center: Vec3 = [pose.position[0] + offset[0], pose.position[1] + offset[1], pose.position[2] + offset[2]]
  return obb(center, R, COOKIE_BOX.half.map((v) => v * pose.scale) as unknown as Vec3)
}

/** Puntos del contorno de la galleta (cara de arriba y de abajo), en las coordenadas de su pose. */
function cookieRim(pose: CookiePose, samples = 48): Vec3[] {
  const R = rotationXYZ(pose.rotation)
  const pts: Vec3[] = []
  for (const y of [COOKIE_BOUNDS.top, COOKIE_BOUNDS.bottom]) {
    for (let i = 0; i < samples; i++) {
      const a = (i / samples) * Math.PI * 2
      const local: Vec3 = [Math.cos(a) * COOKIE_BOUNDS.radius * pose.scale, y * pose.scale, Math.sin(a) * COOKIE_BOUNDS.radius * pose.scale]
      const w = apply(R, local)
      pts.push([pose.position[0] + w[0], pose.position[1] + w[1], pose.position[2] + w[2]])
    }
    // El centro de cada cara también (el domo y los chips).
    const w = apply(R, [0, y * pose.scale, 0])
    pts.push([pose.position[0] + w[0], pose.position[1] + w[1], pose.position[2] + w[2]])
  }
  return pts
}

/** Puntos de toda la galleta: anillos del centro al borde, en las dos caras. */
function cookieDisc(pose: CookiePose): Vec3[] {
  const R = rotationXYZ(pose.rotation)
  const pts: Vec3[] = []
  for (const y of [COOKIE_BOUNDS.top, COOKIE_BOUNDS.bottom]) {
    for (const ring of [0, 0.35, 0.7, 1]) {
      const n = ring === 0 ? 1 : 32
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2
        const w = apply(R, [Math.cos(a) * ring * COOKIE_BOUNDS.radius * pose.scale, y * pose.scale, Math.sin(a) * ring * COOKIE_BOUNDS.radius * pose.scale])
        pts.push([pose.position[0] + w[0], pose.position[1] + w[1], pose.position[2] + w[2]])
      }
    }
  }
  return pts
}

/** De la escena a la bolsa (lo inverso de bagToScene). */
function sceneToBag([x, y, z]: Vec3, tilt: number, packageY: number): Vec3 {
  const yy = y - packageY
  return [x, yy * Math.cos(tilt) + z * Math.sin(tilt), -yy * Math.sin(tilt) + z * Math.cos(tilt)]
}

const steps = (from: number, to: number, step: number) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step)

describe('coreografía de la salida: nada atraviesa el paquete ni a otra galleta', () => {
  const cases = [
    { name: 'escritorio', config: packageConfig, compact: false },
    { name: 'teléfono', config: packageConfigMobile, compact: true },
  ]
  const counts = [1, 2, 3, 4, 5, 8, 25]

  for (const { name, config, compact } of cases) {
    const shape = packageShape(config)
    for (const count of counts) {
      it(`${name}, ${count} galletas: paredes, parejas y paquete (progreso de 0 a 1, cada 0,01)`, () => {
        const ctx: PoseContext = { count, edgeTop: shape.edgeTop, compact }
        const ks = visibleOffsets(count)
        let minWall = Infinity
        let minPair = Infinity
        let minBag = Infinity
        let samples = 0
        for (const p of steps(0, 1, 0.01)) {
          const frame = packageFrame(p)
          // (a) Paredes: en coordenadas de la bolsa, mientras está adentro o subiendo.
          for (const k of ks) {
            const bag = getCookieBagPose(k, p, ctx)
            if (!bag || bag.scale <= 0) continue
            for (const [x, y, z] of cookieRim(bag)) {
              if (y >= shape.tearLine(x)) continue // ese punto ya pasó la abertura
              expect({ p, k, x, side: Math.abs(x) < shape.halfW }).toEqual({ p, k, x, side: true })
              const interior = shape.thickness(x, y) + shape.flare(x, y, frame.open) - Math.abs(z)
              minWall = Math.min(minWall, interior)
              if (interior < MARGIN) throw new Error(`Atraviesa la pared: progreso ${p.toFixed(2)}, k ${k}, punto (${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)}), holgura ${interior.toFixed(4)}`)
            }
          }
          // (b) Parejas, en la escena.
          const poses = ks.map((k) => ({ k, pose: getCookiePose(k, p, ctx) })).filter(({ pose }) => pose.scale > 1e-3)
          for (let i = 0; i < poses.length; i++) {
            for (let j = i + 1; j < poses.length; j++) {
              const sep = obbSeparation(cookieBox(poses[i]!.pose), cookieBox(poses[j]!.pose))
              minPair = Math.min(minPair, sep)
              if (sep < MARGIN) throw new Error(`Se atraviesan k ${poses[i]!.k} y k ${poses[j]!.k} en el progreso ${p.toFixed(2)} (separación ${sep.toFixed(4)})`)
            }
          }
          // (c) Las que ya salieron no se meten en el volumen real del paquete (mientras se ve).
          if (frame.packageOpacity > 0.05) {
            for (const { k, pose } of poses) {
              if (pose.phase !== 'flying' && pose.phase !== 'placed') continue
              for (const point of cookieDisc(pose)) {
                const [x, y, z] = sceneToBag(point, frame.tilt, frame.packageY)
                if (Math.abs(x) >= shape.halfW || y <= -shape.halfH || y >= shape.tearLine(Math.max(-shape.halfW, Math.min(shape.halfW, x)))) continue
                // Dentro del alto y el ancho: lo que manda es el espesor (las paredes).
                const wall = shape.thickness(x, y) + shape.flare(x, y, frame.open) + 0.01
                const clearance = Math.abs(z) - wall
                // Afuera de las paredes (delante o detrás del paquete): está bien.
                if (clearance > 0) {
                  minBag = Math.min(minBag, clearance)
                  continue
                }
                throw new Error(`k ${k} se mete en el paquete en el progreso ${p.toFixed(2)}, punto de la bolsa (${x.toFixed(3)}, ${y.toFixed(3)}, ${z.toFixed(3)})`)
              }
            }
          }
          samples++
        }
        expect(samples).toBe(101)
        console.info(`[${name}, N=${count}] holgura mínima: paredes ${minWall.toFixed(3)}, parejas ${minPair.toFixed(3)}, paquete ${minBag.toFixed(3)}`)
      })
    }
  }

  it('las galletas salen una tras otra: primero las de atrás, al final la del centro', () => {
    const ctx: PoseContext = { count: 5, edgeTop: packageShape(packageConfig).edgeTop }
    const firstMove = (k: number) => steps(0, 1, 0.005).find((p) => getCookiePose(k, p, ctx).phase !== 'inside') ?? 1
    expect(firstMove(2)).toBeLessThan(firstMove(1))
    expect(firstMove(1)).toBeLessThan(firstMove(0))
    expect(firstMove(-2)).toBe(firstMove(2))
  })

  it('con progreso 0 todas están adentro, quietas; con progreso 1, en su lugar del carrusel', () => {
    const ctx: PoseContext = { count: 5, edgeTop: packageShape(packageConfig).edgeTop }
    for (const k of [-2, -1, 0, 1, 2]) {
      expect(getCookiePose(k, 0, ctx).phase).toBe('inside')
      expect(getCookiePose(k, 1, ctx)).toEqual(carouselPoseAt(k, 5))
    }
  })
})

describe('carrusel del selector', () => {
  const counts = [3, 4, 5, 8, 25]

  for (const compact of [false, true]) {
    for (const count of counts) {
      it(`${compact ? 'teléfono' : 'escritorio'}, ${count} galletas: ninguna pareja visible se toca (current de 0 a N, cada 0,02)`, () => {
        let minSep = Infinity
        let worst = ''
        let samples = 0
        for (const current of steps(0, count, 0.02)) {
          const visible = Array.from({ length: count }, (_, i) => ({ i, pose: getCarouselLayout(i, current, count, compact) })).filter(({ pose }) => pose.scale > 1e-3)
          expect(visible.length).toBeLessThanOrEqual(5)
          for (let a = 0; a < visible.length; a++) {
            for (let b = a + 1; b < visible.length; b++) {
              const sep = obbSeparation(cookieBox(visible[a]!.pose), cookieBox(visible[b]!.pose))
              if (sep < minSep) {
                minSep = sep
                worst = `current ${current.toFixed(2)}: ${visible[a]!.i} y ${visible[b]!.i}`
              }
            }
          }
          samples++
        }
        console.info(`[carrusel ${compact ? 'teléfono' : 'escritorio'}, N=${count}] ${samples} muestras, separación mínima ${minSep.toFixed(3)} (${worst})`)
        expect(minSep).toBeGreaterThan(MARGIN)
      })
    }
  }

  it('es monótono: el orden en x sigue al orden en el catálogo, y nada cruza el centro', () => {
    const count = 8
    for (const current of steps(0, count, 0.05)) {
      const xs = Array.from({ length: count }, (_, i) => ({ k: relativeIndex(i, current, count), pose: getCarouselLayout(i, current, count) }))
        .filter(({ pose }) => pose.scale > 0)
        .sort((a, b) => a.k - b.k)
        .map(({ pose }) => pose.position[0])
      for (let j = 1; j < xs.length; j++) expect(xs[j]!).toBeGreaterThan(xs[j - 1]!)
    }
  })

  it('las que salen por un extremo se achican hasta cero antes de dar la vuelta', () => {
    for (const count of [3, 4, 5, 8]) {
      const edge = Math.min(2.5, count / 2)
      expect(carouselPoseAt(edge, count).scale).toBe(0)
      expect(carouselPoseAt(-edge + 1e-6, count).scale).toBeLessThan(0.01)
    }
  })

  it('cinco a la vez con un catálogo grande; con pocas, las que haya y sin duplicados', () => {
    expect(visibleOffsets(25)).toEqual([-2, -1, 0, 1, 2])
    expect(visibleOffsets(5)).toEqual([-2, -1, 0, 1, 2])
    expect(visibleOffsets(4)).toEqual([-1, 0, 1])
    expect(visibleOffsets(3)).toEqual([-1, 0, 1])
    expect(visibleOffsets(1)).toEqual([0])
  })

  it('la del centro va adelante y más grande; las vecinas, atrás, a los costados y más chicas', () => {
    const center = carouselPoseAt(0, 8)
    const right = carouselPoseAt(1, 8)
    const left = carouselPoseAt(-1, 8)
    expect(center.scale).toBeGreaterThan(right.scale)
    expect(center.position[2]).toBeGreaterThan(right.position[2])
    expect(right.position[0]).toBeGreaterThan(0)
    expect(left.position[0]).toBeCloseTo(-right.position[0])
  })
})

// Uso de mulMat para que el import no quede colgado si se amplían los tests (composición de giros).
void mulMat
