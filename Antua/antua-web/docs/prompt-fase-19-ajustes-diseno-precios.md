# FASE 19: Ajustes de diseño (paquete transparente, sticker, selector de galletas), ilustración rota y precios uruguayos

Leé este archivo completo antes de tocar nada. Todo el código va en TypeScript.

## Reglas generales (valen para toda la fase)

1. **Idempotencia.** Antes de cada parte, revisá si ya está hecha. Si lo está, decilo en el informe y seguí.
2. **No toques servicios ajenos.** No pares ni borres contenedores, volúmenes, puertos o bases que no sean de Antua (`Competika`, el MariaDB del 3306, etc.).
3. **Base de datos:** no cambies datos existentes ni apliques migraciones sin mi aprobación. Los cambios de precios en la base de desarrollo se entregan como un script o migración propuesta (`antua-api/src/database/proposed/`) con `up` y `down`, documentada en `docs/migraciones-pendientes.md` con el comando exacto para aplicarla y revertirla. Hacé un dump antes de cualquier prueba que modifique datos.
4. **Git:** rama `feat/fase-19-ajustes-diseno-precios`, creada desde `main` actualizado (si la Fase 18 aún no está en `main`, desde su rama, y avisalo). Tenés permiso para hacer commits y push a mi repositorio de Antua en GitHub en esa rama. No hagas merge, no toques `main`, no reescribas historial. Commits chicos, uno por bloque.
5. **Todo original.** Nada de arte ni marcas de terceros. Registrá recursos externos (por ejemplo la tipografía nueva) en `docs/creditos.md`.
6. **Respetá `DESIGN.md`** y las reglas de `/web-interface-guidelines`. Corré ese comando sobre lo nuevo.
7. **Tests:** cada cambio de comportamiento lleva test. Al final tienen que pasar API e2e, unitarios del front, lint, build, Playwright y axe.
8. **Mirá lo que construís.** Para todo lo visual, tomá capturas con Playwright, abrilas y corregí antes del informe.

## Parte 0: Preparación

- Leé `DESIGN.md`, `docs/estado-frontend.md`, `docs/guia-paquete-3d.md`, `docs/catalogo-visual.md` y `docs/decisiones.md`.
- Línea base: tests, peso del bundle de la Home y Lighthouse móvil de la Home.
- Anotá cómo se guardan hoy los precios (pesos enteros o centavos), dónde se formatean y dónde hay precios fijos en código, seeds, tests, correos y docs.

## Parte 1: Precios uruguayos realistas

Hoy los precios ya están en pesos uruguayos (UYU), pero los valores no son realistas (por ejemplo, "Clásica con chips, desde $ 2.400"). Hay que reajustarlos a los niveles del mercado uruguayo.

### 1.1 Investigación (ya hecha, usala como base y documentala)

Creá `docs/precios-uruguay.md` con esta tabla de referencia, la regla de precios y las limitaciones. Precios observados, en pesos uruguayos, diciembre de 2026:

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

Fuentes: `frookies.uy`, `bliss-cookies-punta-carretas.reorder.io`, `elgranero.com.uy`, `salertti.com`, `mercadonaturaluy.com`, `listado.mercadolibre.com.uy`, `emporio.com.uy`. Guardá las URL en el documento.

**Limitaciones que tenés que dejar escritas en el documento:** no se encontraron precios publicados de galletas caseras sin gluten, veganas o sin azúcar por unidad en Uruguay; para esas variantes el recargo es una **estimación** basada en la diferencia entre productos industriales con y sin esas características y en el recargo de las rellenas de Frookies (+30 %). Los precios de la competencia cambian y algunos no tienen fecha; revisarlos antes de un lanzamiento real.

### 1.2 Regla de precios de Antua

Posicionamiento: artesanal premium accesible, entre Frookies (más económico) y Bliss (más caro).

- **Precio base de una galleta suelta clásica: $150.**
- **Cajas:** caja de 6 = 6 × suelta × 0,93; caja de 12 = 12 × suelta × 0,88.
- **Recargos sobre el precio base:** sin gluten ×1,25; sin azúcar ×1,20; vegana ×1,15; rellena ×1,30; ingrediente premium (pistacho, etc.) ×1,50. Si un producto reúne varias características se multiplican, con un tope de ×1,60.
- **Redondeo:** al múltiplo de $10 más cercano. Los packs surtidos usan el promedio de las galletas que incluyen.
- **Referencia resultante:**

| Tipo | Suelta | Caja 6 | Caja 12 |
|---|---|---|---|
| Clásica | $150 | $840 | $1.600 |
| Sin gluten | $190 | $1.050 | $2.000 |
| Vegana | $170 | $970 | $1.840 |
| Sin azúcar | $180 | $1.010 | $1.920 |

- **Envío:** Montevideo $250; área metropolitana y resto del país: mantené la estructura de zonas que ya exista y ajustá los valores a este orden de magnitud (entre $250 y $450). Envío gratis desde $2.000. Retiro en local sin costo. Los umbrales y tarifas viven en un solo lugar de configuración.
- Los precios finales incluyen IVA (como es habitual al consumidor en Uruguay); decilo en Términos y en el checkout si ya hay un texto de impuestos.

### 1.3 Aplicación

- Leé el catálogo real (seeds y base de desarrollo en solo lectura). Armá una tabla en `docs/precios-uruguay.md` con **cada producto y variación, precio anterior y precio nuevo**, aplicando la regla.
- Actualizá: seeds (normal, demo y limpio), tests y fixtures de la API y del front (totales, envío, umbral de envío gratis, cupones o descuentos si existen), correos, JSON-LD y metadatos con precio, mocks de Mercado Pago simulado, textos de FAQ y Nosotros que mencionen precios, capturas esperadas en Playwright y datos del panel admin.
- Mantené una única función de formato de moneda para toda la app. Formato uruguayo: símbolo `$`, separador de miles con punto, sin decimales (por ejemplo `$ 1.600`). Revisá que ningún componente formatee por su cuenta.
- Las validaciones de precio mínimo y máximo del panel admin deben admitir estos nuevos valores.
- **Base de desarrollo:** entregá una migración o script propuesto que actualice los precios existentes a los nuevos (con su `down`), sin aplicarla. Indicá el comando exacto.
- Tests: ningún producto del catálogo queda fuera del rango razonable (por ejemplo entre $80 y $4.000); las cajas cuestan menos por unidad que las sueltas; los totales del carrito y del checkout coinciden con las reglas de envío.

## Parte 2: Ilustración de "Clásica con chips" y control de calidad de todas

En la tienda, la tarjeta de "Clásica con chips" muestra un círculo naranja liso sobre fondo verde, sin chips ni textura: es el fallback genérico, o una ilustración rota.

- Averiguá la causa (slug sin mapear, configuración vacía, bug de renderizado) y corregila. Contá en el informe qué era.
- Que el fallback **nunca** sea un círculo liso: el fallback genérico debe ser una galleta con chips y textura, claramente apetitosa.
- Agregá un test que falle si algún producto del catálogo resuelve a la ilustración genérica.
- Revisá **todas** las ilustraciones en `/dev/ilustraciones`. Mejorá las que se vean pobres: borde dorado más oscuro, miga y granulado, chips con forma y tamaño variados, brillo suave, sombra de apoyo. Cada tipo y variación debe distinguirse a simple vista. Tomá capturas de la cuadrícula completa en claro y oscuro, miralas y corregí.
- Verificá el contraste de la ilustración sobre el fondo de tarjeta en ambos temas (el verde `#A8B89A` con una galleta naranja plana se ve apagado; ajustá fondo o ilustración para que resalte, respetando `DESIGN.md`).

## Parte 3: Paquete de plástico transparente, logo tipo sticker y tipografía del eslogan

Ajustes sobre la animación de la Home de la Fase 18.

### 3.1 Paquete de plástico transparente

- El paquete pasa de opaco marrón a **plástico transparente** (tipo bolsa de polipropileno), a través del cual **se ven las galletas apiladas adentro**. Mantené los sellos superior e inferior fruncidos, ahora con un brillo plástico algo más opaco.
- Material translúcido con reflejos suaves, arrugas finas procedurales y un borde de luz (por ejemplo `MeshPhysicalMaterial` con `transmission`, `roughness` baja, `clearcoat` y un entorno de reflejo ligero). Las galletas visibles adentro usan la galleta 3D existente, en una cantidad moderada.
- **Rendimiento:** `transmission` es costoso. Úsalo solo en escritorio y con `dpr` limitado. En móvil o equipos lentos usá una versión barata (transparencia por opacidad con reflejo falso). Detectá la capacidad y documentá el criterio.
- El **rasgado** y la salida de las galletas siguen funcionando igual con el nuevo material. Si el efecto de descarte por ruido no se lleva bien con el material transparente, rediseñalo de la forma más simple y robusta y explicá el cambio.
- Que el paquete se lea bien en claro y oscuro: refuerzo de reflejos y bordes sobre fondo oscuro, y sombra de apoyo sobre fondo claro.

### 3.2 Logo como sticker, sin fondo negro

- Eliminá el rectángulo oscuro. El logo (galleta mordida + **Antua**) y el eslogan se imprimen **directamente sobre el plástico**, como un sticker recortado: sin caja de fondo.
- Para que se lea sobre un plástico transparente y sobre cualquier fondo, dale al conjunto un **contorno de sticker** (halo cremoso, de unos pocos píxeles, siguiendo la silueta de las letras y la galleta) y una sombra suave. El color del contorno y de las letras se adapta al tema para mantener contraste. Hacé el contorno configurable (grosor, color, activado o no) en la configuración del paquete.
- La textura sigue saliendo de `CanvasTexture` con el componente `Logo`, con fondo **transparente** (canal alfa). Revisá el orden de dibujo, el filtrado y el mipmapping para que quede nítida.

### 3.3 Tipografía de "Galletas caseras"

- El eslogan "Galletas caseras" usa hoy Lato en negrita y se ve genérico. Cambialo por una tipografía **manuscrita** que transmita lo casero: usá **Caveat** (licencia abierta, vía `@fontsource-variable/caveat` o equivalente autoalojado). Si a tamaño chico no se lee bien en la textura, probá **Playfair Display en cursiva** y quedate con la que mejor se lea.
- Definí un token `--font-accent` en `@theme` y úsalo solo para este eslogan y pequeños acentos de marca; documentalo en `DESIGN.md`.
- **Importante:** antes de dibujar la textura, esperá a que la fuente esté cargada (`document.fonts.load(...)` y `document.fonts.ready`) y volvé a dibujar si cambia; si no, el paquete mostraría una fuente de reemplazo.
- Actualizá también el eslogan donde aparezca fuera del paquete (header, footer, correos, Open Graph) para que sea coherente.

## Parte 4: Selector de galletas en la fase final

Cuando la animación llega al zoom sobre la galleta protagonista, el usuario puede **cambiar de galleta** para ver todos los diseños 3D.

- **Qué se muestra:** todas las galletas del catálogo que tengan un diseño 3D (`cookieConfig`). Si algún tipo o variación del catálogo no tiene configuración propia, creala para que **cada producto tenga un aspecto 3D distinto** y reconocible. Dejá la tabla de tipos, variaciones y configuración en `docs/guia-paquete-3d.md`.
- **Interfaz:** botones anterior y siguiente, y un selector de miniaturas o puntos con el nombre del tipo. Debajo o al costado, el nombre de la galleta, su descripción corta, el precio "desde" (ya con los precios de la Parte 1) y un botón "Ver esta galleta" que lleva a su ficha.
- **Interacciones:** clic o toque en los controles, flechas del teclado, y arrastre horizontal sobre la galleta en móvil con `touch-action: pan-y` para no pelear con el scroll vertical. No se capturan la rueda ni el scroll de la página.
- **Transición 3D:** la galleta actual sale girando y reduciéndose, y la nueva entra desde el lado contrario con un giro suave (GSAP). Duración corta (menos de 700 ms). Precargá materiales y geometrías de las vecinas para que el cambio no se trabe.
- **Accesibilidad:** controles con `aria-label`, grupo con rol adecuado (por ejemplo `radiogroup` para las miniaturas), el nombre de la galleta actual anunciado en una región `aria-live="polite"`, foco visible y orden de tabulación lógico. Con `prefers-reduced-motion`, el cambio es instantáneo, sin giro.
- **Fallbacks:** sin WebGL o en reduced-motion sin pin, mostrar la misma funcionalidad con las ilustraciones SVG como imagen principal y los mismos controles.
- **Rendimiento:** una sola galleta 3D activa a la vez en escena más la entrante durante la transición; liberá lo que no se use. Sin fugas de memoria al cambiar repetidamente (probalo con 50 cambios seguidos).
- Tests (Playwright): cambiar de galleta con botones y con teclado actualiza nombre, precio y enlace; el anuncio `aria-live` cambia; con WebGL desactivado aparece el fallback con los controles; ningún error de consola.

## Parte 5: Cierre

- Actualizá `DESIGN.md` (token `--font-accent`, sticker, paquete transparente, selector), `docs/guia-paquete-3d.md`, `docs/decisiones.md`, `docs/progreso.md`, `docs/migraciones-pendientes.md` y `docs/creditos.md`.
- Corré todo: API e2e, unitarios, lint, build, Playwright, axe y Lighthouse. Pegá los números antes y después.
- Capturas en `docs/capturas/fase-19/`: el paquete cerrado, el rasgado, las galletas saliendo, el selector con al menos tres galletas distintas, la tarjeta de "Clásica con chips" corregida y la cuadrícula de ilustraciones; escritorio y móvil, claro y oscuro. Miralas y corregí antes del informe.
- Hacé push de la rama. No abras el PR: lo abro yo.

## Formato del informe final

1. Qué se hizo por parte (0 a 5), y qué ya estaba hecho.
2. Tabla de precios: cada producto con precio anterior y nuevo.
3. Causa de la ilustración rota de "Clásica con chips" y cómo se corrigió.
4. Tests y métricas antes y después (bundle, Lighthouse móvil y escritorio).
5. Qué se ve en las capturas y lo que corregiste tras mirarlas.
6. Migración o script de precios propuesto, con los comandos exactos para aplicar y revertir.
7. Decisiones que tomaste y por qué, y las que me tocan a mí.
8. Riesgos o cosas que no pudiste verificar.
9. Lo que tengo que hacer yo, en orden.
