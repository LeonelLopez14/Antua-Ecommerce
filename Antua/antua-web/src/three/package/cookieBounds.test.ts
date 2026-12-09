import { Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { CATALOG_TAGS } from '../../illustrations/cookieIllustrations'
import { cookieConfig } from '../cookie/cookieConfig'
import { cookie3DFor } from '../cookie/cookieTypes'
import { createCookieGeometry } from '../cookie/createCookieGeometry'
import { COOKIE_BOUNDS } from './cookieChoreography'

/**
 * Los tests geométricos de la coreografía usan COOKIE_BOUNDS como el volumen de una galleta. Acá se
 * comprueba que de verdad la contiene: la geometría REAL de cada tipo del catálogo (masa con el ruido
 * del borde, domo y relieve, y los chips con su tamaño y su giro), incluida la protagonista.
 */
describe('volumen real de las galletas 3D', () => {
  const configs = [cookieConfig, ...Object.keys(CATALOG_TAGS).map((slug) => cookie3DFor(slug))]

  it('COOKIE_BOUNDS contiene a todas (radio en XZ, cara de arriba y de abajo en Y)', () => {
    let maxRadius = 0
    let top = -Infinity
    let bottom = Infinity
    for (const config of configs) {
      const { dough, chipMatrices } = createCookieGeometry(config)
      const pos = dough.getAttribute('position')
      for (let i = 0; i < pos.count; i++) {
        maxRadius = Math.max(maxRadius, Math.hypot(pos.getX(i), pos.getZ(i)))
        top = Math.max(top, pos.getY(i))
        bottom = Math.min(bottom, pos.getY(i))
      }
      // Chips: un icosaedro de radio chipSize, escalado (hasta 1,3) y girado en cualquier dirección.
      const p = new Vector3()
      for (const m of chipMatrices) {
        p.setFromMatrixPosition(m)
        const reach = config.chipSize * 1.3
        maxRadius = Math.max(maxRadius, Math.hypot(p.x, p.z) + reach)
        top = Math.max(top, p.y + reach)
        bottom = Math.min(bottom, p.y - reach)
      }
      dough.dispose()
    }
    console.info('volumen real:', { radio: maxRadius, arriba: top, abajo: bottom })
    expect(maxRadius).toBeLessThanOrEqual(COOKIE_BOUNDS.radius)
    expect(top).toBeLessThanOrEqual(COOKIE_BOUNDS.top)
    expect(bottom).toBeGreaterThanOrEqual(COOKIE_BOUNDS.bottom)
    // Y no es exagerado: si sobra mucho, los tests geométricos serían demasiado permisivos.
    expect(COOKIE_BOUNDS.radius - maxRadius).toBeLessThan(0.1)
    expect(COOKIE_BOUNDS.top - top).toBeLessThan(0.06)
    expect(bottom - COOKIE_BOUNDS.bottom).toBeLessThan(0.06)
  })
})
