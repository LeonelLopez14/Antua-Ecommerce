import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  assertDemoPassword,
  assertNotProduction,
  demoVariantPrices,
  loadDemoData,
} from '../../scripts/seed-demo';

describe('seed:demo', () => {
  const data = loadDemoData();

  it('se niega a correr en producción', () => {
    expect(() => assertNotProduction({ NODE_ENV: 'production' })).toThrow(
      'NODE_ENV=production',
    );
    expect(() =>
      assertNotProduction({ NODE_ENV: 'development' }),
    ).not.toThrow();
  });

  it('no tiene contraseña por defecto: exige una válida en el entorno', () => {
    expect(() => assertDemoPassword('DEMO_PASSWORD', undefined)).toThrow(
      'No hay contraseña por defecto',
    );
    for (const weak of ['corta1', 'sinnumeros', '12345678', 'a1'.repeat(40)])
      expect(() => assertDemoPassword('DEMO_PASSWORD', weak)).toThrow();
    expect(() =>
      assertDemoPassword('DEMO_PASSWORD', 'DemoClave2026'),
    ).not.toThrow();
    // Ninguna contraseña escrita en los datos ni en el script.
    const script = readFileSync(
      join(__dirname, '../../scripts/seed-demo.ts'),
      'utf8',
    );
    expect(JSON.stringify(data)).not.toMatch(/password|contraseña|clave/i);
    expect(script).not.toMatch(/DEMO_PASSWORD\s*\?\?|\|\|\s*['"][^'"]{6,}['"]/);
  });

  it('las seis categorías de DESIGN.md, con dos productos cada una', () => {
    expect(data.tags.map((t) => t.slug)).toEqual([
      'clasicas',
      'sin-gluten',
      'veganas',
      'sin-azucar',
      'de-temporada',
      'packs',
    ]);
    for (const tag of data.tags) {
      const count = data.products.filter((p) => p.tags[0] === tag.slug).length;
      expect({ tag: tag.slug, count }).toEqual({ tag: tag.slug, count: 2 });
    }
  });

  it('ningún producto se llama igual que uno del seed de desarrollo', () => {
    // Con los dos juegos cargados, un nombre repetido vuelve ambiguos los e2e y confunde en la tienda.
    const seed = (
      JSON.parse(
        readFileSync(join(__dirname, '../../scripts/seed-data.json'), 'utf8'),
      ) as { products: { name: string }[] }
    ).products.map((p) => p.name);
    expect(data.products.filter((p) => seed.includes(p.name))).toEqual([]);
  });

  it('todo lleva prefijo de demo y está marcado como ejemplo', () => {
    for (const product of data.products)
      expect(product.slug).toMatch(/^demo-[a-z0-9-]+$/);
    expect(data.coupon.code).toMatch(/^DEMO/);
    expect(data.customer.email).toMatch(/^demo\.[a-z]+@antua\.example$/);
    for (const review of data.reviews)
      expect(review.author).toContain('(ejemplo)');
    expect(
      new Set(data.reviews.map((r) => `${r.product}|${r.author}`)).size,
    ).toBe(data.reviews.length);
    for (const review of data.reviews)
      expect(data.products.some((p) => p.slug === review.product)).toBe(true);
  });

  it('cada producto tiene su ilustración propia, sin scripts', () => {
    const dir = join(__dirname, '../../../antua-web/public/ilustraciones');
    for (const product of data.products) {
      const file = join(dir, `${product.slug}.svg`);
      expect(existsSync(file)).toBe(true);
      // La ilustración de la marca (src/illustrations/), exportada con pnpm assets:ilustraciones.
      const svg = readFileSync(file, 'utf8');
      expect(svg).not.toMatch(/<script|on[a-z]+=|href=|xlink/i);
      // Fase 19: borde tostado, banda dorada, granulado y brillo. La caja de regalo (tres galletas) es la más pesada, ~12 kB.
      expect(Buffer.byteLength(svg)).toBeLessThan(16_000);
    }
  });

  it('precios con la regla de Antua: x6 y x12 con descuento, packs con el promedio', () => {
    const bySlug = (slug: string) =>
      data.products.find((p) => p.slug === slug)!;
    expect(
      demoVariantPrices(bySlug('demo-clasica-chips'), data.products),
    ).toEqual({
      x1: 150,
      x6: 840,
      x12: 1580,
    });
    // Sin gluten: 150 × 1,25.
    expect(demoVariantPrices(bySlug('demo-coco-limon'), data.products).x1).toBe(
      190,
    );
    // Vegana y sin azúcar: 150 × 1,15 × 1,20 = 207.
    expect(
      demoVariantPrices(bySlug('demo-datiles-nuez'), data.products).x1,
    ).toBe(210);
    // La caja sin gluten cuesta lo mismo que las sin gluten que incluye.
    expect(
      demoVariantPrices(bySlug('demo-caja-sin-gluten'), data.products),
    ).toEqual(
      demoVariantPrices(bySlug('demo-almendra-naranja'), data.products),
    );
    for (const product of data.products) {
      const p = demoVariantPrices(product, data.products);
      expect(p.x6).toBeLessThan(p.x1 * 6);
      expect(p.x12).toBeLessThan(p.x6 * 2);
    }
  });

  it('un pack que incluye una galleta inexistente falla con un mensaje claro', () => {
    const pack = {
      ...data.products[0],
      pricing: { pack_of: ['demo-no-existe'] },
    };
    expect(() => demoVariantPrices(pack, data.products)).toThrow(
      'demo-no-existe',
    );
  });
});
