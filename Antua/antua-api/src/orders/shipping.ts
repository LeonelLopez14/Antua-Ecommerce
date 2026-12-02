import type { ConfigService } from '@nestjs/config';

/**
 * Envío: el ÚNICO lugar donde se decide cuánto cuesta. Lo usan el carrito (resumen) y el pedido
 * (snapshot al confirmar), así que los dos montos siempre coinciden.
 *
 * Las tarifas viven en el entorno (validadas al arrancar en src/config/env.validation.ts):
 * - SHIPPING_FLAT_RATE: tarifa fija (Montevideo y resto, la estructura actual: una sola zona).
 * - SHIPPING_FREE_FROM: opcional. Desde ese monto (subtotal menos descuento) el envío es gratis.
 */
export interface ShippingRules {
  flatRate: number;
  freeFrom: number | null;
}

export function shippingRulesFrom(config: ConfigService): ShippingRules {
  return {
    flatRate: config.getOrThrow<number>('SHIPPING_FLAT_RATE'),
    freeFrom: config.get<number | null>('SHIPPING_FREE_FROM') ?? null,
  };
}

/**
 * Costo de envío para una compra. `merchandise` es lo que paga por los productos (subtotal menos
 * descuento): un cupón que baja la compra por debajo del umbral vuelve a cobrar el envío.
 * Sin productos, no hay envío.
 */
export function shippingCost(
  itemCount: number,
  merchandise: number,
  rules: ShippingRules,
): number {
  if (itemCount === 0) return 0;
  if (rules.freeFrom !== null && merchandise >= rules.freeFrom) return 0;
  return rules.flatRate;
}
