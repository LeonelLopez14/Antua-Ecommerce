# Catálogo visual

Cada **tipo de galleta** del catálogo y cada **variación**, con su slug y su ilustración. Esta tabla manda: el mapeo de `src/illustrations/cookieIllustrations.ts` la implementa, y un test (`cookieIllustrations.test.tsx`) falla si un producto de los seeds no tiene ilustración propia, o si sus etiquetas no coinciden.

**De dónde sale el catálogo** (Fase 18, Parte 0):
- **Seeds:** `antua-api/scripts/seed-data.json` (desarrollo, 13 productos) y `seed-demo-data.json` (demostración, 12).
- **Base de desarrollo:** se leyó en modo solo lectura y no tiene productos propios, solo los del seed (más uno inactivo que creó un e2e).
- **Entidades:** `products` → `product_variants` (x1/x6/x12) y `product_tags` (categorías).

## Variaciones

| Variación | De dónde sale | Cómo se ve en la ilustración |
|---|---|---|
| **x1** (1 galleta) | Variante `x1` | Una galleta grande |
| **x6** (caja de 6) | Variante `x6` | Bandeja de papel con 6 galletas, y la etiqueta "×6" |
| **x12** (caja de 12) | Variante `x12` | Bandeja con 12 galletas, y la etiqueta "×12" |
| **Pack** | Categoría `packs` | Caja de regalo con moño y galletas asomando. En x6/x12, bandeja con cinta |
| **Sin gluten** | Categoría `sin-gluten` | Insignia con una espiga tachada, y fondo `surface` |
| **Vegana** | Categoría `veganas` | Insignia con una hoja, y fondo salvia |
| **Sin azúcar** | Categoría `sin-azucar` | Insignia con un terrón tachado |
| **De temporada** | Categoría `de-temporada` | Insignia con una hoja de otoño |
| **Clásica** | Categoría `clasicas` | Sin insignia, fondo `accent-secondary` |

- **No se distinguen solo por color:** cambia la cantidad de galletas, aparece la etiqueta con el número, cambia la forma (bandeja o caja de regalo) y se suma la insignia dibujada.
- **Texto equivalente en pantalla:** la ilustración es decorativa (`aria-hidden`). La tarjeta muestra las etiquetas (`TagBadge`) y el selector de la ficha dice "1 galleta", "Caja de 6" o "Caja de 12".

## Tipos de galleta

| Producto | Slug | Origen | Categorías | Variantes | Ilustración (tipo de galleta y presentación) | Propia |
|---|---|---|---|---|---|---|
| Almendras y coco | `seed-almendras-coco` | desarrollo | veganas, sin-azucar | x1 / x6 / x12 | masa #E8C48F, frutos secos, con migas; galleta | ✓ |
| Avellanas y chocolate blanco | `seed-avellanas-blanco` | desarrollo | clasicas | x1 / x6 / x12 | masa #D9A066, trozos, lisa; galleta | ✓ |
| Avena y pasas | `seed-avena-pasas` | desarrollo | sin-gluten | x1 / x6 / x12 | masa #D3A46B, copos de avena, con migas; galleta | ✓ |
| Caja surtida de regalo | `seed-caja-regalo` | desarrollo | packs | x1 | masa #D9A066, chips, lisa; caja de regalo | ✓ |
| Clásica con chips | `seed-clasica-chips` | desarrollo | clasicas | x1 / x6 / x12 | masa #D9A066, chips, lisa; galleta | ✓ |
| Doble cacao | `seed-doble-cacao` | desarrollo | veganas | x1 / x6 / x12 | masa #6B4430, trozos, agrietada; galleta | ✓ |
| Producto inactivo | `seed-inactivo` | desarrollo (inactivo) | — | x1 / x6 / x12 | genérica; galleta | genérica |
| Jengibre especiada | `seed-jengibre` | desarrollo | sin-gluten | x1 / x6 / x12 | masa #C27E43, especias o granas, agrietada; galleta | ✓ |
| Limón y amapola | `seed-limon-amapola` | desarrollo | clasicas | x1 / x6 / x12 | masa #F0D58F, semillas, lisa; galleta | ✓ |
| Mantequilla de maní | `seed-mani` | desarrollo | clasicas | x1 / x6 / x12 | masa #D7A05F, lisa (marcas de tenedor), agrietada; galleta | ✓ |
| Cookie de temporada | `seed-temporada` | desarrollo | clasicas | x1 / x6 / x12 | masa #D98B45, especias o granas, lisa; galleta | ✓ |
| Triple chocolate | `seed-triple-chocolate` | desarrollo | clasicas | x1 / x6 / x12 | masa #5E3A28, trozos, agrietada; galleta | ✓ |
| Vainilla sin azúcar | `seed-vainilla-sin-azucar` | desarrollo | sin-azucar | x1 / x6 / x12 | masa #EDCB91, lisa (marcas de tenedor), lisa; galleta | ✓ |
| Chips de chocolate | `demo-clasica-chips` | demo | clasicas | x1 / x6 / x12 | masa #D9A066, chips, lisa; galleta | ✓ |
| Cacao intenso | `demo-doble-cacao` | demo | clasicas | x1 / x6 / x12 | masa #6B4430, trozos, agrietada; galleta | ✓ |
| Almendra y naranja | `demo-almendra-naranja` | demo | sin-gluten | x1 / x6 / x12 | masa #E3B77A, frutos secos, con migas; galleta | ✓ |
| Coco y limón | `demo-coco-limon` | demo | sin-gluten | x1 / x6 / x12 | masa #EFD9A8, coco rallado, con migas; galleta | ✓ |
| Avena y banana | `demo-avena-banana` | demo | veganas | x1 / x6 / x12 | masa #C9995C, copos de avena, con migas; galleta | ✓ |
| Maní y cacao | `demo-mani-cacao` | demo | veganas | x1 / x6 / x12 | masa #A9714A, frutos secos, agrietada; galleta | ✓ |
| Vainilla y canela | `demo-vainilla-eritritol` | demo | sin-azucar | x1 / x6 / x12 | masa #EDCB91, especias o granas, lisa; galleta | ✓ |
| Dátiles y nuez | `demo-datiles-nuez` | demo | sin-azucar, veganas | x1 / x6 / x12 | masa #9C6B45, trozos, con migas; galleta | ✓ |
| Calabaza y especias | `demo-calabaza-especias` | demo | de-temporada | x1 / x6 / x12 | masa #D98B45, especias o granas, agrietada; galleta | ✓ |
| Frutilla y chocolate blanco | `demo-frutilla-blanco` | demo | de-temporada | x1 / x6 / x12 | masa #E8C48F, frutos rojos, lisa; galleta | ✓ |
| Caja surtida | `demo-caja-surtida` | demo | packs, clasicas | x1 / x6 / x12 | masa #D9A066, chips, lisa; caja de regalo | ✓ |
| Caja sin gluten | `demo-caja-sin-gluten` | demo | packs, sin-gluten | x1 / x6 / x12 | masa #E3B77A, frutos secos, con migas; caja de regalo | ✓ |

`seed-inactivo` no se muestra en la tienda y usa la genérica a propósito.

## Producto nuevo sin ilustración

Usa la **galleta genérica**: masa clásica con chips, y fondo e insignias según sus categorías. En desarrollo avisa una vez por consola con el slug. Para darle una propia, se agrega una entrada en `COOKIE_LOOKS` (y en `CATALOG_TAGS`, si está en los seeds) y se corre `pnpm assets:ilustraciones`.

## Archivos y revisión

- **Página de revisión:** `/dev/ilustraciones`, solo en desarrollo. Muestra todo en claro y oscuro.
- **SVG sueltos:** `public/ilustraciones/<slug>.svg`, `<slug>-x6.svg`, `<slug>-x12.svg`, `generica.svg` y `mordida.svg`. Los genera `pnpm assets:ilustraciones`.
- **PNG para los correos:** `antua-api/src/mail/templates/illustrations.generated.ts`, generados por el mismo script.
