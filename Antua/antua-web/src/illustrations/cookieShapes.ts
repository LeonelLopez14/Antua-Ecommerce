/**
 * Sistema de ilustraciones de galletas: una galleta base parametrizable que se dibuja como un árbol de
 * nodos SVG. Diseño propio, sin material de terceros.
 *
 * Lo consumen dos renderizadores con el MISMO dibujo:
 * - `CookieIllustration` (React) convierte el árbol en JSX;
 * - `svgToString` lo convierte en texto para los archivos de `public/ilustraciones/` y los correos.
 *
 * Estilo (DESIGN.md §2 y §6): formas simples y cálidas, relieve con sombras planas (sin degradados),
 * borde tostado, migas y toppings. Todo es determinista: la misma configuración da el mismo dibujo.
 * Sin imports a propósito: Node lo carga directo desde los scripts.
 */

/** Tipo de topping o relleno visible. */
export type Topping =
  | 'chips' // chips de chocolate, chicos
  | 'chunks' // trozos grandes
  | 'nuts' // frutos secos (almendra, avellana, maní, nuez)
  | 'flakes' // coco rallado
  | 'oats' // copos de avena
  | 'seeds' // semillas chicas (amapola)
  | 'sprinkles' // especias o granas de colores
  | 'berries' // frutos rojos deshidratados
  | 'drizzle' // hilos de glaseado o chocolate
  | 'plain' // sin topping: marcas de tenedor

/** Textura de la masa. */
export type Texture = 'smooth' | 'crumbly' | 'cracked'

/** Aspecto de un tipo de galleta. Cada producto del catálogo es una configuración de esto. */
export interface CookieLook {
  /** Color de la cara (masa horneada). */
  dough: string
  /** Color del borde y de las migas (más tostado). */
  edge: string
  topping: Topping
  toppingColor: string
  /** Segundo color de topping opcional (por ejemplo, chocolate blanco y negro). */
  toppingAccent?: string
  /** Cantidad de piezas de topping en la galleta grande. */
  toppingCount: number
  texture: Texture
  /** Semilla: cambia la posición de chips y migas sin cambiar el estilo. */
  seed: number
}

/** Cómo se presenta: una galleta, una bandeja de 6, una caja de 12, o un pack de regalo. */
export type Presentation = 'x1' | 'x6' | 'x12'
/** Insignias de la variación. Cada una tiene un texto equivalente en pantalla (etiquetas). */
export type Badge = 'sin-gluten' | 'vegana' | 'sin-azucar' | 'temporada'

export interface IllustrationOptions {
  presentation?: Presentation
  /** Caja de regalo (productos de la categoría Packs). */
  gift?: boolean
  badges?: readonly Badge[]
  /** Mordida en la galleta principal (estados vacíos, 404). */
  bite?: boolean
  /** Color del fondo (azulejo). `null` = sin fondo. */
  tile?: string | null
  /** Radio del azulejo. 0 cuando lo recorta un contenedor redondeado (imagen de producto). */
  tileRadius?: number
  /**
   * `low`: sin migas ni granulado. Para galletas que se ven chicas o tapadas (el paquete en SVG de la
   * Home): menos nodos en el DOM y menos trabajo en la carga, sin cambio visible a ese tamaño.
   */
  detail?: 'full' | 'low'
}

/** Un nodo SVG plano. `part` marca piezas que el renderizador React adapta al tema oscuro. */
export interface SvgNode {
  tag: 'g' | 'path' | 'circle' | 'ellipse' | 'rect' | 'text'
  attrs: Record<string, string | number>
  children?: SvgNode[]
  text?: string
  part?: 'tile' | 'bite' | 'deco'
}

export const VIEWBOX = '0 0 200 200'

/** Colores de DESIGN.md §2 que usa el dibujo. */
const INK = '#2E2D2C' // text-main
const ACCENT = '#8D572E' // accent-main
const SECOND = '#FFF2BD' // accent-secondary
const SURFACE = '#F7F5FF' // surface
const SAGE = '#7E8A74' // border-control (salvia oscura, legible)
const PAPER = '#E9D2AE' // papel kraft: dark-accent-main (#D7A46A) mezclado con bg

const r1 = (n: number) => Math.round(n * 10) / 10

/** Mezcla dos colores hex (#RRGGBB): t = 0 da `a`, t = 1 da `b`. Relieve con tonos planos, sin degradados. */
function mix(a: string, b: string, t: number): string {
  const ch = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)
  const out = [0, 1, 2].map((i) => Math.round(ch(a, i) + (ch(b, i) - ch(a, i)) * t))
  return `#${out.map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase()
}
/** Tostado: el color hacia un marrón muy oscuro (no negro puro, DESIGN.md §7). */
const toast = (color: string, t: number) => mix(color, '#3A2212', t)
/** Más claro: hacia la crema de la paleta. */
const lighten = (color: string, t: number) => mix(color, '#FFF8E7', t)
/** Luminancia aproximada (0 a 1) de un color hex: decide si una masa es oscura. */
const lum = (hex: string) => {
  const ch = (i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16) / 255
  return 0.2126 * ch(0) + 0.7152 * ch(1) + 0.0722 * ch(2)
}

/** Pseudoaleatorio determinista (mulberry32). */
function rng(seed: number): () => number {
  let a = seed >>> 0 || 1
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Puntos dentro de un círculo, sin encimarse demasiado. */
function scatter(rand: () => number, count: number, cx: number, cy: number, radius: number, gap: number) {
  const points: [number, number][] = []
  for (let tries = 0; points.length < count && tries < count * 60; tries++) {
    const angle = rand() * Math.PI * 2
    const dist = Math.sqrt(rand()) * radius
    const x = cx + Math.cos(angle) * dist
    const y = cy + Math.sin(angle) * dist
    if (points.every(([px, py]) => (px - x) ** 2 + (py - y) ** 2 > gap * gap)) points.push([x, y])
  }
  return points
}

/** Contorno casero: un círculo con el borde apenas ondulado. */
function wobblyCircle(rand: () => number, cx: number, cy: number, r: number, amount = 0.035): string {
  const steps = 22
  const pts: [number, number][] = Array.from({ length: steps }, (_, i): [number, number] => {
    const a = (i / steps) * Math.PI * 2
    const rr = r * (1 - amount + rand() * amount * 2)
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]
  })
  // Curva suave que pasa por los puntos (cuadráticas por los puntos medios).
  const at = (i: number): [number, number] => pts[i % steps] ?? [cx, cy]
  const mid = (i: number): [number, number] => {
    const [x1, y1] = at(i)
    const [x2, y2] = at(i + 1)
    return [(x1 + x2) / 2, (y1 + y2) / 2]
  }
  const [sx, sy] = mid(steps - 1)
  let d = `M${r1(sx)} ${r1(sy)}`
  for (let i = 0; i < steps; i++) {
    const [x, y] = at(i)
    const [mx, my] = mid(i)
    d += `Q${r1(x)} ${r1(y)} ${r1(mx)} ${r1(my)}`
  }
  return `${d}Z`
}

/** Piezas de topping dentro de la cara de una galleta. */
function toppingNodes(look: CookieLook, rand: () => number, cx: number, cy: number, r: number, scale: number): SvgNode[] {
  // Las galletas chicas (bandejas) llevan menos piezas: a ese tamaño no se distinguen y pesan.
  const count = Math.max(2, Math.min(r < 30 ? 5 : Infinity, Math.round(look.toppingCount * scale ** 0.5)))
  const inner = r * 0.74
  const color = (i: number) => (look.toppingAccent && i % 3 === 2 ? look.toppingAccent : look.toppingColor)
  const rot = () => Math.round(rand() * 180)
  const s = r / 70 // tamaño relativo a la galleta grande
  const small = r < 30
  const darkDough = lum(look.dough) < 0.35

  switch (look.topping) {
    case 'chips':
    case 'chunks': {
      const size = (look.topping === 'chips' ? 11 : 15) * s
      return scatter(rand, count, cx, cy, inner, size * 1.7).map(([x, y], i): SvgNode => {
        // Tamaños variados (de 0,6 a 1,35) y formas irregulares de 5 o 6 vértices: hechos a mano.
        const w = size * (0.6 + rand() * 0.75)
        const sides = rand() < 0.5 ? 5 : 6
        const pts = Array.from({ length: sides }, (_, k) => {
          const a = (k / sides) * Math.PI * 2 + rand() * 0.5
          const rr = (w / 2) * (look.topping === 'chips' ? 0.8 + rand() * 0.35 : 0.65 + rand() * 0.55)
          return `${r1(x + Math.cos(a) * rr)} ${r1(y + Math.sin(a) * rr * 0.85)}`
        })
        const piece: SvgNode = {
          tag: 'path',
          // Sobre una masa oscura (doble cacao, triple chocolate), los chips oscuros llevan un contorno
          // más claro: si no, desaparecen.
          attrs: {
            d: `M${pts.join('L')}Z`,
            fill: color(i),
            stroke: darkDough && lum(color(i)) < 0.3 ? mix(look.dough, '#FFF8E7', 0.2) : color(i),
            'stroke-width': r1(1.4 * s),
            'stroke-linejoin': 'round',
          },
        }
        // Brillo chiquito en las piezas grandes: chocolate que se derritió un poco.
        if (small || w < size * 0.9) return piece
        return {
          tag: 'g',
          attrs: {},
          children: [
            piece,
            { tag: 'ellipse', attrs: { cx: r1(x - w * 0.15), cy: r1(y - w * 0.18), rx: r1(w * 0.16), ry: r1(w * 0.09), fill: '#FFFFFF', opacity: 0.28 } },
          ],
        }
      })
    }
    case 'nuts':
      return scatter(rand, count, cx, cy, inner, 26 * s).map(([x, y], i): SvgNode => ({
        tag: 'g',
        attrs: { transform: `rotate(${rot()} ${r1(x)} ${r1(y)})` },
        children: [
          { tag: 'ellipse', attrs: { cx: r1(x), cy: r1(y), rx: r1(11 * s), ry: r1(7 * s), fill: color(i) } },
          // Línea central de la almendra o el maní: relieve plano.
          { tag: 'path', attrs: { d: `M${r1(x - 7 * s)} ${r1(y)}h${r1(14 * s)}`, stroke: look.edge, 'stroke-width': r1(1.6 * s), 'stroke-linecap': 'round', opacity: 0.55 } },
        ],
      }))
    case 'flakes':
    case 'oats':
      return scatter(rand, count, cx, cy, inner, (look.topping === 'oats' ? 14 : 11) * s).map(([x, y], i) => ({
        tag: 'ellipse',
        attrs: {
          cx: r1(x),
          cy: r1(y),
          rx: r1((look.topping === 'oats' ? 9 : 6.5) * s),
          ry: r1((look.topping === 'oats' ? 4.5 : 2.6) * s),
          fill: color(i),
          transform: `rotate(${rot()} ${r1(x)} ${r1(y)})`,
        },
      }))
    case 'seeds':
      return scatter(rand, count * 2, cx, cy, inner, 6 * s).map(([x, y], i) => ({
        tag: 'circle',
        attrs: { cx: r1(x), cy: r1(y), r: r1(1.9 * s), fill: color(i) },
      }))
    case 'sprinkles':
      return scatter(rand, count, cx, cy, inner, 10 * s).map(([x, y], i) => ({
        tag: 'rect',
        attrs: {
          x: r1(x - 5 * s),
          y: r1(y - 1.6 * s),
          width: r1(10 * s),
          height: r1(3.2 * s),
          rx: r1(1.6 * s),
          fill: color(i),
          transform: `rotate(${rot()} ${r1(x)} ${r1(y)})`,
        },
      }))
    case 'berries':
      return scatter(rand, count, cx, cy, inner, 20 * s).map(([x, y], i): SvgNode => ({
        tag: 'g',
        attrs: { transform: `rotate(${rot()} ${r1(x)} ${r1(y)})` },
        children: [
          {
            tag: 'path',
            attrs: {
              d: `M${r1(x)} ${r1(y - 8 * s)}c${r1(6 * s)} 0 ${r1(9 * s)} ${r1(4 * s)} ${r1(7.5 * s)} ${r1(8.5 * s)}c${r1(-2 * s)} ${r1(5.5 * s)} ${r1(-5.5 * s)} ${r1(8 * s)} ${r1(-7.5 * s)} ${r1(8 * s)}s${r1(-5.5 * s)} ${r1(-2.5 * s)} ${r1(-7.5 * s)} ${r1(-8 * s)}c${r1(-1.5 * s)} ${r1(-4.5 * s)} ${r1(1.5 * s)} ${r1(-8.5 * s)} ${r1(7.5 * s)} ${r1(-8.5 * s)}z`,
              fill: color(i),
            },
          },
          { tag: 'circle', attrs: { cx: r1(x - 2 * s), cy: r1(y - 1 * s), r: r1(1.3 * s), fill: SECOND } },
        ],
      }))
    case 'drizzle': {
      // Tres hilos en zigzag suave, de lado a lado.
      return [-0.35, 0, 0.35].map((k, i) => {
        const y0 = cy + k * r
        const half = Math.sqrt(Math.max(0, inner ** 2 - (k * r) ** 2))
        let d = `M${r1(cx - half)} ${r1(y0)}`
        const waves = 5
        for (let w = 0; w < waves; w++) {
          const x1 = cx - half + ((w + 0.5) / waves) * half * 2
          const x2 = cx - half + ((w + 1) / waves) * half * 2
          d += `Q${r1(x1)} ${r1(y0 + (w % 2 ? 6 : -6) * s)} ${r1(x2)} ${r1(y0)}`
        }
        return { tag: 'path', attrs: { d, fill: 'none', stroke: color(i), 'stroke-width': r1(3.2 * s), 'stroke-linecap': 'round' } }
      })
    }
    case 'plain':
      // Marcas de tenedor cruzadas: textura sin topping.
      return [-1, 1].map((dir) => ({
        tag: 'path',
        attrs: {
          d: [-10, 0, 10].map((o) => `M${r1(cx - 22 * s)} ${r1(cy + o * s)}h${r1(44 * s)}`).join(''),
          stroke: look.edge,
          'stroke-width': r1(3 * s),
          'stroke-linecap': 'round',
          opacity: 0.5,
          transform: `rotate(${dir * 45} ${r1(cx)} ${r1(cy)})`,
        },
      }))
  }
}

/** Migas y grietas: la textura de la masa. */
function textureNodes(look: CookieLook, rand: () => number, cx: number, cy: number, r: number): SvgNode[] {
  const s = r / 70
  const crumbs = look.texture === 'crumbly' ? 16 : look.texture === 'cracked' ? 6 : 7
  const nodes: SvgNode[] = scatter(rand, crumbs, cx, cy, r * 0.86, 7 * s).map(([x, y]) => ({
    tag: 'circle',
    attrs: { cx: r1(x), cy: r1(y), r: r1((1 + rand() * 1.2) * s), fill: look.edge, opacity: 0.45 },
  }))
  // Granulado: puntitos tostados y claros que le dan miga a la masa. Solo en las galletas grandes:
  // en las del regalo no se nota y engorda el SVG.
  const dark = toast(look.dough, 0.35)
  const light = lighten(look.dough, 0.55)
  scatter(rand, r >= 45 ? 26 : 0, cx, cy, r * 0.8, 4.5 * s).forEach(([x, y], i) => {
    nodes.push({
      tag: 'circle',
      attrs: { cx: r1(x), cy: r1(y), r: r1((0.5 + rand() * 0.6) * s), fill: i % 2 ? dark : light, opacity: i % 2 ? 0.4 : 0.55 },
    })
  })
  if (look.texture === 'cracked') {
    for (let i = 0; i < 3; i++) {
      const a = rand() * Math.PI * 2
      const d0 = r * (0.3 + rand() * 0.3)
      const x = cx + Math.cos(a) * d0
      const y = cy + Math.sin(a) * d0
      const len = 14 * s
      nodes.push({
        tag: 'path',
        attrs: {
          d: `M${r1(x)} ${r1(y)}l${r1(len * 0.5)} ${r1(len * 0.3)} ${r1(len * 0.3)} ${r1(len * 0.6)}`,
          fill: 'none',
          stroke: look.edge,
          'stroke-width': r1(1.6 * s),
          'stroke-linecap': 'round',
          opacity: 0.6,
        },
      })
    }
  }
  return nodes
}

/** Una galleta completa: sombra, borde, cara, brillo, textura y toppings. */
function cookieNodes(look: CookieLook, cx: number, cy: number, r: number, seedOffset: number, scale: number, withShadow = true, low = false): SvgNode {
  const rand = rng(look.seed * 101 + seedOffset)
  const s = r / 70
  // Galletas chicas (bandejas de 6 y 12): círculos simples y sin migas. A ese tamaño se ven igual
  // y el SVG pesa una fracción (DOM y archivo livianos).
  const small = r < 30
  return {
    tag: 'g',
    attrs: {},
    children: [
      ...(withShadow
        ? [
            // Sombra de apoyo: una elipse amplia y suave, y un núcleo más oscuro pegado a la galleta.
            { tag: 'ellipse' as const, attrs: { cx: r1(cx + 3 * s), cy: r1(cy + r * 0.93), rx: r1(r * 0.9), ry: r1(r * 0.16), fill: INK, opacity: 0.1 } },
            { tag: 'ellipse' as const, attrs: { cx: r1(cx + 2 * s), cy: r1(cy + r * 0.9), rx: r1(r * 0.66), ry: r1(r * 0.09), fill: INK, opacity: 0.14 } },
          ]
        : []),
      // Borde: anillo tostado oscuro, que recorta la galleta sobre cualquier fondo.
      small
        ? { tag: 'circle', attrs: { cx: r1(cx), cy: r1(cy), r: r1(r), fill: look.edge, stroke: toast(look.edge, 0.4), 'stroke-width': r1(2.2 * s) } }
        : { tag: 'path', attrs: { d: wobblyCircle(rand, cx, cy, r), fill: look.edge, stroke: toast(look.edge, 0.4), 'stroke-width': r1(2.6 * s), 'stroke-linejoin': 'round' } },
      // Banda dorada entre el borde y la cara: el tostado que baja hacia el centro.
      ...(small
        ? []
        : [{ tag: 'path' as const, attrs: { d: wobblyCircle(rand, cx - 0.8 * s, cy - 1.4 * s, r * 0.93, 0.03), fill: mix(look.edge, look.dough, 0.5) } }]),
      small
        ? { tag: 'circle', attrs: { cx: r1(cx - 1.5 * s), cy: r1(cy - 2.5 * s), r: r1(r * 0.84), fill: look.dough } }
        : { tag: 'path', attrs: { d: wobblyCircle(rand, cx - 1.5 * s, cy - 2.5 * s, r * 0.85, 0.03), fill: look.dough } },
      // Brillo suave arriba a la izquierda, en dos capas planas.
      {
        tag: 'ellipse',
        attrs: { cx: r1(cx - r * 0.3), cy: r1(cy - r * 0.38), rx: r1(r * 0.36), ry: r1(r * 0.2), fill: '#FFFFFF', opacity: 0.09, transform: `rotate(-30 ${r1(cx - r * 0.3)} ${r1(cy - r * 0.38)})` },
      },
      {
        tag: 'ellipse',
        attrs: { cx: r1(cx - r * 0.38), cy: r1(cy - r * 0.44), rx: r1(r * 0.17), ry: r1(r * 0.08), fill: '#FFFFFF', opacity: 0.16, transform: `rotate(-30 ${r1(cx - r * 0.38)} ${r1(cy - r * 0.44)})` },
      },
      ...(small || low ? [] : textureNodes(look, rand, cx, cy, r)),
      ...toppingNodes(look, rand, cx, cy, r, scale),
    ],
  }
}

/** Etiqueta "×6" / "×12": la cantidad se lee, no se deduce por el color. */
function countPill(label: string): SvgNode {
  return {
    tag: 'g',
    attrs: {},
    children: [
      { tag: 'rect', attrs: { x: 132, y: 162, width: 56, height: 26, rx: 13, fill: INK } },
      { tag: 'text', attrs: { x: 160, y: 180, 'text-anchor': 'middle', 'font-family': 'Lato, system-ui, sans-serif', 'font-size': 15, 'font-weight': 700, fill: SECOND }, text: label },
    ],
  }
}

/** Bandeja de papel vista desde arriba con 6 o 12 galletas. */
function trayNodes(look: CookieLook, count: 6 | 12, gift: boolean): SvgNode[] {
  const cols = count === 6 ? 3 : 4
  const rows = count === 6 ? 2 : 3
  const r = count === 6 ? 21 : 15.5
  const gap = r * 2.25
  const w = cols * gap + 16
  const h = rows * gap + 16
  const x0 = 100 - w / 2
  const y0 = 100 - h / 2 + 4
  const cookies: SvgNode[] = []
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      cookies.push(cookieNodes(look, x0 + 8 + gap * (col + 0.5), y0 + 8 + gap * (row + 0.5), r, row * cols + col + 1, r / 70, false))
    }
  }
  return [
    { tag: 'rect', attrs: { x: r1(x0 + 4), y: r1(y0 + 8), width: r1(w), height: r1(h), rx: 14, fill: INK, opacity: 0.12 } },
    { tag: 'rect', attrs: { x: r1(x0), y: r1(y0), width: r1(w), height: r1(h), rx: 14, fill: gift ? ACCENT : PAPER } },
    { tag: 'rect', attrs: { x: r1(x0 + 5), y: r1(y0 + 5), width: r1(w - 10), height: r1(h - 10), rx: 10, fill: gift ? SECOND : '#F3E4C8' } },
    ...cookies,
    ...(gift
      ? [
          // Cinta cruzada de la caja de regalo.
          { tag: 'rect' as const, attrs: { x: 96, y: r1(y0), width: 8, height: r1(h), fill: ACCENT, opacity: 0.85 } },
        ]
      : []),
    countPill(`×${count}`),
  ]
}

/** Caja de regalo cerrada con moño y galletas asomando (Packs, presentación x1). */
function giftNodes(look: CookieLook): SvgNode[] {
  return [
    cookieNodes(look, 72, 74, 30, 11, 0.45, false),
    cookieNodes({ ...look, dough: '#6B4430', edge: '#4E3022', topping: 'chunks', toppingColor: '#D7A46A', seed: look.seed + 3 }, 128, 70, 30, 12, 0.45, false),
    cookieNodes(look, 100, 62, 32, 13, 0.45, false),
    { tag: 'ellipse', attrs: { cx: 104, cy: 178, rx: 74, ry: 10, fill: INK, opacity: 0.12 } },
    { tag: 'rect', attrs: { x: 32, y: 92, width: 136, height: 84, rx: 12, fill: ACCENT } },
    { tag: 'rect', attrs: { x: 26, y: 88, width: 148, height: 22, rx: 8, fill: '#A86A3A' } },
    { tag: 'rect', attrs: { x: 94, y: 88, width: 12, height: 88, fill: SECOND } },
    {
      tag: 'path',
      attrs: { d: 'M100 92c-16-20-38-14-34 2 3 11 22 8 34-2zm0 0c16-20 38-14 34 2-3 11-22 8-34-2z', fill: SECOND, stroke: INK, 'stroke-opacity': 0.25, 'stroke-width': 2 },
    },
    { tag: 'circle', attrs: { cx: 100, cy: 92, r: 6, fill: SECOND, stroke: INK, 'stroke-opacity': 0.25, 'stroke-width': 2 } },
  ]
}

/** Íconos de insignia dibujados (sin tipografía ni íconos de terceros), en un círculo de 30 px. */
function badgeIcon(badge: Badge, cx: number, cy: number): SvgNode[] {
  const slash: SvgNode = { tag: 'path', attrs: { d: `M${cx - 9} ${cy + 9}L${cx + 9} ${cy - 9}`, stroke: INK, 'stroke-width': 2.4, 'stroke-linecap': 'round' } }
  switch (badge) {
    case 'sin-gluten':
      // Espiga de trigo tachada.
      return [
        { tag: 'path', attrs: { d: `M${cx} ${cy + 10}V${cy - 9}`, stroke: ACCENT, 'stroke-width': 2, 'stroke-linecap': 'round' } },
        ...[-6, -1, 4].flatMap((dy) => [
          { tag: 'ellipse' as const, attrs: { cx: cx - 3, cy: cy + dy, rx: 3.2, ry: 1.8, fill: ACCENT, transform: `rotate(-35 ${cx - 3} ${cy + dy})` } },
          { tag: 'ellipse' as const, attrs: { cx: cx + 3, cy: cy + dy, rx: 3.2, ry: 1.8, fill: ACCENT, transform: `rotate(35 ${cx + 3} ${cy + dy})` } },
        ]),
        slash,
      ]
    case 'vegana':
      return [
        { tag: 'path', attrs: { d: `M${cx - 8} ${cy + 8}C${cx - 10} ${cy - 6} ${cx} ${cy - 11} ${cx + 9} ${cy - 9}C${cx + 10} ${cy + 1} ${cx + 2} ${cy + 10} ${cx - 8} ${cy + 8}Z`, fill: SAGE } },
        { tag: 'path', attrs: { d: `M${cx - 8} ${cy + 8}L${cx + 4} ${cy - 4}`, stroke: SURFACE, 'stroke-width': 1.6, 'stroke-linecap': 'round' } },
      ]
    case 'sin-azucar':
      // Terrón de azúcar tachado.
      return [
        { tag: 'rect', attrs: { x: cx - 6, y: cy - 6, width: 12, height: 12, rx: 2, fill: SURFACE, stroke: INK, 'stroke-width': 1.6 } },
        { tag: 'path', attrs: { d: `M${cx - 6} ${cy - 1}h12M${cx + 1} ${cy - 6}v12`, stroke: INK, 'stroke-width': 1, opacity: 0.5 } },
        slash,
      ]
    case 'temporada':
      // Hoja de otoño.
      return [
        { tag: 'path', attrs: { d: `M${cx} ${cy - 10}l3 6 6-2-2 6 5 3-6 2 1 6-7-4-7 4 1-6-6-2 5-3-2-6 6 2z`, fill: '#B5612C' } },
        { tag: 'path', attrs: { d: `M${cx} ${cy - 3}V${cy + 11}`, stroke: INK, 'stroke-width': 1.4, 'stroke-linecap': 'round', opacity: 0.6 } },
      ]
  }
}

function badgeNodes(badges: readonly Badge[]): SvgNode[] {
  return badges.slice(0, 3).flatMap((badge, i) => {
    const cx = 26
    const cy = 26 + i * 36
    return [
      { tag: 'circle' as const, attrs: { cx, cy, r: 16, fill: SURFACE, stroke: INK, 'stroke-opacity': 0.2, 'stroke-width': 1.5 } },
      ...badgeIcon(badge, cx, cy),
    ]
  })
}

/** Dibujo completo de una ilustración, como árbol de nodos. */
export function buildIllustration(look: CookieLook, options: IllustrationOptions = {}): SvgNode[] {
  const { presentation = 'x1', gift = false, badges = [], bite = false, tile = SECOND, tileRadius = 28, detail = 'full' } = options
  const nodes: SvgNode[] = []
  if (tile) nodes.push({ tag: 'rect', attrs: { width: 200, height: 200, rx: tileRadius, fill: tile }, part: 'tile' })
  // Círculo de fondo: decoración plana del azulejo (no con la mordida, que va en esa esquina, ni sin
  // azulejo: suelta sobre otro fondo sería una mancha).
  if (!bite && tile) nodes.push({ tag: 'circle', attrs: { cx: 160, cy: 40, r: 26, fill: '#FFFFFF', opacity: 0.35 }, part: 'deco' })

  if (presentation === 'x1' && gift) {
    nodes.push(...giftNodes(look))
  } else if (presentation === 'x1') {
    nodes.push(cookieNodes(look, 100, 100, 70, 0, 1, true, detail === 'low'))
    if (bite) {
      // Mordida: dos círculos del color del fondo que muerden el borde (arriba a la derecha).
      nodes.push({ tag: 'circle', attrs: { cx: 158, cy: 52, r: 22, fill: tile ?? '#FFFBE9' }, part: 'bite' })
      nodes.push({ tag: 'circle', attrs: { cx: 145, cy: 38, r: 12, fill: tile ?? '#FFFBE9' }, part: 'bite' })
      // Migas que cayeron del mordisco.
      for (const [x, y, r] of [[168, 84, 3.2], [176, 76, 2.2], [160, 92, 1.8]] as const) {
        nodes.push({ tag: 'circle', attrs: { cx: x, cy: y, r, fill: look.edge } })
      }
    }
  } else {
    nodes.push(...trayNodes(look, presentation === 'x6' ? 6 : 12, gift))
  }
  nodes.push(...badgeNodes(badges))
  return nodes
}

const escapeXml = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function nodeToString(node: SvgNode): string {
  const attrs = Object.entries(node.attrs)
    .map(([k, v]) => ` ${k}="${typeof v === 'number' ? v : escapeXml(v)}"`)
    .join('')
  const inner = node.text !== undefined ? escapeXml(node.text) : (node.children ?? []).map(nodeToString).join('')
  return inner ? `<${node.tag}${attrs}>${inner}</${node.tag}>` : `<${node.tag}${attrs}/>`
}

/** SVG completo como texto (archivos estáticos y correos). Sin scripts ni referencias externas. */
export function svgToString(nodes: SvgNode[], options: { size?: number; title?: string } = {}): string {
  const size = options.size ?? 200
  const title = options.title ? `<title>${escapeXml(options.title)}</title>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEWBOX}" width="${size}" height="${size}"${options.title ? ' role="img"' : ''}>${title}${nodes.map(nodeToString).join('')}</svg>`
}
