# Precios en Uruguay

Cómo se definieron los precios de Antua (Fase 19).
- **Moneda:** pesos uruguayos (UYU).
- **IVA:** incluido, como es habitual al consumidor.
- **Formato:** `$ 1.580` (símbolo `$`, punto de miles, sin decimales), con `formatPrice` (`antua-web/src/lib/format.ts`), el único formateador de montos de la app.

## Referencias del mercado (diciembre de 2026)

Precios observados en sitios públicos.

| Referencia | Producto | Precio |
|---|---|---|
| Frookies (Punta Carretas, Montevideo), cookies estilo NY grandes y caseras | Cookie simple | $100 c/u |
| | Cookie rellena (dulce de leche, Nutella, cream cheese) | $130 c/u |
| | Cookie de pistacho | $150 c/u |
| | Pack 3 simples / 6 simples | $280 / $500 |
| | Pack 3 rellenas / 6 rellenas | $350 / $680 |
| | Cookie cake | desde $750 |
| Bliss Cookies (Punta Carretas), precio de lista sin descuentos | Cookie (Salty Bliss, Red Velvet) | $220 c/u |
| | Box de 6 cookies | $1.200 (≈ $200 c/u) |
| | Mini cookies con dip | $240 |
| El Granero (Montevideo) | "Galletas Cookies 6 unidades" (gama económica) | $189 |
| Salertti | Box sin azúcar, chocolates y galletas sin gluten | $1.490 |
| Mercado Natural | Galleta de avena sin gluten, 66 g | $80 |
| | Galletas con chips de chocolate sin azúcar, 150 g | $214 |
| Supermercados y Mercado Libre Uruguay (industriales sin gluten) | Cookies sin gluten, 150 g | $136 a $219 |
| | Galletas con frutos secos sin gluten, 200 g | $390 |
| Envíos | Montevideo, tiendas de repostería | de $90 a $400 (envío gratis en compras grandes) |

Fuentes:
- Frookies: https://frookies.uy
- Bliss Cookies: https://bliss-cookies-punta-carretas.reorder.io
- El Granero: https://elgranero.com.uy
- Salertti: https://salertti.com
- Mercado Natural: https://mercadonaturaluy.com
- Mercado Libre Uruguay: https://listado.mercadolibre.com.uy
- Emporio: https://emporio.com.uy

## Limitaciones

- **Recargos estimados:** no se encontraron precios publicados, por unidad, de galletas **caseras** sin gluten, veganas o sin azúcar en Uruguay. Los recargos de esas variantes son una **estimación**, basada en:
  - la diferencia entre productos industriales con y sin esas características;
  - el recargo de las rellenas de Frookies (+30 %).
- **Precios que cambian:** los de la competencia varían y algunos no tienen fecha. Hay que revisarlos antes de un lanzamiento real.

## Regla de precios

**Posicionamiento:** artesanal premium accesible, entre Frookies (más económico) y Bliss (más caro).

La regla está en `antua-api/src/products/pricing.ts` (`PRICE_RULE`). Los seeds la usan y sus tests la verifican: para cambiar un coeficiente, se cambia ahí y se regeneran los seeds.

- **Galleta clásica suelta:** $150.
- **Cajas:** caja de 6 = 6 × suelta × 0,93; caja de 12 = 12 × suelta × 0,88.
- **Recargos sobre el precio base:**
  - sin gluten ×1,25;
  - sin azúcar ×1,20;
  - vegana ×1,15;
  - rellena ×1,30;
  - ingrediente premium ×1,50.

  Si un producto reúne varios, se multiplican, con un tope de ×1,60.
- **Redondeo:** al múltiplo de $10 más cercano. Las cajas se calculan con el precio **sin redondear** de la suelta, así el redondeo no se acumula.
- **Packs surtidos:** cuestan el promedio de las galletas que incluyen (su lista está en el seed, `pricing.pack_of`).

### Referencia resultante

| Tipo | Suelta | Caja de 6 | Caja de 12 |
|---|---|---|---|
| Clásica | $150 | $840 | $1.580 |
| Sin gluten | $190 | $1.050 | $1.980 |
| Vegana | $170 | $960 | $1.820 |
| Sin azúcar | $180 | $1.000 | $1.900 |

**Diferencias con la tabla del pedido de la Fase 19:** esa tabla tenía caja de 12 clásica $1.600, sin gluten $2.000, vegana $970 / $1.840 y sin azúcar $1.010 / $1.920. Esos valores no salen de la regla escrita: por ejemplo, 12 × 150 × 0,88 = 1.584, que redondeado a $10 da $1.580. Se aplicó la regla tal cual. Si preferís los valores de la tabla, hay dos opciones:
- redondear las cajas a $50 o a $100;
- ajustar los factores.

### Rasgos que no salen de las categorías

- **Premium:** "Avellanas y chocolate blanco" (`seed-avellanas-blanco`), por la avellana, que es el ingrediente más caro del catálogo. El resto de los frutos secos (almendra, nuez, maní) se consideran habituales.
- **Rellenas:** hoy no hay ninguna.
- **Caja surtida de regalo (`seed-caja-regalo`):** el promedio de clásica con chips, doble cacao, triple chocolate, limón y amapola, maní, y avellanas.
- **Caja surtida (`demo-caja-surtida`):** el promedio de chips de chocolate, cacao intenso, frutilla y chocolate blanco, y calabaza y especias.
- **Caja sin gluten (`demo-caja-sin-gluten`):** el promedio de almendra y naranja, y coco y limón.

## Envío

- **Tarifa:** $250 para todo el país. Hoy hay una sola zona (`SHIPPING_FLAT_RATE`); la estructura de zonas no existe y no se agregó.
- **Envío gratis:** desde $2.000 de compra, ya descontado el cupón (`SHIPPING_FREE_FROM`).
- **Dónde se configura:** las dos variables viven en el `.env` de la API. Un único cálculo, `antua-api/src/orders/shipping.ts`, lo usan el carrito y el pedido.
- **Lo que ve el cliente:** el carrito muestra "Gratis" o cuánto falta para el envío gratis.
- **Retiro en local:** no existe. DESIGN.md pide un único método de envío, sin selector, así que agregarlo es una decisión pendiente.

## Cupones de prueba

| Cupón | Antes | Ahora |
|---|---|---|
| `SEED10` (10 %) | mínimo $5.000 | mínimo $1.500 |
| `SEEDFIJO` (monto fijo) | $1.000 de descuento | $100 de descuento |
| `DEMO10` (10 %, demostración) | mínimo $1.000 | sin cambios |

## Precio de cada producto

Antes y después, para los seeds de desarrollo (`seed-*`) y de demostración (`demo-*`). Para la base de desarrollo hay una migración propuesta, sin aplicar: ver [migraciones-pendientes.md](migraciones-pendientes.md).

| Producto | Slug | Categorías | Variación | Antes | Ahora |
|---|---|---|---|---|---|
| Almendras y coco | `seed-almendras-coco` | veganas, sin-azucar | Suelta | $2.800 | **$210** |
| Almendras y coco | `seed-almendras-coco` | veganas, sin-azucar | Caja de 6 | $15.120 | **$1.160** |
| Almendras y coco | `seed-almendras-coco` | veganas, sin-azucar | Caja de 12 | $28.560 | **$2.190** |
| Avellanas y chocolate blanco | `seed-avellanas-blanco` | clasicas | Suelta | $2.900 | **$230** |
| Avellanas y chocolate blanco | `seed-avellanas-blanco` | clasicas | Caja de 6 | $15.660 | **$1.260** |
| Avellanas y chocolate blanco | `seed-avellanas-blanco` | clasicas | Caja de 12 | $29.580 | **$2.380** |
| Avena y pasas | `seed-avena-pasas` | sin-gluten | Suelta | $2.600 | **$190** |
| Avena y pasas | `seed-avena-pasas` | sin-gluten | Caja de 6 | $14.040 | **$1.050** |
| Avena y pasas | `seed-avena-pasas` | sin-gluten | Caja de 12 | $26.520 | **$1.980** |
| Caja surtida de regalo | `seed-caja-regalo` | packs | Suelta | $9.800 | **$170** |
| Clásica con chips | `seed-clasica-chips` | clasicas | Suelta | $2.400 | **$150** |
| Clásica con chips | `seed-clasica-chips` | clasicas | Caja de 6 | $12.960 | **$840** |
| Clásica con chips | `seed-clasica-chips` | clasicas | Caja de 12 | $24.480 | **$1.580** |
| Doble cacao | `seed-doble-cacao` | veganas | Suelta | $2.700 | **$170** |
| Doble cacao | `seed-doble-cacao` | veganas | Caja de 6 | $14.580 | **$960** |
| Doble cacao | `seed-doble-cacao` | veganas | Caja de 12 | $27.540 | **$1.820** |
| Producto inactivo | `seed-inactivo` | — | Suelta | $1.000 | **$150** |
| Producto inactivo | `seed-inactivo` | — | Caja de 6 | $5.400 | **$840** |
| Producto inactivo | `seed-inactivo` | — | Caja de 12 | $10.200 | **$1.580** |
| Jengibre especiada | `seed-jengibre` | sin-gluten | Suelta | $2.550 | **$190** |
| Jengibre especiada | `seed-jengibre` | sin-gluten | Caja de 6 | $13.770 | **$1.050** |
| Jengibre especiada | `seed-jengibre` | sin-gluten | Caja de 12 | $26.010 | **$1.980** |
| Limón y amapola | `seed-limon-amapola` | clasicas | Suelta | $2.300 | **$150** |
| Limón y amapola | `seed-limon-amapola` | clasicas | Caja de 6 | $12.420 | **$840** |
| Limón y amapola | `seed-limon-amapola` | clasicas | Caja de 12 | $23.460 | **$1.580** |
| Mantequilla de maní | `seed-mani` | clasicas | Suelta | $2.500 | **$150** |
| Mantequilla de maní | `seed-mani` | clasicas | Caja de 6 | $13.500 | **$840** |
| Mantequilla de maní | `seed-mani` | clasicas | Caja de 12 | $25.500 | **$1.580** |
| Cookie de temporada | `seed-temporada` | clasicas | Suelta | $2.750 | **$150** |
| Cookie de temporada | `seed-temporada` | clasicas | Caja de 6 | $14.850 | **$840** |
| Cookie de temporada | `seed-temporada` | clasicas | Caja de 12 | $28.050 | **$1.580** |
| Triple chocolate | `seed-triple-chocolate` | clasicas | Suelta | $3.100 | **$150** |
| Triple chocolate | `seed-triple-chocolate` | clasicas | Caja de 6 | $16.740 | **$840** |
| Triple chocolate | `seed-triple-chocolate` | clasicas | Caja de 12 | $31.620 | **$1.580** |
| Vainilla sin azúcar | `seed-vainilla-sin-azucar` | sin-azucar | Suelta | $2.650 | **$180** |
| Vainilla sin azúcar | `seed-vainilla-sin-azucar` | sin-azucar | Caja de 6 | $14.310 | **$1.000** |
| Vainilla sin azúcar | `seed-vainilla-sin-azucar` | sin-azucar | Caja de 12 | $27.030 | **$1.900** |
| Chips de chocolate | `demo-clasica-chips` | clasicas | Suelta | $130 | **$150** |
| Chips de chocolate | `demo-clasica-chips` | clasicas | Caja de 6 | $720 | **$840** |
| Chips de chocolate | `demo-clasica-chips` | clasicas | Caja de 12 | $1.330 | **$1.580** |
| Cacao intenso | `demo-doble-cacao` | clasicas | Suelta | $150 | **$150** |
| Cacao intenso | `demo-doble-cacao` | clasicas | Caja de 6 | $830 | **$840** |
| Cacao intenso | `demo-doble-cacao` | clasicas | Caja de 12 | $1.530 | **$1.580** |
| Almendra y naranja | `demo-almendra-naranja` | sin-gluten | Suelta | $160 | **$190** |
| Almendra y naranja | `demo-almendra-naranja` | sin-gluten | Caja de 6 | $880 | **$1.050** |
| Almendra y naranja | `demo-almendra-naranja` | sin-gluten | Caja de 12 | $1.630 | **$1.980** |
| Coco y limón | `demo-coco-limon` | sin-gluten | Suelta | $150 | **$190** |
| Coco y limón | `demo-coco-limon` | sin-gluten | Caja de 6 | $830 | **$1.050** |
| Coco y limón | `demo-coco-limon` | sin-gluten | Caja de 12 | $1.530 | **$1.980** |
| Avena y banana | `demo-avena-banana` | veganas | Suelta | $140 | **$170** |
| Avena y banana | `demo-avena-banana` | veganas | Caja de 6 | $770 | **$960** |
| Avena y banana | `demo-avena-banana` | veganas | Caja de 12 | $1.430 | **$1.820** |
| Maní y cacao | `demo-mani-cacao` | veganas | Suelta | $140 | **$170** |
| Maní y cacao | `demo-mani-cacao` | veganas | Caja de 6 | $770 | **$960** |
| Maní y cacao | `demo-mani-cacao` | veganas | Caja de 12 | $1.430 | **$1.820** |
| Vainilla y canela | `demo-vainilla-eritritol` | sin-azucar | Suelta | $150 | **$180** |
| Vainilla y canela | `demo-vainilla-eritritol` | sin-azucar | Caja de 6 | $830 | **$1.000** |
| Vainilla y canela | `demo-vainilla-eritritol` | sin-azucar | Caja de 12 | $1.530 | **$1.900** |
| Dátiles y nuez | `demo-datiles-nuez` | sin-azucar, veganas | Suelta | $160 | **$210** |
| Dátiles y nuez | `demo-datiles-nuez` | sin-azucar, veganas | Caja de 6 | $880 | **$1.160** |
| Dátiles y nuez | `demo-datiles-nuez` | sin-azucar, veganas | Caja de 12 | $1.630 | **$2.190** |
| Calabaza y especias | `demo-calabaza-especias` | de-temporada | Suelta | $150 | **$150** |
| Calabaza y especias | `demo-calabaza-especias` | de-temporada | Caja de 6 | $830 | **$840** |
| Calabaza y especias | `demo-calabaza-especias` | de-temporada | Caja de 12 | $1.530 | **$1.580** |
| Frutilla y chocolate blanco | `demo-frutilla-blanco` | de-temporada | Suelta | $160 | **$150** |
| Frutilla y chocolate blanco | `demo-frutilla-blanco` | de-temporada | Caja de 6 | $880 | **$840** |
| Frutilla y chocolate blanco | `demo-frutilla-blanco` | de-temporada | Caja de 12 | $1.630 | **$1.580** |
| Caja surtida | `demo-caja-surtida` | packs, clasicas | Suelta | $140 | **$150** |
| Caja surtida | `demo-caja-surtida` | packs, clasicas | Caja de 6 | $770 | **$840** |
| Caja surtida | `demo-caja-surtida` | packs, clasicas | Caja de 12 | $1.430 | **$1.580** |
| Caja sin gluten | `demo-caja-sin-gluten` | packs, sin-gluten | Suelta | $160 | **$190** |
| Caja sin gluten | `demo-caja-sin-gluten` | packs, sin-gluten | Caja de 6 | $880 | **$1.050** |
| Caja sin gluten | `demo-caja-sin-gluten` | packs, sin-gluten | Caja de 12 | $1.630 | **$1.980** |
