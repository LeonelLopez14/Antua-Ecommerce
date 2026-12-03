import { describe, expect, it } from 'vitest'
import { CAMERA, cookiePosition, fanSlots, insidePosition, packageFrame, PACKAGE_STAGES } from './packageTimeline'

const steps = Array.from({ length: 101 }, (_, i) => i / 100)

describe('línea de tiempo del paquete', () => {
  it('empieza cerrado y termina con las galletas afuera y la cámara sobre la protagonista', () => {
    const start = packageFrame(0, 5)
    expect(start).toMatchObject({ tear: 0, peel: 0, packageOpacity: 1, intro: 1, finale: 0 })
    expect(start.cookies).toEqual([0, 0, 0, 0, 0])
    expect(start.camera.position).toEqual([...CAMERA.from.position])

    const end = packageFrame(1, 5)
    expect(end).toMatchObject({ tear: 1, peel: 1, packageOpacity: 0, intro: 0, finale: 1 })
    expect(end.cookies.every((c) => c === 1)).toBe(true)
    const protagonist = fanSlots(5)[2]!.target
    expect(end.camera.lookAt).toEqual(protagonist)
    expect(end.camera.fov).toBe(CAMERA.to.fov)
  })

  it('todo avanza en un solo sentido con el scroll (y por eso subir lo desanda)', () => {
    let prev = packageFrame(0, 3)
    for (const p of steps.slice(1)) {
      const f = packageFrame(p, 3)
      expect(f.tear).toBeGreaterThanOrEqual(prev.tear)
      expect(f.peel).toBeGreaterThanOrEqual(prev.peel)
      expect(f.packageOpacity).toBeLessThanOrEqual(prev.packageOpacity)
      f.cookies.forEach((c, i) => expect(c).toBeGreaterThanOrEqual(prev.cookies[i] ?? 0))
      prev = f
    }
    // Determinista: el mismo progreso da el mismo estado, venga de arriba o de abajo.
    expect(packageFrame(0.47, 3)).toEqual(packageFrame(0.47, 3))
  })

  it('los valores quedan en rango aunque el progreso se pase', () => {
    for (const p of [-0.5, 1.7, Number.NaN]) {
      const f = packageFrame(Number.isNaN(p) ? 0 : p, 4)
      for (const v of [f.tear, f.peel, f.packageOpacity, f.intro, f.finale, ...f.cookies]) {
        expect(v).toBeGreaterThanOrEqual(0)
        expect(v).toBeLessThanOrEqual(1)
      }
    }
  })

  it('primero se rasga, después salen las galletas y al final la presentación', () => {
    expect(PACKAGE_STAGES.tear.start).toBeLessThan(PACKAGE_STAGES.emerge.start)
    expect(PACKAGE_STAGES.emerge.start).toBeLessThan(PACKAGE_STAGES.zoom.start)
    expect(PACKAGE_STAGES.zoom.start).toBeLessThan(PACKAGE_STAGES.finale.start)
    const mid = packageFrame((PACKAGE_STAGES.tear.start + PACKAGE_STAGES.tear.end) / 2, 5)
    expect(mid.tear).toBeGreaterThan(0)
    expect(mid.cookies.every((c) => c === 0)).toBe(true)
  })

  it('el abanico es simétrico, la protagonista va al medio, adelante y más grande', () => {
    const slots = fanSlots(5)
    const center = slots[2]!
    expect(center.target[0]).toBe(0)
    expect(center.scale).toBeGreaterThan(slots[0]!.scale)
    expect(center.target[2]).toBeGreaterThan(slots[0]!.target[2])
    expect(slots[0]!.target[0]).toBeCloseTo(-slots[4]!.target[0])
    // Sale desde adentro del paquete y llega a su lugar.
    expect(cookiePosition(center, 1)).toEqual(center.target)
    expect(cookiePosition(center, 0)[1]).toBeLessThan(center.target[1])
  })

  it('adentro de la bolsa, las galletas forman una pila: la que sale primero va arriba', () => {
    const stack = [0, 1, 2, 3, 4].map((i) => insidePosition(i, 5))
    for (let i = 1; i < stack.length; i++) expect(stack[i]![1]).toBeLessThan(stack[i - 1]![1])
    // Entre los sellos, debajo de la línea de rasgado (tearY = 0,95) y dentro del ancho del paquete.
    for (const [x, y] of stack) {
      expect(Math.abs(x)).toBeLessThan(0.5)
      expect(y).toBeLessThan(0.95)
      expect(y).toBeGreaterThan(-1.35)
    }
    // Sale de su lugar en la bolsa y llega al abanico.
    const slot = fanSlots(5)[0]!
    expect(cookiePosition(slot, 0, stack[0]!)).toEqual(stack[0])
    cookiePosition(slot, 1, stack[0]!).forEach((v, k) => expect(v).toBeCloseTo(slot.target[k]!))
  })
})
