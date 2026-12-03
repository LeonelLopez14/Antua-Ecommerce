import { useId, useMemo } from 'react'
import { LOGO_CHIPS, LOGO_COOKIE_PATH, LOGO_FACE_PATH, LOGO_PALETTES } from '../../brand/logoGeometry'
import { buildIllustration, VIEWBOX } from '../../illustrations/cookieShapes'
import { COOKIE_LOOKS, GENERIC_LOOK } from '../../illustrations/cookieIllustrations'
import { toElement } from '../illustrations/svgNodes'

/** Borde dentado: el corte de fábrica de los sellos y el rasgón del paquete abierto. */
function zigzag(x1: number, x2: number, y: number, teeth: number, depth: number): string {
  const step = (x2 - x1) / teeth
  let d = ''
  for (let i = 0; i <= teeth; i++) d += `L${x1 + i * step} ${y + (i % 2 ? depth : 0)}`
  return d
}

interface PlacedCookie {
  slug: string
  x: number
  y: number
  size: number
  rotate: number
}

/** Galletas apiladas adentro de la bolsa (se ven a través del plástico): los mismos tipos que en 3D. */
const INSIDE_COOKIES: PlacedCookie[] = [
  { slug: 'demo-frutilla-blanco', x: 112, y: 128, size: 120, rotate: -10 },
  { slug: 'demo-doble-cacao', x: 168, y: 168, size: 116, rotate: 12 },
  { slug: 'seed-clasica-chips', x: 104, y: 216, size: 124, rotate: 4 },
  { slug: 'seed-avena-pasas', x: 160, y: 270, size: 118, rotate: -6 },
]
/** Galletas que asoman por la abertura del paquete abierto. */
const OPEN_COOKIES: PlacedCookie[] = [
  { slug: 'demo-frutilla-blanco', x: 34, y: 18, size: 120, rotate: -14 },
  { slug: 'seed-clasica-chips', x: 130, y: -10, size: 150, rotate: 4 },
  { slug: 'demo-doble-cacao', x: 248, y: 22, size: 118, rotate: 16 },
]

const withNodes = (list: PlacedCookie[]) =>
  list.map((c) => ({ ...c, nodes: buildIllustration(COOKIE_LOOKS[c.slug] ?? GENERIC_LOOK, { tile: null, detail: 'low' }) }))

interface PackageArtProps {
  /** `closed`: el paquete sellado (póster mientras carga el 3D). `open`: abierto, con galletas saliendo. */
  variant: 'closed' | 'open'
  className?: string
}

/**
 * El paquete de Antua en SVG, con el mismo lenguaje que el 3D: una bolsa de plástico transparente
 * (se ven las galletas apiladas adentro), sellos lechosos y el logo impreso como sticker, sin caja de
 * fondo, con un contorno crema.
 * - `closed`: lo que se ve mientras carga la escena 3D, en la misma caja: no hay salto de layout.
 * - `open`: la composición estática para prefers-reduced-motion, sin WebGL o si falla el 3D.
 * Decorativo: el texto de la Home está en el HTML.
 * Colores: los del paquete 3D (packageConfig.ts), con su versión oscura por clase.
 */
export function PackageArt({ variant, className = '' }: PackageArtProps) {
  const open = variant === 'open'
  const clipId = useId()
  const inside = useMemo(() => withNodes(INSIDE_COOKIES), [])
  const emerging = useMemo(() => withNodes(OPEN_COOKIES), [])
  const { edge, face, chips } = LOGO_PALETTES.light

  // Cuerpo con forma de almohada: costados apenas curvos entre los sellos.
  const top = open ? 150 : 96
  const body = `M78 ${top} C70 ${top + 90} 70 ${top + 200} 78 410 L322 410 C330 ${top + 200} 330 ${top + 90} 322 ${top} Z`
  // Con el paquete abierto, el sticker y la pila bajan con la abertura.
  const sy = open ? 40 : 0
  const seal = 'fill-[#F3ECDF] dark:fill-[#D9D1C2]'
  const halo = 'fill-[#FFF8E7] stroke-[#FFF8E7] dark:fill-[#F5E6C4] dark:stroke-[#F5E6C4]'
  const cookie = (c: (typeof inside)[number], dy = 0) => (
    <svg key={c.slug} x={c.x} y={c.y + dy} width={c.size} height={c.size} viewBox={VIEWBOX} overflow="visible">
      <g transform={`rotate(${c.rotate} 100 100)`}>{c.nodes.map(toElement)}</g>
    </svg>
  )

  return (
    <svg viewBox="0 0 400 470" aria-hidden="true" focusable="false" className={className}>
      <defs>
        <clipPath id={clipId}>
          <path d={body} />
        </clipPath>
      </defs>
      {/* Sombra de apoyo (más presente en claro). */}
      <ellipse cx="204" cy="452" rx="150" ry="12" className="fill-[#2E2D2C]/15 dark:fill-black/40" />
      {/* Galletas adentro, recortadas por la bolsa. Abierto, la de arriba ya salió. */}
      <g clipPath={`url(#${clipId})`}>{(open ? inside.slice(1) : inside).map((c) => cookie(c, sy))}</g>
      {open && emerging.map((c) => cookie(c))}
      {/* Plástico: un velo apenas visible, bordes de luz y dos brillos verticales. */}
      <path d={body} className="fill-white/20 stroke-[#D8CCB6] dark:fill-white/8 dark:stroke-white/60" strokeWidth="3" />
      <path
        d={`M98 ${top + 16} C92 ${top + 100} 92 ${top + 190} 98 396`}
        className="stroke-white/70 dark:stroke-white/40"
        strokeWidth="6"
        strokeLinecap="round"
        fill="none"
      />
      <path
        d={`M292 ${top + 30} C298 ${top + 110} 298 ${top + 180} 292 330`}
        className="stroke-white/45 dark:stroke-white/25"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
      />
      {/* Sello inferior lechoso, con corte dentado. */}
      <path d={`M78 410 L322 410 L322 440 ${zigzag(322, 78, 440, 24, 6)} Z`} className={seal} opacity="0.92" />
      {open ? (
        // Abertura: el borde rasgado del plástico, de canto.
        <path d={`M78 ${top} ${zigzag(78, 322, top, 30, -8)} L322 ${top + 6} L78 ${top + 6} Z`} className={seal} opacity="0.9" />
      ) : (
        // Sello superior lechoso con corte dentado.
        <path d={`M78 96 L322 96 L322 62 ${zigzag(322, 78, 62, 24, -6)} Z`} className={seal} opacity="0.92" />
      )}
      {/* Sticker: la galleta del logo y las palabras, con un halo crema (sin caja de fondo). */}
      <g transform={`translate(160 ${176 + sy}) scale(1.25)`}>
        <path d={LOGO_COOKIE_PATH} className={halo} strokeWidth="9" strokeLinejoin="round" />
        <path d={LOGO_COOKIE_PATH} fill={edge} />
        <path d={LOGO_FACE_PATH} fill={face} />
        {LOGO_CHIPS.map((chip) => (
          <circle key={`${chip.cx}-${chip.cy}`} cx={chip.cx} cy={chip.cy} r={chip.r} fill={chips} />
        ))}
      </g>
      <g className="fill-[#2E2D2C]" textAnchor="middle">
        {[false, true].map((ink) => (
          <g key={String(ink)} className={ink ? undefined : halo} strokeWidth={ink ? undefined : 9} strokeLinejoin="round">
            <text x="200" y={318 + sy} fontFamily="'Playfair Display', Georgia, serif" fontWeight="700" fontSize="58">
              Antua
            </text>
            <text x="200" y={354 + sy} fontFamily="Caveat, 'Segoe Print', cursive" fontWeight="700" fontSize="30">
              Galletas caseras
            </text>
          </g>
        ))}
      </g>
    </svg>
  )
}
