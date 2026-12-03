import { render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { CookieIllustration } from '../components/illustrations/CookieIllustration'
import { CATALOG_TAGS, COOKIE_LOOKS, GENERIC_LOOK, presentationFor, resolveIllustration } from './cookieIllustrations'
import { buildIllustration, svgToString } from './cookieShapes'
// Los seeds de la API, como texto (Vite ?raw): el test se entera si cambia el catálogo.
import seedRaw from '../../../antua-api/scripts/seed-data.json?raw'
import demoRaw from '../../../antua-api/scripts/seed-demo-data.json?raw'

interface SeedProduct {
  slug: string
  is_active?: boolean
  tags: string[]
  variants?: { name: string }[]
  images?: { url: string }[]
}
const seedFile = (raw: string) => (JSON.parse(raw) as { products: SeedProduct[] }).products
/** El catálogo: seed de desarrollo y datos de demostración (activos). */
const CATALOG = [...seedFile(seedRaw), ...seedFile(demoRaw)].filter((p) => p.is_active !== false)

describe('ilustraciones del catálogo', () => {
  it('cada producto del catálogo tiene su ilustración propia, con las etiquetas reales', () => {
    for (const product of CATALOG) {
      expect({ slug: product.slug, own: product.slug in COOKIE_LOOKS }).toEqual({ slug: product.slug, own: true })
      expect({ slug: product.slug, tags: CATALOG_TAGS[product.slug] }).toEqual({ slug: product.slug, tags: product.tags })
      expect(resolveIllustration({ slug: product.slug, tags: product.tags }).known).toBe(true)
    }
    // Y nada sobra: el mapeo no nombra productos que ya no existen.
    expect(Object.keys(CATALOG_TAGS).sort()).toEqual(CATALOG.map((p) => p.slug).sort())
  })

  it('ningún producto del catálogo resuelve a la ilustración genérica', () => {
    for (const product of CATALOG) {
      const { look } = resolveIllustration({ slug: product.slug, tags: product.tags })
      expect({ slug: product.slug, generic: look === GENERIC_LOOK }).toEqual({ slug: product.slug, generic: false })
    }
  })

  it('los seeds no traen imágenes de relleno que tapen la ilustración (la causa de la Fase 19)', () => {
    // "Clásica con chips" tenía 3 data:image/svg con un círculo liso: la tarjeta mostraba eso.
    for (const product of [...seedFile(seedRaw), ...seedFile(demoRaw)]) {
      const placeholders = (product.images ?? []).filter((image) => image.url.startsWith('data:'))
      expect({ slug: product.slug, placeholders }).toEqual({ slug: product.slug, placeholders: [] })
    }
  })

  it('la genérica es una galleta con chips, borde y textura: nunca un círculo liso', () => {
    const svg = svgToString(buildIllustration(GENERIC_LOOK, { presentation: 'x1' }))
    // Borde con trazo tostado, banda dorada, cara, brillo, migas, granulado y 12 chips.
    expect(svg.match(/<path /g)?.length ?? 0).toBeGreaterThan(14)
    expect(svg.match(/<circle /g)?.length ?? 0).toBeGreaterThan(20)
    expect(svg).toContain('stroke=')
  })

  it('las variaciones se distinguen por forma, no solo por color', () => {
    const x1 = svgToString(buildIllustration(COOKIE_LOOKS['demo-clasica-chips']!, { presentation: 'x1' }))
    const x6 = svgToString(buildIllustration(COOKIE_LOOKS['demo-clasica-chips']!, { presentation: 'x6' }))
    const x12 = svgToString(buildIllustration(COOKIE_LOOKS['demo-clasica-chips']!, { presentation: 'x12' }))
    expect(x6).toContain('×6')
    expect(x12).toContain('×12')
    expect(x1).not.toContain('×')
    // Sin gluten: además del fondo, una insignia dibujada.
    const { look, options } = resolveIllustration({ slug: 'demo-coco-limon', tags: ['sin-gluten'] })
    expect(options.badges).toEqual(['sin-gluten'])
    expect(buildIllustration(look, options).length).toBeGreaterThan(buildIllustration(look, { ...options, badges: [] }).length)
    expect(presentationFor('x12')).toBe('x12')
    expect(presentationFor('caja')).toBe('x1')
  })

  it('el componente renderiza todas las galletas y variaciones, decorativo y sin scripts', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    for (const product of CATALOG) {
      for (const variantName of ['x1', 'x6', 'x12']) {
        const { container, unmount } = render(<CookieIllustration slug={product.slug} tags={product.tags} variantName={variantName} />)
        const svg = container.querySelector('svg')
        expect(svg).toHaveAttribute('aria-hidden', 'true')
        expect(container.querySelector('script, foreignObject, image')).toBeNull()
        unmount()
      }
    }
    render(<CookieIllustration slug="" bite />)
    // Ni una advertencia de React (atributos SVG mal escritos, keys, etc.).
    expect(errors).not.toHaveBeenCalled()
  })

  it('en modo oscuro, el fondo, la mordida y el círculo decorativo se adaptan (sin manchas grises)', () => {
    const { container } = render(<CookieIllustration slug="seed-clasica-chips" />)
    const svg = container.querySelector('svg')!
    expect(svg.querySelector('rect')).toHaveClass('dark:fill-dark-card')
    // El círculo blanco translúcido: sobre dark-card daría gris, en oscuro casi desaparece.
    expect(svg.querySelector('circle[opacity="0.35"]')).toHaveClass('dark:opacity-[0.06]')
    const bitten = render(<CookieIllustration slug="seed-clasica-chips" bite />).container
    expect(bitten.querySelectorAll('[class~="dark:fill-dark-card"]').length).toBeGreaterThanOrEqual(3)
  })

  it('un producto sin ilustración usa la genérica y lo avisa una vez en desarrollo', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const first = resolveIllustration({ slug: 'galleta-nueva', tags: ['clasicas'] })
    resolveIllustration({ slug: 'galleta-nueva' })
    expect(first.known).toBe(false)
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0]?.[0])).toContain('galleta-nueva')
    // Un pedido viejo (sin slug) usa la genérica en silencio.
    resolveIllustration({ slug: '' })
    expect(warn).toHaveBeenCalledTimes(1)
  })
})
