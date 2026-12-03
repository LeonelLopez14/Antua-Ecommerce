import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * PROPUESTA (Fase 19), NO APLICADA. Reprecia el catálogo de prueba a la escala uruguaya
 * (docs/precios-uruguay.md) y quita las imágenes de relleno de "Clásica con chips".
 * Comando, riesgos y vuelta atrás: docs/migraciones-pendientes.md.
 *
 * Solo toca datos de los seeds (productos `seed-*` y `demo-*`, cupones SEED10 y SEEDFIJO):
 * - Cada UPDATE exige el valor ANTERIOR del seed (`WHERE … AND price = <anterior>`). Un precio que
 *   alguien cambió desde el panel no se pisa, y `down` tampoco lo toca.
 * - Si el producto no existe en la base (por ejemplo, sin `seed:demo`), su fila no hace nada.
 * - Los pedidos ya hechos no cambian: guardan el precio de cuando se compraron.
 * - Las tres imágenes de relleno (círculos naranjas sobre fondos de color, del seed de la Fase 8)
 *   tapaban la ilustración propia en la tienda. Solo se borran las que no tienen archivo y siguen
 *   siendo esos `data:` exactos; `down` las vuelve a crear.
 *
 * Los valores están escritos acá (no se calculan con src/products/pricing.ts) para que la
 * migración siga haciendo lo mismo aunque la regla cambie. Un e2e verifica que coinciden con los seeds.
 */
type Change = readonly [key: string, before: number, after: number];

const PRODUCTS: readonly Change[] = [
  ['seed-almendras-coco', 2800, 210],
  ['seed-avellanas-blanco', 2900, 230],
  ['seed-avena-pasas', 2600, 190],
  ['seed-caja-regalo', 9800, 170],
  ['seed-clasica-chips', 2400, 150],
  ['seed-doble-cacao', 2700, 170],
  ['seed-inactivo', 1000, 150],
  ['seed-jengibre', 2550, 190],
  ['seed-limon-amapola', 2300, 150],
  ['seed-mani', 2500, 150],
  ['seed-temporada', 2750, 150],
  ['seed-triple-chocolate', 3100, 150],
  ['seed-vainilla-sin-azucar', 2650, 180],
  ['demo-clasica-chips', 130, 150],
  ['demo-doble-cacao', 150, 150],
  ['demo-almendra-naranja', 160, 190],
  ['demo-coco-limon', 150, 190],
  ['demo-avena-banana', 140, 170],
  ['demo-mani-cacao', 140, 170],
  ['demo-vainilla-eritritol', 150, 180],
  ['demo-datiles-nuez', 160, 210],
  ['demo-calabaza-especias', 150, 150],
  ['demo-frutilla-blanco', 160, 150],
  ['demo-caja-surtida', 140, 150],
  ['demo-caja-sin-gluten', 160, 190],
];

const VARIANTS: readonly Change[] = [
  ['SEED-seed-almendras-coco-x1', 2800, 210],
  ['SEED-seed-almendras-coco-x6', 15120, 1160],
  ['SEED-seed-almendras-coco-x12', 28560, 2190],
  ['SEED-seed-avellanas-blanco-x1', 2900, 230],
  ['SEED-seed-avellanas-blanco-x6', 15660, 1260],
  ['SEED-seed-avellanas-blanco-x12', 29580, 2380],
  ['SEED-seed-avena-pasas-x1', 2600, 190],
  ['SEED-seed-avena-pasas-x6', 14040, 1050],
  ['SEED-seed-avena-pasas-x12', 26520, 1980],
  ['SEED-seed-caja-regalo-x1', 9800, 170],
  ['SEED-seed-clasica-chips-x1', 2400, 150],
  ['SEED-seed-clasica-chips-x6', 12960, 840],
  ['SEED-seed-clasica-chips-x12', 24480, 1580],
  ['SEED-seed-doble-cacao-x1', 2700, 170],
  ['SEED-seed-doble-cacao-x6', 14580, 960],
  ['SEED-seed-doble-cacao-x12', 27540, 1820],
  ['SEED-seed-inactivo-x1', 1000, 150],
  ['SEED-seed-inactivo-x6', 5400, 840],
  ['SEED-seed-inactivo-x12', 10200, 1580],
  ['SEED-seed-jengibre-x1', 2550, 190],
  ['SEED-seed-jengibre-x6', 13770, 1050],
  ['SEED-seed-jengibre-x12', 26010, 1980],
  ['SEED-seed-limon-amapola-x1', 2300, 150],
  ['SEED-seed-limon-amapola-x6', 12420, 840],
  ['SEED-seed-limon-amapola-x12', 23460, 1580],
  ['SEED-seed-mani-x1', 2500, 150],
  ['SEED-seed-mani-x6', 13500, 840],
  ['SEED-seed-mani-x12', 25500, 1580],
  ['SEED-seed-temporada-x1', 2750, 150],
  ['SEED-seed-temporada-x6', 14850, 840],
  ['SEED-seed-temporada-x12', 28050, 1580],
  ['SEED-seed-triple-chocolate-x1', 3100, 150],
  ['SEED-seed-triple-chocolate-x6', 16740, 840],
  ['SEED-seed-triple-chocolate-x12', 31620, 1580],
  ['SEED-seed-vainilla-sin-azucar-x1', 2650, 180],
  ['SEED-seed-vainilla-sin-azucar-x6', 14310, 1000],
  ['SEED-seed-vainilla-sin-azucar-x12', 27030, 1900],
  ['DEMO-CLASICA-CHIPS-X1', 130, 150],
  ['DEMO-CLASICA-CHIPS-X6', 720, 840],
  ['DEMO-CLASICA-CHIPS-X12', 1330, 1580],
  ['DEMO-DOBLE-CACAO-X1', 150, 150],
  ['DEMO-DOBLE-CACAO-X6', 830, 840],
  ['DEMO-DOBLE-CACAO-X12', 1530, 1580],
  ['DEMO-ALMENDRA-NARANJA-X1', 160, 190],
  ['DEMO-ALMENDRA-NARANJA-X6', 880, 1050],
  ['DEMO-ALMENDRA-NARANJA-X12', 1630, 1980],
  ['DEMO-COCO-LIMON-X1', 150, 190],
  ['DEMO-COCO-LIMON-X6', 830, 1050],
  ['DEMO-COCO-LIMON-X12', 1530, 1980],
  ['DEMO-AVENA-BANANA-X1', 140, 170],
  ['DEMO-AVENA-BANANA-X6', 770, 960],
  ['DEMO-AVENA-BANANA-X12', 1430, 1820],
  ['DEMO-MANI-CACAO-X1', 140, 170],
  ['DEMO-MANI-CACAO-X6', 770, 960],
  ['DEMO-MANI-CACAO-X12', 1430, 1820],
  ['DEMO-VAINILLA-ERITRITOL-X1', 150, 180],
  ['DEMO-VAINILLA-ERITRITOL-X6', 830, 1000],
  ['DEMO-VAINILLA-ERITRITOL-X12', 1530, 1900],
  ['DEMO-DATILES-NUEZ-X1', 160, 210],
  ['DEMO-DATILES-NUEZ-X6', 880, 1160],
  ['DEMO-DATILES-NUEZ-X12', 1630, 2190],
  ['DEMO-CALABAZA-ESPECIAS-X1', 150, 150],
  ['DEMO-CALABAZA-ESPECIAS-X6', 830, 840],
  ['DEMO-CALABAZA-ESPECIAS-X12', 1530, 1580],
  ['DEMO-FRUTILLA-BLANCO-X1', 160, 150],
  ['DEMO-FRUTILLA-BLANCO-X6', 880, 840],
  ['DEMO-FRUTILLA-BLANCO-X12', 1630, 1580],
  ['DEMO-CAJA-SURTIDA-X1', 140, 150],
  ['DEMO-CAJA-SURTIDA-X6', 770, 840],
  ['DEMO-CAJA-SURTIDA-X12', 1430, 1580],
  ['DEMO-CAJA-SIN-GLUTEN-X1', 160, 190],
  ['DEMO-CAJA-SIN-GLUTEN-X6', 880, 1050],
  ['DEMO-CAJA-SIN-GLUTEN-X12', 1630, 1980],
];

const PLACEHOLDER_IMAGES: readonly { url: string; sort_order: number }[] = [
  {
    url: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 10%22%3E%3Crect width=%2210%22 height=%2210%22 fill=%22%23FFF2BD%22/%3E%3Ccircle cx=%225%22 cy=%225%22 r=%223.5%22 fill=%22%23C98A4B%22/%3E%3C/svg%3E',
    sort_order: 2,
  },
  {
    url: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 10%22%3E%3Crect width=%2210%22 height=%2210%22 fill=%22%23A8B89A%22/%3E%3Ccircle cx=%225%22 cy=%225%22 r=%223.5%22 fill=%22%23C98A4B%22/%3E%3C/svg%3E',
    sort_order: 1,
  },
  {
    url: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 10 10%22%3E%3Crect width=%2210%22 height=%2210%22 fill=%22%23F7F5FF%22/%3E%3Ccircle cx=%225%22 cy=%225%22 r=%223.5%22 fill=%22%23C98A4B%22/%3E%3C/svg%3E',
    sort_order: 3,
  },
];

const COUPONS = [
  // [código, columna, antes, después]
  ['SEED10', 'min_order_amount', 5000, 1500],
  ['SEEDFIJO', 'discount_value', 1000, 100],
] as const;

export const REPRICE_DATA = { PRODUCTS, VARIANTS, COUPONS, PLACEHOLDER_IMAGES };

export class RepriceCatalogUruguay1795100000000 implements MigrationInterface {
  name = 'RepriceCatalogUruguay1795100000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await this.apply(queryRunner, 'up');
    await queryRunner.query(
      `DELETE i FROM \`product_images\` i JOIN \`products\` p ON p.\`id\` = i.\`productId\`
       WHERE p.\`slug\` = 'seed-clasica-chips' AND i.\`file_name\` IS NULL AND i.\`url\` IN (?, ?, ?)`,
      PLACEHOLDER_IMAGES.map((image) => image.url),
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await this.apply(queryRunner, 'down');
    for (const image of PLACEHOLDER_IMAGES) {
      // La principal vuelve a ser la de sort_order 1, solo si el producto no tiene otra principal.
      await queryRunner.query(
        `INSERT INTO \`product_images\` (\`url\`, \`sort_order\`, \`productId\`, \`is_primary\`, \`file_name\`)
         SELECT ?, ?, p.\`id\`,
           ? AND NOT EXISTS (SELECT 1 FROM \`product_images\` x WHERE x.\`productId\` = p.\`id\` AND x.\`is_primary\` = 1),
           NULL
         FROM \`products\` p
         WHERE p.\`slug\` = 'seed-clasica-chips'
           AND NOT EXISTS (SELECT 1 FROM \`product_images\` y WHERE y.\`productId\` = p.\`id\` AND y.\`url\` = ?)`,
        [image.url, image.sort_order, image.sort_order === 1, image.url],
      );
    }
  }

  private async apply(queryRunner: QueryRunner, direction: 'up' | 'down') {
    const pick = ([, before, after]: Change) =>
      direction === 'up' ? [after, before] : [before, after];
    for (const change of PRODUCTS) {
      const [to, from] = pick(change);
      await queryRunner.query(
        'UPDATE `products` SET `base_price` = ? WHERE `slug` = ? AND `base_price` = ?',
        [to, change[0], from],
      );
    }
    for (const change of VARIANTS) {
      const [to, from] = pick(change);
      await queryRunner.query(
        'UPDATE `product_variants` SET `price` = ? WHERE `sku` = ? AND `price` = ?',
        [to, change[0], from],
      );
    }
    for (const [code, column, before, after] of COUPONS) {
      const [to, from] = direction === 'up' ? [after, before] : [before, after];
      // `column` sale de la lista fija de arriba, nunca de afuera.
      await queryRunner.query(
        `UPDATE \`coupons\` SET \`${column}\` = ? WHERE \`code\` = ? AND \`${column}\` = ?`,
        [to, code, from],
      );
    }
  }
}
