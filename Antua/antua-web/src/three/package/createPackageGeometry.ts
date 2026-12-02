import { BufferAttribute, BufferGeometry } from 'three'
import { createNoise2D } from '../cookie/noise'
import type { PackageConfig } from './packageConfig'

/**
 * Geometría procedural del paquete (sin modelos externos): una "almohada" de papel con sellos
 * plegados arriba y abajo.
 *
 * Se arma como DOS mallas que comparten una costura dentada (la línea de rasgado):
 * - `body`: frente y dorso desde el sello de abajo hasta la línea de rasgado;
 * - `strip`: la franja de arriba, desde la línea hasta el sello superior.
 * Antes de rasgar se ven continuas; al rasgar, la franja se deforma y se va (PackageModel.tsx).
 *
 * Cada malla tiene dos grupos de material: 0 = frente (con la etiqueta), 1 = dorso y sellos.
 */
export interface PackageGeometry {
  body: BufferGeometry
  strip: BufferGeometry
  /** Altura de la línea de rasgado en cada x (para la tapa oscura del interior). */
  tearLine: (x: number) => number
}

export function createPackageGeometry(c: PackageConfig): PackageGeometry {
  const noise = createNoise2D(c.seed)
  const halfW = c.width / 2
  const halfH = c.height / 2
  const pillowTop = halfH - c.sealHeight // donde empieza el sello de arriba
  const pillowBottom = -pillowTop

  /** Borde dentado: dientes en zigzag más un poco de ruido, para que no se vea mecánico. */
  const tearLine = (x: number) => {
    const u = (x + halfW) / c.width
    const tooth = Math.abs(((u * c.tearTeeth) % 1) - 0.5) * 2 - 0.5 // -0.5 … 0.5
    return c.tearY + tooth * c.tearJitter + noise(u * 7, 3.1) * c.tearJitter * 0.6
  }

  /** Medio espesor en (x, y): 0 en los costados y en los sellos, máximo en el centro. */
  const thickness = (x: number, y: number) => {
    if (y >= pillowTop || y <= pillowBottom) return 0.006 // sello: papel aplastado
    const u = x / halfW
    const v = y / pillowTop
    const shape = Math.sqrt(Math.max(0, 1 - u * u)) * Math.sqrt(Math.max(0, 1 - v ** 6))
    const wrinkle = noise(x * 2.6, y * 3.4) * c.wrinkles * shape
    return c.depth * shape + wrinkle
  }

  /** Pliegues del sello: crestas verticales finas. */
  const crimp = (x: number, y: number) =>
    y >= pillowTop || y <= pillowBottom ? 0.012 * Math.sign(Math.sin(x * 46)) : 0

  /** Malla de una superficie (frente o dorso) entre dos curvas y(x). */
  function surface(
    yFrom: (x: number) => number,
    yTo: (x: number) => number,
    rows: number,
    side: 1 | -1,
    positions: number[],
    uvs: number[],
    indices: number[],
  ) {
    const base = positions.length / 3
    const cols = c.columns
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const x = -halfW + (c.width * i) / cols
        const t = j / rows
        const y = yFrom(x) + (yTo(x) - yFrom(x)) * t
        const z = side * (thickness(x, y) + crimp(x, y))
        positions.push(x, y, z)
        // UV del frente: la etiqueta se mapea sobre todo el paquete (la textura deja margen).
        uvs.push(side === 1 ? (x + halfW) / c.width : 1 - (x + halfW) / c.width, (y + halfH) / c.height)
      }
    }
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const a = base + j * (cols + 1) + i
        const b = a + 1
        const d = a + cols + 1
        const e = d + 1
        // El dorso va con la orientación invertida: sus caras miran hacia atrás.
        if (side === 1) indices.push(a, b, d, b, e, d)
        else indices.push(a, d, b, b, d, e)
      }
    }
  }

  /** Arma una malla con frente (grupo 0) y dorso (grupo 1) entre dos curvas. */
  function piece(yFrom: (x: number) => number, yTo: (x: number) => number, rows: number): BufferGeometry {
    const positions: number[] = []
    const uvs: number[] = []
    const front: number[] = []
    const back: number[] = []
    surface(yFrom, yTo, rows, 1, positions, uvs, front)
    surface(yFrom, yTo, rows, -1, positions, uvs, back)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
    geometry.setIndex([...front, ...back])
    geometry.addGroup(0, front.length, 0)
    geometry.addGroup(front.length, back.length, 1)
    geometry.computeVertexNormals()
    return geometry
  }

  /** Borde inferior del sello de abajo, también dentado (el corte de fábrica). */
  const bottomEdge = (x: number) => -halfH + Math.abs(((x * 9) % 1) - 0.5) * 0.04

  return {
    body: piece(bottomEdge, tearLine, c.rows),
    strip: piece(tearLine, (x) => halfH - Math.abs(((x * 9) % 1) - 0.5) * 0.04, Math.max(4, Math.round(c.rows / 3))),
    tearLine,
  }
}
