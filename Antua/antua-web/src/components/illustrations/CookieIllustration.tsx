import { createElement, useMemo, type ReactElement } from 'react'
import { buildIllustration, VIEWBOX, type SvgNode } from '../../illustrations/cookieShapes'
import { resolveIllustration, type IllustrationInput } from '../../illustrations/cookieIllustrations'

/** `stroke-width` → `strokeWidth`: React usa los nombres de propiedad del DOM. */
const camel = (name: string) => name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())

/** El fondo y la mordida toman el color de la tarjeta en modo oscuro (DESIGN.md §2). */
const DARK_PART = 'dark:fill-dark-card'

function toElement(node: SvgNode, key: number): ReactElement {
  const props: Record<string, string | number> = { key }
  for (const [name, value] of Object.entries(node.attrs)) props[camel(name)] = value
  if (node.part) props.className = DARK_PART
  const children = node.text ?? node.children?.map(toElement)
  return createElement(node.tag, props, children)
}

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
