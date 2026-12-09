import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { demoVariantPrices, loadDemoData } from '../../scripts/seed-demo';
import {
  CATALOG_PRICE_RANGE,
  packPrice,
  surchargeFor,
  variantPrice,
  type BoxSize,
} from './pricing';

interface SeedProduct {
  slug: string;
  tags: string[];
  base_price: string;
  variants: { name: string; price: string }[];
  pricing?: { traits?: string[]; pack_of?: string[] };
}

const seed = JSON.parse(
  readFileSync(join(__dirname, '../../scripts/seed-data.json'), 'utf8'),
) as { products: SeedProduct[] };
const demo = loadDemoData();

/** Todos los precios de los dos seeds: [producto, variante, precio]. */
const allPrices: [string, BoxSize, number][] = [
  ...seed.products.flatMap((p) =>
    p.variants.map(
      (v) =>
        [p.slug, v.name as BoxSize, Number(v.price)] as [
          string,
          BoxSize,
          number,
        ],
    ),
  ),
  ...demo.products.flatMap((p) =>
    Object.entries(demoVariantPrices(p, demo.products)).map(
      ([size, price]) =>
        [p.slug, size as BoxSize, price] as [string, BoxSize, number],
    ),
  ),
];

describe('regla de precios (docs/precios-uruguay.md)', () => {
  it('clásica: $150 suelta, cajas con descuento por cantidad, redondeado a $10', () => {
    expect(variantPrice(['clasicas'], 'x1')).toBe(150);
    expect(variantPrice(['clasicas'], 'x6')).toBe(840); // 6 × 150 × 0,93 = 837
    expect(variantPrice(['clasicas'], 'x12')).toBe(1580); // 12 × 150 × 0,88 = 1584
  });

  it('recargos: sin gluten, vegana, sin azúcar, rellena y premium', () => {
    expect(variantPrice(['sin-gluten'], 'x1')).toBe(190); // 187,5
    expect(variantPrice(['veganas'], 'x1')).toBe(170); // 172,5
    expect(variantPrice(['sin-azucar'], 'x1')).toBe(180);
    expect(variantPrice(['rellena'], 'x1')).toBe(200); // 195
    expect(variantPrice(['premium'], 'x1')).toBe(230); // 225
    // Las cajas salen del precio sin redondear de la suelta.
    expect(variantPrice(['sin-gluten'], 'x6')).toBe(1050); // 1046,25
  });

  it('varios recargos se multiplican, con tope ×1,60', () => {
    expect(surchargeFor(['veganas', 'sin-azucar'])).toBeCloseTo(1.38);
    expect(surchargeFor(['sin-gluten', 'veganas', 'sin-azucar'])).toBe(1.6);
    expect(surchargeFor(['premium', 'rellena'])).toBe(1.6);
    // Repetir una etiqueta no la cobra dos veces; las que no son recargo no cambian nada.
    expect(surchargeFor(['veganas', 'veganas', 'packs', 'clasicas'])).toBe(
      1.15,
    );
  });

  it('un pack surtido cuesta el promedio de las galletas que incluye', () => {
    expect(packPrice([['clasicas'], ['premium']], 'x1')).toBe(190); // (150 + 225) / 2
    expect(() => packPrice([], 'x1')).toThrow('al menos una galleta');
  });

  it('ningún precio del catálogo queda fuera de un rango razonable', () => {
    for (const [slug, size, price] of allPrices) {
      expect({ slug, size, price }).toEqual({
        slug,
        size,
        price: expect.any(Number) as number,
      });
      expect(price).toBeGreaterThanOrEqual(CATALOG_PRICE_RANGE.min);
      expect(price).toBeLessThanOrEqual(CATALOG_PRICE_RANGE.max);
      expect(price % 10).toBe(0);
    }
  });

  it('en cada producto, las cajas cuestan menos por unidad que la suelta', () => {
    const bySlug = new Map<string, Partial<Record<BoxSize, number>>>();
    for (const [slug, size, price] of allPrices) {
      bySlug.set(slug, { ...bySlug.get(slug), [size]: price });
    }
    for (const [slug, p] of bySlug) {
      if (p.x1 === undefined || p.x6 === undefined || p.x12 === undefined)
        continue;
      expect({ slug, x6: p.x6 / 6 < p.x1 }).toEqual({ slug, x6: true });
      expect({ slug, x12: p.x12 / 12 < p.x6 / 6 }).toEqual({ slug, x12: true });
    }
  });

  it('seed-data.json tiene exactamente los precios de la regla (y el "desde" es la suelta)', () => {
    const bySlug = new Map(seed.products.map((p) => [p.slug, p]));
    const traitsOf = (p: SeedProduct) => [
      ...p.tags,
      ...(p.pricing?.traits ?? []),
    ];
    for (const p of seed.products) {
      const pack = p.pricing?.pack_of?.map((slug) =>
        traitsOf(bySlug.get(slug)!),
      );
      for (const v of p.variants) {
        const size = v.name as BoxSize;
        const expected = pack
          ? packPrice(pack, size)
          : variantPrice(traitsOf(p), size);
        expect({ slug: p.slug, size, price: Number(v.price) }).toEqual({
          slug: p.slug,
          size,
          price: expected,
        });
      }
      expect(Number(p.base_price)).toBe(
        Math.min(...p.variants.map((v) => Number(v.price))),
      );
    }
  });
});
