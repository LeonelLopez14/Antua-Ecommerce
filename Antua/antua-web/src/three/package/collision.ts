/**
 * Geometría para los tests de la coreografía (sin Three.js): cajas orientadas (OBB) y su separación
 * con el teorema del eje separador. Una galleta se aproxima por la caja que la contiene (disco con
 * espesor: radio × radio × espesor real, ver COOKIE_BOUNDS), no por una esfera.
 */
export type Vec3 = readonly [number, number, number]
/** Matriz de rotación 3×3 por filas. */
export type Mat3 = readonly [Vec3, Vec3, Vec3]

/** Rotación con el orden de Three.js por defecto ('XYZ'): R = Rx · Ry · Rz. */
export function rotationXYZ([ax, ay, az]: Vec3): Mat3 {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)]
  return [
    [cy * cz, -cy * sz, sy],
    [cx * sz + sx * sy * cz, cx * cz - sx * sy * sz, -sx * cy],
    [sx * sz - cx * sy * cz, sx * cz + cx * sy * sz, cx * cy],
  ]
}

export const mulMat = (a: Mat3, b: Mat3): Mat3 =>
  [0, 1, 2].map((i) => [0, 1, 2].map((j) => a[i]![0] * b[0]![j]! + a[i]![1] * b[1]![j]! + a[i]![2] * b[2]![j]!)) as unknown as Mat3

export const apply = (m: Mat3, v: Vec3): Vec3 => [
  m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
  m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
  m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
]

export interface OBB {
  center: Vec3
  /** Ejes locales (columnas de la rotación), en coordenadas de la escena. */
  axes: [Vec3, Vec3, Vec3]
  half: Vec3
}

export function obb(center: Vec3, rotation: Mat3, half: Vec3): OBB {
  const col = (j: number): Vec3 => [rotation[0][j]!, rotation[1][j]!, rotation[2][j]!]
  return { center, axes: [col(0), col(1), col(2)], half }
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]

/**
 * Separación entre dos cajas: el máximo, sobre los 15 ejes del teorema, de (distancia entre centros
 * proyectada − suma de los radios proyectados). Positiva: no se tocan (y es una cota inferior de la
 * distancia real). Cero o negativa: se intersecan.
 */
export function obbSeparation(a: OBB, b: OBB): number {
  const d: Vec3 = [b.center[0] - a.center[0], b.center[1] - a.center[1], b.center[2] - a.center[2]]
  const axes: Vec3[] = [...a.axes, ...b.axes]
  for (const u of a.axes) for (const v of b.axes) axes.push(cross(u, v))
  let best = -Infinity
  for (const axis of axes) {
    const len = Math.hypot(axis[0], axis[1], axis[2])
    if (len < 1e-9) continue
    const n: Vec3 = [axis[0] / len, axis[1] / len, axis[2] / len]
    const ra = a.half[0] * Math.abs(dot(a.axes[0], n)) + a.half[1] * Math.abs(dot(a.axes[1], n)) + a.half[2] * Math.abs(dot(a.axes[2], n))
    const rb = b.half[0] * Math.abs(dot(b.axes[0], n)) + b.half[1] * Math.abs(dot(b.axes[1], n)) + b.half[2] * Math.abs(dot(b.axes[2], n))
    best = Math.max(best, Math.abs(dot(d, n)) - ra - rb)
  }
  return best
}
