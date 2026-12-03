/**
 * Regla de precios de Antua (Fase 19). Fuente y justificación: antua-web/docs/precios-uruguay.md.
 *
 * Posicionamiento "artesanal premium accesible": una galleta clásica suelta cuesta $150, entre
 * Frookies ($100) y Bliss ($220). Todos los montos son pesos uruguayos con IVA incluido.
 *
 * La regla la usan los seeds y sus tests. Los precios de la base los define el panel: esto no corre
 * en la API al vender (un admin puede poner otro precio a mano).
 */
export const PRICE_RULE = {
  /** Galleta clásica suelta. */
  baseUnit: 150,
  /** Cajas: unidades y factor sobre el precio de las sueltas (descuento por cantidad). */
  boxes: {
    x1: { units: 1, factor: 1 },
    x6: { units: 6, factor: 0.93 },
    x12: { units: 12, factor: 0.88 },
  },
  /** Recargos sobre el precio base. Si un producto reúne varios, se multiplican. */
  surcharges: {
    'sin-gluten': 1.25,
    'sin-azucar': 1.2,
    veganas: 1.15,
    rellena: 1.3,
    premium: 1.5,
  },
  /** Tope de los recargos combinados. */
  maxSurcharge: 1.6,
  /** Redondeo al múltiplo de $10 más cercano. */
  roundTo: 10,
} as const;

/** Rango razonable para cualquier precio del catálogo (tests de los seeds). */
export const CATALOG_PRICE_RANGE = { min: 80, max: 4000 } as const;

export type PriceTrait = keyof typeof PRICE_RULE.surcharges;
export type BoxSize = keyof typeof PRICE_RULE.boxes;

const round = (amount: number) =>
  Math.round(amount / PRICE_RULE.roundTo) * PRICE_RULE.roundTo;

/**
 * Multiplicador de un producto según sus características. Acepta etiquetas del catálogo
 * (`sin-gluten`, `veganas`…) y rasgos de precio (`rellena`, `premium`); el resto no cambia el precio.
 */
export function surchargeFor(traits: readonly string[]): number {
  const table: Readonly<Record<string, number>> = PRICE_RULE.surcharges;
  const product = [...new Set(traits)].reduce(
    (acc, trait) => acc * (table[trait] ?? 1),
    1,
  );
  return Math.min(product, PRICE_RULE.maxSurcharge);
}

/** Precio de una galleta suelta SIN redondear: la base de las cajas (así no se acumula el redondeo). */
export function unitBase(traits: readonly string[]): number {
  return PRICE_RULE.baseUnit * surchargeFor(traits);
}

/**
 * Precio de una variante (suelta, caja de 6 o de 12) de un producto, redondeado a $10.
 * Las cajas salen del precio sin redondear de la suelta.
 */
export function variantPrice(traits: readonly string[], size: BoxSize): number {
  return packPrice([traits], size);
}

/**
 * Pack surtido: el precio de la variante con el promedio de las galletas que incluye.
 * `contents` lleva las características de cada galleta del surtido.
 */
export function packPrice(
  contents: readonly (readonly string[])[],
  size: BoxSize,
): number {
  if (contents.length === 0) {
    throw new Error(
      'Un pack necesita al menos una galleta para calcular su precio.',
    );
  }
  const average =
    contents.reduce((sum, traits) => sum + unitBase(traits), 0) /
    contents.length;
  const { units, factor } = PRICE_RULE.boxes[size];
  return round(average * units * factor);
}
