import { describe, expect, it } from 'vitest'
import { createPackageGeometry, packageShape } from './createPackageGeometry'
import { packageConfig } from './packageConfig'
import { deformBody, deformStrip, isSealed } from './packageTear'
import { packageFrame } from './packageTimeline'

/**
 * Defecto 1 de la Fase 20: con el scroll en 0 el paquete se veía "a medio cortar" (la costura dentada
 * entre el cuerpo y la franja, dos mallas transparentes). Con progreso 0 tiene que estar sellado:
 * sin rasgado, sin despegue, sin apertura, la franja exactamente en su lugar y la malla entera.
 */
describe('rasgado del paquete', () => {
  const shape = packageShape(packageConfig)
  const { strip, body, whole } = createPackageGeometry(packageConfig)
  const stripBase = Float32Array.from(strip.getAttribute('position').array)
  const bodyBase = Float32Array.from(body.getAttribute('position').array)

  it('con progreso 0: sellado (sin rasgado, despegue ni apertura)', () => {
    const f = packageFrame(0)
    expect([f.tear, f.peel, f.open]).toEqual([0, 0, 0])
    expect(isSealed(f.tear, f.peel)).toBe(true)
    // También si el progreso llega mal (NaN, negativo): el estado es el sellado.
    expect(isSealed(packageFrame(Number.NaN).tear, packageFrame(-1).peel)).toBe(true)
  })

  it('con progreso 0 la franja no se mueve: desplazamiento y giro cero, vértice por vértice', () => {
    const out = new Float32Array(stripBase.length)
    deformStrip(stripBase, out, 0, 0, packageConfig, shape)
    expect(Array.from(out)).toEqual(Array.from(stripBase))
  })

  it('con la boca cerrada el cuerpo no se mueve; al abrirse, las paredes se separan hacia afuera', () => {
    const out = new Float32Array(bodyBase.length)
    deformBody(bodyBase, out, 0, shape)
    expect(Array.from(out)).toEqual(Array.from(bodyBase))
    deformBody(bodyBase, out, 1, shape)
    let opened = 0
    for (let i = 0; i < out.length; i += 3) {
      const before = Math.abs(bodyBase[i + 2]!)
      const after = Math.abs(out[i + 2]!)
      expect(after).toBeGreaterThanOrEqual(before) // nunca hacia adentro
      if (after > before + 0.05) opened++
    }
    expect(opened).toBeGreaterThan(50)
    // Los costados siguen sellados (no se abren).
    expect(shape.flare(shape.halfW, shape.edgeTop, 1)).toBe(0)
  })

  it('la malla entera cubre lo mismo que el cuerpo y la franja juntos', () => {
    whole.computeBoundingBox()
    body.computeBoundingBox()
    strip.computeBoundingBox()
    expect(whole.boundingBox!.min.y).toBeCloseTo(body.boundingBox!.min.y, 3)
    expect(whole.boundingBox!.max.y).toBeCloseTo(strip.boundingBox!.max.y, 3)
  })

  it('apenas empieza el rasgado deja de estar sellado (y se ven el cuerpo y la franja)', () => {
    const f = packageFrame(0.1)
    expect(f.tear).toBeGreaterThan(0)
    expect(isSealed(f.tear, f.peel)).toBe(false)
  })
})
