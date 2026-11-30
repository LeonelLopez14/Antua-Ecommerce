/**
 * Geometría del logo de Antua: una galleta con una mordida y tres chips. Diseño propio.
 *
 * Es la ÚNICA fuente del dibujo. La usan:
 * - el componente `Logo` (src/components/layout/Logo.tsx), que la convierte en JSX;
 * - `pnpm assets:marca` (scripts/brand-assets.ts), que genera favicon, íconos e imagen Open Graph;
 * - la textura del frente del paquete 3D (src/three/package/frontTexture.ts).
 *
 * Sin imports a propósito: Node lo puede cargar directo desde los scripts (`node scripts/….ts`).
 * Coordenadas en un viewBox de 64 × 64.
 */

export const LOGO_VIEWBOX = '0 0 64 64'
export const LOGO_SIZE = 64

interface Circle {
  cx: number
  cy: number
  r: number
}

/** Galleta: círculo grande. La mordida es un círculo que la corta arriba a la derecha. */
const COOKIE: Circle = { cx: 32, cy: 33, r: 28 }
const BITE_CENTER = { x: 55, y: 11 }
const BITE_R = 13
/** Ancho del borde tostado (la cara de la galleta va adentro, separada por este margen). */
const EDGE = 4

/** Chips: tres, lejos de la mordida y del borde, para que se lean a 16 px. */
export const LOGO_CHIPS: readonly Circle[] = [
  { cx: 21.5, cy: 26, r: 4.2 },
  { cx: 34, cy: 40, r: 4.8 },
  { cx: 19.5, cy: 44, r: 3.4 },
]

const round = (n: number) => Math.round(n * 100) / 100

/** Puntos donde se cruzan dos circunferencias (el de mayor x primero). */
function intersections(a: Circle, b: Circle): [{ x: number; y: number }, { x: number; y: number }] {
  const dx = b.cx - a.cx
  const dy = b.cy - a.cy
  const d = Math.hypot(dx, dy)
  const along = (a.r ** 2 - b.r ** 2 + d ** 2) / (2 * d)
  const h = Math.sqrt(Math.max(0, a.r ** 2 - along ** 2))
  const mx = a.cx + (along * dx) / d
  const my = a.cy + (along * dy) / d
  const p = { x: mx + (h * dy) / d, y: my - (h * dx) / d }
  const q = { x: mx - (h * dy) / d, y: my + (h * dx) / d }
  return p.x > q.x ? [p, q] : [q, p]
}

/**
 * Contorno de una galleta mordida: el arco largo del círculo grande y, por dentro, el arco de la
 * mordida (cóncavo). `inset` achica la galleta y agranda la mordida en la misma medida, para la cara.
 */
function bittenPath(inset: number): string {
  const body: Circle = { cx: COOKIE.cx, cy: COOKIE.cy, r: COOKIE.r - inset }
  const bite: Circle = { cx: BITE_CENTER.x, cy: BITE_CENTER.y, r: BITE_R + inset }
  const [right, top] = intersections(body, bite)
  // Del punto de arriba, el arco largo del cuerpo (sentido antihorario en pantalla) hasta el de la
  // derecha; después, el arco de la mordida de vuelta, curvado hacia adentro.
  return [
    `M${round(top.x)} ${round(top.y)}`,
    `A${round(body.r)} ${round(body.r)} 0 1 0 ${round(right.x)} ${round(right.y)}`,
    `A${round(bite.r)} ${round(bite.r)} 0 0 1 ${round(top.x)} ${round(top.y)}`,
    'Z',
  ].join('')
}

/** Silueta completa de la galleta mordida (el borde tostado). */
export const LOGO_COOKIE_PATH = bittenPath(0)
/** Cara de la galleta, más clara, adentro del borde. */
export const LOGO_FACE_PATH = bittenPath(EDGE)

/** Círculo como path, para combinarlo en un solo `d` (la versión monocroma recorta los chips). */
export const circlePath = ({ cx, cy, r }: Circle) =>
  `M${round(cx - r)} ${round(cy)}a${r} ${r} 0 1 0 ${round(r * 2)} 0a${r} ${r} 0 1 0 ${round(-r * 2)} 0Z`

/** Monocromo: la silueta con los chips calados (fill-rule evenodd). Un solo color, para fondos de marca. */
export const LOGO_MONO_PATH = [LOGO_COOKIE_PATH, ...LOGO_CHIPS.map(circlePath)].join('')

/**
 * Colores del logo, salidos de los tokens de DESIGN.md §2.
 * La galleta es la misma en los dos temas (borde `accent-main`, cara `dark-accent-main`, chips
 * `text-main`): en oscuro la cara contrasta 8:1 con `dark-bg` y la silueta se lee igual. Solo cambia
 * la palabra: `text-main` en claro, `dark-text-main` en oscuro.
 */
export interface LogoPalette {
  edge: string
  face: string
  chips: string
  /** Color de la palabra "Antua". */
  word: string
}

export const LOGO_PALETTES: Record<'light' | 'dark', LogoPalette> = {
  light: { edge: '#8D572E', face: '#D7A46A', chips: '#2E2D2C', word: '#2E2D2C' },
  dark: { edge: '#8D572E', face: '#D7A46A', chips: '#2E2D2C', word: '#F5F2E8' },
}

/** SVG del isotipo como texto (para archivos estáticos y texturas). Sin scripts ni referencias externas. */
export function logoMarkSvg(palette: LogoPalette, options: { size?: number; title?: string } = {}): string {
  const size = options.size ?? LOGO_SIZE
  const title = options.title ? `<title>${options.title}</title>` : ''
  const chips = LOGO_CHIPS.map((c) => `<circle cx="${c.cx}" cy="${c.cy}" r="${c.r}" fill="${palette.chips}"/>`).join('')
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_VIEWBOX}" width="${size}" height="${size}"${options.title ? ' role="img"' : ''}>`,
    title,
    `<path d="${LOGO_COOKIE_PATH}" fill="${palette.edge}"/>`,
    `<path d="${LOGO_FACE_PATH}" fill="${palette.face}"/>`,
    chips,
    '</svg>',
  ].join('')
}
