import { useMemo } from 'react'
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

/** Galletas que asoman del paquete abierto: tipos reales del catálogo (los mismos que en 3D). */
const OPEN_COOKIES: { slug: string; x: number; y: number; size: number; rotate: number }[] = [
  { slug: 'demo-frutilla-blanco', x: 34, y: 18, size: 120, rotate: -14 },
  { slug: 'seed-clasica-chips', x: 130, y: -10, size: 150, rotate: 4 },
  { slug: 'demo-doble-cacao', x: 248, y: 22, size: 118, rotate: 16 },
]

interface PackageArtProps {
  /** `closed`: el paquete sellado (póster mientras carga el 3D). `open`: abierto, con galletas saliendo. */
  variant: 'closed' | 'open'
  className?: string
}

/**
 * El paquete de Antua en SVG, con el estilo plano de las ilustraciones (DESIGN.md, sombras planas).
 * - `closed`: lo que se ve mientras carga la escena 3D, en la misma caja: no hay salto de layout.
 * - `open`: la composición estática para prefers-reduced-motion, sin WebGL o si falla el 3D.
 * Decorativo: el texto de la Home está en el HTML.
 * Colores: los del paquete 3D (packageConfig.ts), con su versión oscura por clase.
 */
export function PackageArt({ variant, className = '' }: PackageArtProps) {
  const open = variant === 'open'
  const cookies = useMemo(
    () => OPEN_COOKIES.map((c) => ({ ...c, nodes: buildIllustration(COOKIE_LOOKS[c.slug] ?? GENERIC_LOOK, { tile: null }) })),
    [],
  )
  const paper = 'fill-[#B27A45] dark:fill-[#7A4E2B]'
  const paperDark = 'fill-[#8D572E] dark:fill-[#5C3A20]'
  const label = 'fill-[#FFF2BD] dark:fill-[#2A2826]'
  const ink = 'fill-[#2E2D2C] dark:fill-[#F5F2E8]'
  const { edge, face, chips } = LOGO_PALETTES.light

  // Cuerpo con forma de almohada: costados apenas curvos entre los sellos.
  const top = open ? 150 : 96
  const body = `M78 ${top} C70 ${top + 90} 70 ${top + 200} 78 410 L322 410 C330 ${top + 200} 330 ${top + 90} 322 ${top} Z`

  return (
    <svg viewBox="0 0 400 470" aria-hidden="true" focusable="false" className={className}>
      {/* Sombra plana. */}
      <ellipse cx="204" cy="452" rx="150" ry="12" className="fill-[#2E2D2C]/15 dark:fill-black/40" />
      {open && (
        <>
          {/* Interior oscuro y galletas saliendo por la abertura. */}
          <ellipse cx="200" cy="152" rx="122" ry="22" className="fill-[#2B1B10] dark:fill-[#140C07]" />
          {cookies.map((c) => (
            <svg key={c.slug} x={c.x} y={c.y} width={c.size} height={c.size} viewBox={VIEWBOX} overflow="visible">
              <g transform={`rotate(${c.rotate} 100 100)`}>{c.nodes.map(toElement)}</g>
            </svg>
          ))}
        </>
      )}
      <path d={body} className={paper} />
      {/* Sombra del costado derecho: relieve plano. */}
      <path d={`M300 ${top} C312 ${top + 90} 312 ${top + 200} 304 410 L322 410 C330 ${top + 200} 330 ${top + 90} 322 ${top} Z`} className={paperDark} opacity="0.6" />
      {/* Sello inferior con pliegues y corte dentado. */}
      <path d={`M78 410 L322 410 L322 440 ${zigzag(322, 78, 440, 24, 6).replace(/^L/, 'L')} Z`} className={paperDark} />
      {open ? (
        // Borde rasgado de la abertura.
        <path d={`M78 ${top} ${zigzag(78, 322, top, 30, -8)} L322 ${top + 10} L78 ${top + 10} Z`} className={paperDark} />
      ) : (
        // Sello superior plegado con corte dentado.
        <path d={`M78 96 L322 96 L322 62 ${zigzag(322, 78, 62, 24, -6)} Z`} className={paperDark} />
      )}
      {/* Etiqueta con el logo y la palabra (la misma geometría del Logo). */}
      <rect x="110" y={open ? 230 : 196} width="180" height="150" rx="18" className={label} />
      <g transform={`translate(173 ${open ? 244 : 210}) scale(0.84)`}>
        <path d={LOGO_COOKIE_PATH} fill={edge} />
        <path d={LOGO_FACE_PATH} fill={face} />
        {LOGO_CHIPS.map((chip) => (
          <circle key={`${chip.cx}-${chip.cy}`} cx={chip.cx} cy={chip.cy} r={chip.r} fill={chips} />
        ))}
      </g>
      <text x="200" y={open ? 350 : 316} textAnchor="middle" fontFamily="'Playfair Display', Georgia, serif" fontWeight="700" fontSize="44" className={ink}>
        Antua
      </text>
      <text x="200" y={open ? 370 : 336} textAnchor="middle" fontFamily="Lato, system-ui, sans-serif" fontSize="13" className={ink}>
        Galletas caseras
      </text>
    </svg>
  )
}
