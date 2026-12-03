import { describe, expect, it } from 'vitest'
import { formatPrice, formatShipping, freeShippingHint } from './format'

/** Intl usa un espacio duro entre el símbolo y el número: se normaliza para comparar. */
const plain = (text: string | null) => text?.replace(/\s/g, ' ') ?? null

describe('formato de precios (es-UY, UYU)', () => {
  it('símbolo $, punto de miles y sin decimales', () => {
    expect(plain(formatPrice(150))).toBe('$ 150')
    expect(plain(formatPrice(1580))).toBe('$ 1.580')
    expect(plain(formatPrice(1600))).toBe('$ 1.600')
    expect(plain(formatPrice(840.4))).toBe('$ 840')
  })

  it('envío: "Gratis" si es 0, el texto pendiente si todavía no se sabe', () => {
    expect(formatShipping(0)).toBe('Gratis')
    expect(plain(formatShipping(250))).toBe('$ 250')
    expect(formatShipping(null)).toBe('A confirmar')
    expect(formatShipping(null, 'a confirmar')).toBe('a confirmar')
  })

  it('aviso de envío gratis: cuánto falta, con el descuento descontado', () => {
    const summary = { subtotal: 1580, discount: 0, shipping: 250, freeShippingFrom: 2000 }
    expect(plain(freeShippingHint(summary))).toBe('Te faltan $ 420 para el envío gratis')
    expect(plain(freeShippingHint({ ...summary, discount: 100 }))).toBe('Te faltan $ 520 para el envío gratis')
    // Ya gratis, sin umbral o sin envío definido: no se muestra nada.
    expect(freeShippingHint({ ...summary, subtotal: 2100, shipping: 0 })).toBeNull()
    expect(freeShippingHint({ ...summary, freeShippingFrom: null })).toBeNull()
    expect(freeShippingHint({ ...summary, shipping: null })).toBeNull()
  })
})
