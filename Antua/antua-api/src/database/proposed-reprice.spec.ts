import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { REPRICE_DATA } from './proposed/1795100000000-RepriceCatalogUruguay';
import { demoVariantPrices, loadDemoData } from '../../scripts/seed-demo';

/**
 * La migración propuesta de precios (Fase 19) lleva los valores escritos a mano. Este test verifica
 * que lleve la base exactamente a los precios de los seeds actuales.
 */
describe('migración propuesta de precios', () => {
  const seed = JSON.parse(
    readFileSync(join(__dirname, '../../scripts/seed-data.json'), 'utf8'),
  ) as {
    products: {
      slug: string;
      base_price: string;
      variants: { sku: string; price: string }[];
    }[];
  };
  const demo = loadDemoData();
  const after = (rows: readonly (readonly [string, number, number])[]) =>
    new Map(rows.map(([key, , next]) => [key, next]));

  it('los precios nuevos de cada variante son los de los seeds', () => {
    const variants = after(REPRICE_DATA.VARIANTS);
    for (const p of seed.products) {
      for (const v of p.variants)
        expect([v.sku, variants.get(v.sku)]).toEqual([v.sku, Number(v.price)]);
    }
    for (const p of demo.products) {
      const prices = demoVariantPrices(p, demo.products);
      for (const [size, price] of Object.entries(prices)) {
        const sku = `DEMO-${p.slug.replace(/^demo-/, '').toUpperCase()}-${size.toUpperCase()}`;
        expect([sku, variants.get(sku)]).toEqual([sku, price]);
      }
    }
  });

  it('el "desde" de cada producto es el del seed, y todos los productos están', () => {
    const products = after(REPRICE_DATA.PRODUCTS);
    expect(products.size).toBe(seed.products.length + demo.products.length);
    for (const p of seed.products)
      expect(products.get(p.slug)).toBe(Number(p.base_price));
  });
});
