import { describe, expect, it } from 'vitest'
import { CATALOG_TAGS } from '../../illustrations/cookieIllustrations'
import { cookie3DFor } from './cookieTypes'

describe('galleta 3D de cada tipo del catálogo', () => {
  const slugs = Object.keys(CATALOG_TAGS)

  it('cada producto tiene su propio aspecto 3D (masa, borde, toppings o semilla distintos)', () => {
    const fingerprint = (slug: string) => {
      const c = cookie3DFor(slug)
      return [c.doughColor, c.doughEdgeColor, c.chipColor, c.chipCount, c.chipSize, c.surfaceNoise, c.seed].join('|')
    }
    const prints = slugs.map(fingerprint)
    expect(new Set(prints).size).toBe(slugs.length)
  })

  it('usa los colores de su ilustración y una geometría válida', () => {
    const doble = cookie3DFor('seed-doble-cacao')
    expect(doble.doughColor).toBe('#6B4430')
    for (const slug of slugs) {
      const c = cookie3DFor(slug)
      expect(c.chipCount).toBeGreaterThanOrEqual(0)
      expect(c.chipSize).toBeGreaterThan(0)
      expect(c.doughColor).toMatch(/^#[0-9A-F]{6}$/i)
    }
  })

  it('la versión liviana (teléfonos) tiene menos triángulos', () => {
    expect(cookie3DFor('seed-mani', true).radialSegments).toBeLessThan(cookie3DFor('seed-mani').radialSegments)
  })
})
