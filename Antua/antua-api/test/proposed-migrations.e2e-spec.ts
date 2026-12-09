import request from 'supertest';
import { DataSource } from 'typeorm';
import { OrdersIndexes1794900000000 } from 'src/database/proposed/1794900000000-OrdersIndexes';
import { ProductsUpdatedAt1795000000000 } from 'src/database/proposed/1795000000000-ProductsUpdatedAt';
import {
  REPRICE_DATA,
  RepriceCatalogUruguay1795100000000,
} from 'src/database/proposed/1795100000000-RepriceCatalogUruguay';
import { Product } from 'src/products/entities/product.entity';
import { ProductImage } from 'src/products/entities/product-image.entity';
import { ProductVariant } from 'src/products/entities/product-variant.entity';
import {
  createCoupon,
  createProduct,
  createTestApp,
  resetDatabase,
  TestApp,
} from './helpers';

/**
 * Las migraciones propuestas (src/database/proposed) NO se aplican en ninguna base real. Acá se
 * prueban up y down solo contra antua_test (createTestApp se niega a usar otra base), y al final la
 * base queda como la dejan las migraciones aplicadas.
 */
describe('migraciones propuestas (solo en antua_test)', () => {
  let app: TestApp;
  let db: DataSource;

  const columnExists = async () =>
    (
      await db.query<unknown[]>(
        "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'products' AND COLUMN_NAME = 'updated_at'",
      )
    ).length > 0;
  const orderIndexes = async () =>
    (
      await db.query<{ name: string }[]>(
        "SELECT DISTINCT INDEX_NAME AS name FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' AND INDEX_NAME LIKE 'IDX_orders_%' ORDER BY name",
      )
    ).map((row) => row.name);
  const run = async (
    step: (
      runner: ReturnType<DataSource['createQueryRunner']>,
    ) => Promise<void>,
  ) => {
    const runner = db.createQueryRunner();
    try {
      await step(runner);
    } finally {
      await runner.release();
    }
  };
  const sitemapLastmod = async (slug: string) => {
    const res = await request(app.getHttpServer())
      .get('/sitemap.xml')
      .expect(200);
    const match = new RegExp(
      `/producto/${slug}</loc>(?:<lastmod>([^<]+)</lastmod>)?`,
    ).exec(res.text);
    expect(match).not.toBeNull();
    return match?.[1] ?? null;
  };

  beforeAll(async () => {
    ({ app, db } = await createTestApp());
  });
  beforeEach(() => resetDatabase(db));
  afterAll(async () => {
    // Si un test falló a mitad de camino, se intenta dejar el esquema como estaba. Si eso también
    // falla, se cierra la app igual (si no, Jest queda colgado) y el error se ve en la salida.
    try {
      if (await columnExists())
        await run((r) => new ProductsUpdatedAt1795000000000().down(r));
      if ((await orderIndexes()).length)
        await run((r) => new OrdersIndexes1794900000000().down(r));
    } finally {
      await app.close();
    }
  });

  it('ProductsUpdatedAt: up toma la fecha de la auditoría, el sitemap la usa y down la quita', async () => {
    const { product: edited } = await createProduct(db, 'editada');
    await createProduct(db, 'nunca-editada');
    await db.query(
      "INSERT INTO admin_audit_log (action, entity, entity_id, changes, created_at) VALUES ('update', 'product', ?, NULL, '2026-01-02 03:04:05')",
      [edited.id],
    );

    // Sin la columna: el sitemap usa la auditoría y omite lastmod si no hay.
    expect(await columnExists()).toBe(false);
    expect(await sitemapLastmod('editada')).toBe('2026-01-02T03:04:05.000Z');
    expect(await sitemapLastmod('nunca-editada')).toBeNull();

    const before = Date.now() - 5000;
    await run((r) => new ProductsUpdatedAt1795000000000().up(r));
    expect(await columnExists()).toBe(true);

    const rows = await db.query<{ slug: string; updated_at: Date }[]>(
      'SELECT slug, updated_at FROM products ORDER BY slug',
    );
    const updatedAt = Object.fromEntries(
      rows.map((row) => [row.slug, new Date(row.updated_at).getTime()]),
    );
    expect(new Date(updatedAt['editada']).toISOString()).toBe(
      '2026-01-02T03:04:05.000Z',
    );
    expect(updatedAt['nunca-editada']).toBeGreaterThan(before);

    // Con la columna, sin reiniciar la API.
    expect(await sitemapLastmod('editada')).toBe('2026-01-02T03:04:05.000Z');
    expect(await sitemapLastmod('nunca-editada')).toMatch(/^\d{4}-\d\d-\d\dT/);

    // ON UPDATE la mueve sola en cualquier cambio de la fila, aunque la entidad todavía no la tenga.
    await db
      .getRepository(Product)
      .update({ id: edited.id }, { description: 'Otra' });
    const after = new Date((await sitemapLastmod('editada')) ?? 0).getTime();
    expect(after).toBeGreaterThan(before);

    await run((r) => new ProductsUpdatedAt1795000000000().down(r));
    expect(await columnExists()).toBe(false);
    expect(await sitemapLastmod('editada')).toBe('2026-01-02T03:04:05.000Z');
  });

  it('OrdersIndexes: up crea los tres índices y down deja todos los índices como estaban', async () => {
    const allIndexes = async () =>
      (
        await db.query<{ name: string; cols: string }[]>(
          "SELECT INDEX_NAME AS name, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS cols FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'orders' GROUP BY INDEX_NAME ORDER BY INDEX_NAME",
        )
      ).map((row) => `${row.name}(${row.cols})`);
    const original = await allIndexes();
    expect(await orderIndexes()).toEqual([]);

    await run((r) => new OrdersIndexes1794900000000().up(r));
    expect(await orderIndexes()).toEqual([
      'IDX_orders_created',
      'IDX_orders_status_payment',
      'IDX_orders_user_created',
    ]);

    // Incluye el índice de la FK de userId, que MySQL borra al crear el compuesto.
    await run((r) => new OrdersIndexes1794900000000().down(r));
    expect(await allIndexes()).toEqual(original);
  });

  it('RepriceCatalogUruguay: up reprecia sin pisar lo editado y quita las imágenes de relleno; down lo revierte', async () => {
    // Un producto del seed con los precios anteriores y sus tres imágenes de relleno.
    const product = await db.getRepository(Product).save({
      name: 'Clásica con chips',
      slug: 'seed-clasica-chips',
      ingredients: 'Harina, manteca',
      allergens: 'Gluten',
      description: 'De prueba',
      base_price: 2400,
      is_active: true,
    });
    const variants = db.getRepository(ProductVariant);
    for (const [sku, price] of [
      ['SEED-seed-clasica-chips-x1', 2400],
      ['SEED-seed-clasica-chips-x6', 12960],
      // Editado desde el panel: no tiene el precio del seed y no se toca.
      ['SEED-seed-clasica-chips-x12', 23000],
    ] as const) {
      await variants.save({
        name: sku.slice(-3),
        sku,
        price,
        stock: 5,
        is_active: true,
        product,
      });
    }
    const images = db.getRepository(ProductImage);
    for (const image of REPRICE_DATA.PLACEHOLDER_IMAGES) {
      await images.save({
        ...image,
        is_primary: image.sort_order === 1,
        product,
      });
    }
    // Una foto real (con archivo): nunca se borra.
    await images.save({
      url: '/uploads/products/real.webp',
      file_name: 'real.webp',
      sort_order: 4,
      is_primary: false,
      product,
    });
    await createCoupon(db, 'SEED10', {
      discount_type: 'percentage',
      discount_value: 10,
      min_order_amount: 5000,
    });
    await createCoupon(db, 'SEEDFIJO', { discount_value: 1000 });

    const snapshot = async () => ({
      base: Number(
        (await db.getRepository(Product).findOneByOrFail({ id: product.id }))
          .base_price,
      ),
      prices: (
        await variants.find({
          where: { product: { id: product.id } },
          order: { sku: 'ASC' },
        })
      ).map((v) => [v.sku, Number(v.price)]),
      images: (
        await images.find({
          where: { product: { id: product.id } },
          order: { sort_order: 'ASC' },
        })
      ).map((i) => [i.sort_order, i.is_primary, i.file_name]),
      coupons: (
        await db.query<{ code: string; min: string | null; value: string }[]>(
          "SELECT code, min_order_amount AS min, discount_value AS value FROM coupons WHERE code IN ('SEED10','SEEDFIJO') ORDER BY code",
        )
      ).map((c) => [c.code, Number(c.min ?? 0), Number(c.value)]),
    });
    const before = await snapshot();

    await run((r) => new RepriceCatalogUruguay1795100000000().up(r));
    expect(await snapshot()).toEqual({
      base: 150,
      prices: [
        ['SEED-seed-clasica-chips-x1', 150],
        ['SEED-seed-clasica-chips-x12', 23000],
        ['SEED-seed-clasica-chips-x6', 840],
      ],
      images: [[4, false, 'real.webp']],
      coupons: [
        ['SEED10', 1500, 10],
        ['SEEDFIJO', 0, 100],
      ],
    });
    // Aplicarla dos veces no cambia nada (cada UPDATE exige el valor anterior).
    await run((r) => new RepriceCatalogUruguay1795100000000().up(r));
    expect((await snapshot()).base).toBe(150);

    await run((r) => new RepriceCatalogUruguay1795100000000().down(r));
    expect(await snapshot()).toEqual(before);
  });
});
