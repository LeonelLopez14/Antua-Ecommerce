/**
 * Parámetros del paquete 3D de la Home. Todo lo que se ajusta a mano está acá (guía:
 * docs/guia-paquete-3d.md). Medidas en unidades de escena; la galleta protagonista mide 1 de radio.
 *
 * Desde la Fase 19 el paquete es una bolsa de plástico transparente (se ven las galletas adentro) con
 * el logo impreso como un sticker. Los colores son de MATERIAL (como los de la galleta 3D, ver
 * cookieConfig.ts): se derivan de la paleta de DESIGN.md pero los afecta la luz; no son tokens de UI.
 */
export interface PackageTheme {
  /** Tinte del plástico (casi incoloro). */
  plastic: string
  /** Sellos de arriba y abajo: el mismo plástico, más lechoso. */
  seal: string
  /** Borde de la abertura al rasgarse. */
  mouth: string
  /** Sticker: letras y galleta del logo sobre un contorno (halo) y una sombra. */
  ink: string
  halo: string
  shadow: string
  /** Cuánto refleja el plástico el entorno (más en oscuro: refuerza bordes y brillos). */
  envIntensity: number
  /** Brillo propio del plástico (0 a 1): en claro lo funde con el crema del fondo, sin velo gris. */
  glow: number
  /** Versión sin transmisión (teléfonos): opacidad máxima del plástico. En oscuro, menos: si no, vela. */
  basicOpacity: number
  /** Sombra de apoyo debajo del paquete (opacidad; 0 = sin sombra). */
  contactShadow: number
  /**
   * Fondo de la escena: el mismo de la página (bg y dark-bg de DESIGN.md). Con transmisión, el
   * plástico muestra lo que hay detrás; sobre un canvas transparente eso sería negro (un velo gris).
   */
  background: string
}

/** Contorno de sticker alrededor del logo y las palabras. */
export interface StickerConfig {
  enabled: boolean
  /** Grosor del halo, en píxeles de una textura de 1024 de ancho. */
  halo: number
  /** Desenfoque de la sombra del sticker (píxeles). */
  shadowBlur: number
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
  sticker: StickerConfig
  /** Escala de las galletas apiladas adentro de la bolsa (antes de salir). */
  insideScale: number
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
  wrinkles: 0.01,
  columns: 56,
  rows: 22,
  peelCurl: 1.1,
  peelTravel: [1.6, 2.2, 0.8],
  idle: { sway: 0.12, float: 0.06, duration: 2.6 },
  sticker: { enabled: true, halo: 14, shadowBlur: 10 },
  insideScale: 0.42,
  themes: {
    // Plástico apenas cálido; sticker con letras text-main sobre un halo crema (bg de DESIGN.md).
    light: {
      plastic: '#FFFFFF',
      seal: '#F3ECDF',
      mouth: '#E8DFCF',
      ink: '#2E2D2C',
      halo: '#FFF8E7',
      shadow: 'rgba(46, 45, 44, 0.35)',
      envIntensity: 0.3,
      glow: 0.06,
      basicOpacity: 1,
      contactShadow: 0.22,
      background: '#FFFBE9',
    },
    // En oscuro: más reflejo (bordes y brillos que despegan la bolsa del fondo) y un halo crema más
    // cálido, para que el sticker se lea sobre dark-bg.
    dark: {
      plastic: '#F2EEE6',
      seal: '#D9D1C2',
      mouth: '#BDB3A1',
      ink: '#2E2D2C',
      halo: '#F5E6C4',
      shadow: 'rgba(0, 0, 0, 0.6)',
      envIntensity: 1.2,
      glow: 0,
      basicOpacity: 0.55,
      contactShadow: 0.1,
      background: '#151515',
    },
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
