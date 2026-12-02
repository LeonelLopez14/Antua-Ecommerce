import { createElement, type ReactElement } from 'react'
import type { SvgNode } from '../../illustrations/cookieShapes'

/** `stroke-width` → `strokeWidth`: React usa los nombres de propiedad del DOM. */
const camel = (name: string) => name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())

/**
 * En modo oscuro: el fondo y la mordida toman el color de la tarjeta (DESIGN.md §2), y el círculo
 * decorativo casi desaparece (blanco al 35 % sobre dark-card daría un gris sucio).
 */
const DARK_PART: Record<NonNullable<SvgNode['part']>, string> = {
  tile: 'dark:fill-dark-card',
  bite: 'dark:fill-dark-card',
  deco: 'dark:opacity-[0.06]',
}

/** Convierte nodos del sistema de ilustraciones en elementos SVG de React (lo reusa PackageArt). */
export function toElement(node: SvgNode, key: number): ReactElement {
  const props: Record<string, string | number> = { key }
  for (const [name, value] of Object.entries(node.attrs)) props[camel(name)] = value
  if (node.part) props.className = DARK_PART[node.part]
  const children = node.text ?? node.children?.map(toElement)
  return createElement(node.tag, props, children)
}
