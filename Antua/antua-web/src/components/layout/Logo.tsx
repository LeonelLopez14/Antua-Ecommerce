import { Link } from 'react-router-dom'
import {
  LOGO_CHIPS,
  LOGO_COOKIE_PATH,
  LOGO_FACE_PATH,
  LOGO_MONO_PATH,
  LOGO_PALETTES,
  LOGO_VIEWBOX,
} from '../../brand/logoGeometry'

export type LogoVariant = 'full' | 'mark' | 'mono'

interface LogoMarkProps {
  /** Un solo color: el del texto alrededor (`currentColor`), con los chips calados. */
  mono?: boolean
  className?: string
}

/**
 * Isotipo: la galleta mordida (src/brand/logoGeometry.ts). Siempre decorativo: el nombre accesible lo
 * da el enlace o el texto que lo acompaña. Los colores son los mismos en claro y oscuro (DESIGN.md §2):
 * la cara contrasta 8:1 con el fondo oscuro.
 */
export function LogoMark({ mono = false, className = '' }: LogoMarkProps) {
  const { edge, face, chips } = LOGO_PALETTES.light
  return (
    <svg viewBox={LOGO_VIEWBOX} aria-hidden="true" focusable="false" className={className}>
      {mono ? (
        <path d={LOGO_MONO_PATH} fill="currentColor" fillRule="evenodd" />
      ) : (
        <>
          <path d={LOGO_COOKIE_PATH} fill={edge} />
          <path d={LOGO_FACE_PATH} fill={face} />
          {LOGO_CHIPS.map((c) => (
            <circle key={`${c.cx}-${c.cy}`} cx={c.cx} cy={c.cy} r={c.r} fill={chips} />
          ))}
        </>
      )}
    </svg>
  )
}

interface LogoProps {
  /**
   * `full`: galleta + palabra (por defecto). `mark`: solo la galleta. `mono`: galleta + palabra en el
   * color del texto que la rodea (para fondos de marca, como el footer).
   */
  variant?: LogoVariant
  /** Enlace a la Home (por defecto). `false` para usarlo como imagen. */
  link?: boolean
  /** Tamaño y color: la galleta mide 1,15 em de la palabra. */
  className?: string
}

/**
 * Logo de Antua. Con `link`, enlaza a la Home con el nombre accesible "Antua, ir al inicio", que
 * incluye el texto visible (WCAG 2.5.3). `translate="no"` evita que el traductor cambie la marca.
 */
export function Logo({ variant = 'full', link = true, className = '' }: LogoProps) {
  const word = variant !== 'mark'
  const content = (
    <>
      <LogoMark
        mono={variant === 'mono'}
        // Con la palabra, debajo de 360 px la galleta se oculta: con los cuatro botones de 44 px de la
        // Navbar, a 320 px desbordaría (WCAG 1.4.10).
        className={`size-[1.15em] shrink-0 ${word ? 'hidden min-[360px]:block' : ''}`}
      />
      {word && <span>Antua</span>}
    </>
  )
  const color = variant === 'mono' ? '' : 'text-text-main dark:text-dark-text-main'
  const classes = `inline-flex items-center gap-2 font-display text-2xl font-bold ${color} ${className}`

  if (!link) {
    return word ? (
      <span translate="no" className={classes}>
        {content}
      </span>
    ) : (
      <span role="img" aria-label="Antua" className={classes}>
        {content}
      </span>
    )
  }
  return (
    <Link to="/" translate="no" aria-label="Antua, ir al inicio" className={`${classes} rounded-full`}>
      {content}
    </Link>
  )
}
