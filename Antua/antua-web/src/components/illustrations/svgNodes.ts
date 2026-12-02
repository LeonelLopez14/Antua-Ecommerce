import { createElement, type ReactElement } from 'react'
import type { SvgNode } from '../../illustrations/cookieShapes'

/** `stroke-width` → `strokeWidth`: React usa los nombres de propiedad del DOM. */
const camel = (name: string) => name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())

/** El fondo y la mordida toman el color de la tarjeta en modo oscuro (DESIGN.md §2). */
const DARK_PART = 'dark:fill-dark-card'

/** Convierte nodos del sistema de ilustraciones en elementos SVG de React (lo reusa PackageArt). */
export function toElement(node: SvgNode, key: number): ReactElement {
  const props: Record<string, string | number> = { key }
  for (const [name, value] of Object.entries(node.attrs)) props[camel(name)] = value
  if (node.part) props.className = DARK_PART
  const children = node.text ?? node.children?.map(toElement)
  return createElement(node.tag, props, children)
}
