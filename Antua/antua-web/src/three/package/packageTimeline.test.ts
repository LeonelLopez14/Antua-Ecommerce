import { describe, expect, it } from 'vitest'
import { CAMERA, CAROUSEL_CENTER, packageFrame, PACKAGE_STAGES } from './packageTimeline'

const steps = Array.from({ length: 101 }, (_, i) => i / 100)

describe('línea de tiempo del paquete', () => {
  it('empieza sellado y quieto, y termina sin paquete y con la cámara sobre la galleta del centro', () => {
    const start = packageFrame(0)
    expect(start).toMatchObject({ tear: 0, peel: 0, open: 0, tilt: 0, packageOpacity: 1, intro: 1, finale: 0 })
    expect(start.packageY === 0).toBe(true)
    expect(start.camera.position).toEqual([...CAMERA.from.position])

    const end = packageFrame(1)
    expect(end).toMatchObject({ tear: 1, peel: 1, open: 1, packageOpacity: 0, intro: 0, finale: 1 })
    expect(end.camera.lookAt).toEqual([...CAROUSEL_CENTER])
    expect(end.camera.fov).toBe(CAMERA.to.fov)
  })

  it('todo avanza en un solo sentido con el scroll (y por eso subir lo desanda)', () => {
    let prev = packageFrame(0)
    for (const p of steps.slice(1)) {
      const f = packageFrame(p)
      expect(f.tear).toBeGreaterThanOrEqual(prev.tear)
      expect(f.peel).toBeGreaterThanOrEqual(prev.peel)
      expect(f.open).toBeGreaterThanOrEqual(prev.open)
      expect(f.packageOpacity).toBeLessThanOrEqual(prev.packageOpacity)
      prev = f
    }
    // Determinista: el mismo progreso da el mismo estado, venga de arriba o de abajo.
    expect(packageFrame(0.47)).toEqual(packageFrame(0.47))
  })

  it('los valores quedan en rango aunque el progreso se pase o llegue mal', () => {
    for (const p of [-0.5, 1.7, Number.NaN]) {
      const f = packageFrame(p)
      for (const v of [f.tear, f.peel, f.open, f.packageOpacity, f.intro, f.finale]) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
    }
  })

  it('primero se rasga y se abre la boca, después salen las galletas, baja el paquete y al final la presentación', () => {
    const S = PACKAGE_STAGES
    expect(S.tear.start).toBeLessThan(S.emerge.start)
    expect(S.open.end - S.emerge.start).toBeLessThan(0.041)
    expect(S.emerge.end - S.dropPackage.start).toBeLessThan(0.061)
    expect(S.zoom.start).toBeLessThan(S.finale.start)
    // Mientras salen las galletas, el paquete sigue en su lugar.
    expect(packageFrame(S.emerge.start + 0.1).packageY === 0).toBe(true)
  })
})
