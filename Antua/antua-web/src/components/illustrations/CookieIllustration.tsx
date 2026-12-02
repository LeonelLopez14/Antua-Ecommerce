import { useMemo } from 'react'
import { buildIllustration, VIEWBOX } from '../../illustrations/cookieShapes'
import { toElement } from './svgNodes'
import { resolveIllustration, type IllustrationInput } from '../../illustrations/cookieIllustrations'

export interface CookieIllustrationProps extends IllustrationInput {
  /** Azulejo de fondo sin redondear: cuando lo recorta un contenedor (ProductImage, radio 20 px). */
  square?: boolean
  className?: string
}

/**
 * Ilustración propia de un producto (src/illustrations/): la galleta de su tipo, con su presentación
 * (x1, bandeja de 6, caja de 12 o caja de regalo) y las insignias de sus etiquetas.
 * Siempre decorativa (`aria-hidden`): el nombre del producto y sus etiquetas están en el texto de
 * alrededor. Un slug sin ilustración propia muestra la genérica y lo avisa en desarrollo.
 */
export function CookieIllustration({ slug, tags, variantName, bite, square = false, className = '' }: CookieIllustrationProps) {
  // `tags` suele llegar como array nuevo en cada render: la dependencia es su contenido.
  const tagKey = tags?.join(',') ?? ''
  const nodes = useMemo(() => {
    const { look, options } = resolveIllustration({ slug, tags: tagKey ? tagKey.split(',') : [], variantName, bite })
    return buildIllustration(look, square ? { ...options, tileRadius: 0 } : options)
  }, [slug, tagKey, variantName, bite, square])

  return (
    <svg viewBox={VIEWBOX} aria-hidden="true" focusable="false" className={className}>
      {nodes.map(toElement)}
    </svg>
  )
}
