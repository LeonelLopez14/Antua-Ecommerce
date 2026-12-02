/**
 * Parámetros del paquete 3D de la Home. Todo lo que se ajusta a mano está acá (guía:
 * docs/guia-paquete-3d.md). Medidas en unidades de escena; la galleta protagonista mide 1 de radio.
 *
 * Los colores del paquete son de MATERIAL (como los de la galleta 3D, ver cookieConfig.ts): se
 * derivan de la paleta de DESIGN.md pero se ven afectados por la luz, así que no son tokens de UI.
 */
export interface PackageTheme {
  /** Papel del paquete. */
  paper: string
  /** Etiqueta del frente (donde van el logo y la palabra). */
  label: string
  /** Texto de la etiqueta. */
  ink: string
  /** Interior que se ve al abrirlo. */
  inside: string
}

export interface PackageConfig {
  /** Ancho y alto totales del paquete (con los sellos). */
  width: number
  height: number
  /** Medio espesor máximo de la "almohada" (en el centro). */
  depth: number
  /** Alto de cada sello (arriba y abajo), plano y con pliegues. */
  sealHeight: number
  /** Altura de la línea de rasgado (centro) y cuánto se aparta: la irregularidad del borde dentado. */
  tearY: number
  tearJitter: number
  /** Cantidad de dientes del rasgón. */
  tearTeeth: number
  /** Arrugas del papel (relieve suave por ruido). */
  wrinkles: number
  /** Resolución: columnas a lo ancho y filas por tramo. Más = más suave y más triángulos. */
  columns: number
  rows: number
  /** Cuánto se curva hacia afuera la franja al rasgarse, y cuánto viaja al irse. */
  peelCurl: number
  peelTravel: [number, number, number]
  /** Rotación y flotación en reposo. */
  idle: { sway: number; float: number; duration: number }
  themes: Record<'light' | 'dark', PackageTheme>
  seed: number
}

export const packageConfig: PackageConfig = {
  width: 2.3,
  height: 3.1,
  depth: 0.42,
  sealHeight: 0.2,
  tearY: 0.95,
  tearJitter: 0.05,
  tearTeeth: 22,
  wrinkles: 0.018,
  columns: 56,
  rows: 22,
  peelCurl: 1.1,
  peelTravel: [1.6, 2.2, 0.8],
  idle: { sway: 0.12, float: 0.06, duration: 2.6 },
  themes: {
    // Kraft tostado con etiqueta crema: accent-main y accent-secondary de DESIGN.md, a la luz cálida.
    light: { paper: '#B27A45', label: '#FFF2BD', ink: '#2E2D2C', inside: '#2B1B10' },
    // En oscuro, papel más profundo y etiqueta dark-card con texto dark-text-main.
    dark: { paper: '#7A4E2B', label: '#2A2826', ink: '#F5F2E8', inside: '#140C07' },
  },
  seed: 3,
}

/** Largo del recorrido con la sección fija, relativo al alto de la pantalla. */
export const PACKAGE_SCROLL = { desktop: '+=320%', mobile: '+=240%' } as const

/**
 * Galletas que salen del paquete: tipos reales del catálogo (docs/catalogo-visual.md). La del medio
 * es la protagonista: la galleta 3D de siempre (cookieConfig), sin cambios.
 */
export const EMERGING_TYPES_DESKTOP = ['demo-frutilla-blanco', 'demo-doble-cacao', 'protagonista', 'seed-avena-pasas', 'demo-coco-limon']
export const EMERGING_TYPES_MOBILE = ['demo-doble-cacao', 'protagonista', 'demo-frutilla-blanco']

/** Versión liviana para teléfonos: menos triángulos (la silueta se ve igual a ese tamaño). */
export const packageConfigMobile: PackageConfig = { ...packageConfig, columns: 32, rows: 12 }
