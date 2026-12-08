# Guía: el paquete 3D de la Home

La Home abre con un paquete de Antua que flota cerrado. Al bajar con el scroll se rasga, las galletas salen y se acomodan en abanico, y la cámara se acerca a la galleta protagonista. Ahí aparecen los enlaces y, más abajo, el resto de la Home.

Esta guía explica cómo está armado y cómo ajustarlo sin romper el rendimiento ni la accesibilidad.

## Archivos

| Archivo | Qué hace |
| --- | --- |
| `src/components/home/PackageHero.tsx` | Sección de la Home. Elige entre la versión animada y la estática. Arma el pin y el scrub de GSAP y maneja las capas de texto HTML, el enlace "Saltar la animación", el póster y el botón de pausa. |
| `src/components/home/PackageArt.tsx` | Paquete en SVG. `closed`: el póster mientras carga el 3D. `open`: la composición estática, con galletas que son ilustraciones del catálogo. |
| `src/three/package/packageTimeline.ts` | Toda la coreografía. Es una función pura del progreso (0 a 1) que devuelve el estado de la escena y de los textos. |
| `src/three/package/packageConfig.ts` | Números para ajustar a mano: medidas, rasgado, colores por tema, largo del recorrido y qué galletas salen. |
| `src/three/package/createPackageGeometry.ts` | Geometría procedural del paquete: el cuerpo y la franja superior comparten un borde dentado. |
| `src/three/package/frontTexture.ts` | El sticker del frente (logo, "Antua" y "Galletas caseras", con halo y sombra, sobre fondo transparente), el mapa del plástico (sellos lechosos, arrugas) y la sombra de apoyo. Todo en canvas. |
| `src/three/package/cookieChoreography.ts` | **Coreografía pura de las galletas** (Fase 20): `getCookiePose` (adentro, subida y vuelo) y `getCarouselLayout` (el carrusel del final). La escena solo aplica lo que devuelven. |
| `src/three/package/packageTear.ts` | Rasgado de la franja, apertura de la boca y flotación en reposo, como funciones puras. |
| `src/three/package/collision.ts` | Cajas orientadas y su separación (teorema del eje separador), para los tests geométricos. |
| `src/three/cookie/cookieTypes.ts` | La galleta 3D de cada tipo del catálogo, derivada de su ilustración. |
| `src/components/home/CookieSelector.tsx` y `src/hooks/useCookieCatalog.ts` | El selector del final (controles, miniaturas, ficha corta) y la lista de galletas que viene de la API. |
| `qa/fase19-captures.ts` | Las capturas de `docs/capturas/fase-19/`. |
| `src/three/package/PackageModel.tsx` | El paquete en escena: flotación, rasgado, despegue, inclinación y desvanecido. |
| `src/three/package/PackageScene.tsx` | El canvas de R3F: luces, cámara, paquete y galletas. Se carga en un chunk aparte. |
| `qa/package-captures.ts` | Las 24 capturas de `docs/capturas/fase-18/`. |

## La secuencia

El progreso va de 0 a 1 a lo largo del recorrido fijo: 320 % del alto de la pantalla en escritorio y 240 % en teléfonos (`PACKAGE_SCROLL`). Las etapas se superponen un poco para que no haya cortes (`PACKAGE_STAGES`):

| Etapa | Progreso | Qué pasa |
| --- | --- | --- |
| `rest` | 0–0,10 | Paquete cerrado con el logo, flotando. Bienvenida (el h1) con "Ver galletas" y "Ver packs", y "Bajá para abrir el paquete". |
| `tear` | 0,08–0,30 | La línea de rasgado avanza de izquierda a derecha. La franja se separa y se curva hacia afuera. |
| `peel` | 0,22–0,42 | La franja gira sobre su bisagra derecha y se va. El paquete se inclina hacia la cámara y se ve la boca oscura. Frase "Mirá lo que hay adentro.". |
| `emerge` | 0,36–0,66 | Las galletas salen por la abertura, una tras otra, y se acomodan en abanico. |
| `dropPackage` | 0,50–0,72 | El paquete baja y se desvanece. |
| `zoom` | 0,64–0,92 | La cámara se acerca a la protagonista (la galleta 3D de siempre, `cookieConfig`). |
| `finale` | 0,86–1 | "Una para cada antojo." con los enlaces a la tienda y a los packs. |

`packageFrame(progress)` es determinista y cada valor avanza en un solo sentido. Por eso la animación es reversible: al subir, el mismo progreso da el mismo cuadro. Los tests en `packageTimeline.test.ts` lo verifican.

## Cómo se rasga (y por qué no con un shader)

El paquete está hecho de **dos mallas que comparten el mismo borde dentado**:

- **El cuerpo** queda quieto.
- **La franja de arriba** se deforma en la CPU, y solo cuando cambia el progreso (no en cada cuadro).

Cada columna de la franja se suelta cuando el rasgón pasa por ella y se curva hacia afuera. Después, la franja entera gira sobre la bisagra derecha y se aleja.

Un shader que "abre" la malla con una máscara de ruido daría un borde más orgánico, pero tiene costos:

- hay que reescribir la iluminación de `MeshStandardMaterial`;
- con transparencia y profundidad se ven artefactos;
- cuesta más probarlo.

Con dos mallas, el borde es exactamente el mismo en las dos piezas (sin huecos ni costuras) y funciona en cualquier GPU con WebGL 1.

## Plástico transparente y sticker (Fase 19)

**El paquete es una bolsa de plástico transparente.**
- Se ven las galletas apiladas adentro, y son las mismas que después salen. Su lugar en la bolsa lo da `insideSlot` (cookieChoreography.ts).
- El rasgado no cambió: deforma la franja en la CPU, no descarta fragmentos, y funciona igual con el material transparente.

**Material (`PackageModel.tsx`).** Hay dos calidades, `PlasticQuality`:

| Calidad | Cuándo | Cómo |
|---|---|---|
| `transmission` | Escritorio sin señales de equipo modesto | `MeshPhysicalMaterial` con `transmission` (refracta lo de atrás), `clearcoat` y rugosidad baja. La pasada extra de transmisión va a media resolución (`transmissionResolutionScale = 0.5`) y `dpr` hasta 1,5. |
| `basic` | Teléfonos, `isLowEndDevice` (pocos núcleos o poca memoria, ahorro de datos) o **cuadros que no alcanzan** | El mismo material sin transmisión, transparente por opacidad, con el mismo reflejo ("reflejo falso", sin pasada extra). `dpr` 1. |

**Criterio de capacidad, en dos pasos:**
1. Al cargar, por el tipo de equipo: teléfono o `isLowEndDevice`.
2. Mientras corre, `PerformanceMonitor` de drei mide los primeros cuadros. Si el promedio baja de unos 30 por segundo, la escena pasa sola a `basic` y `dpr` 1, y no vuelve a subir.

   Es necesario porque `isLowEndDevice` no mira la GPU. Con WebGL por software (Playwright), la transmisión daba 0,5 cuadros por segundo y la versión liviana, 2.

**Detalles del plástico:**
- **Reflejo:** una habitación procedural de three (`RoomEnvironment`, generada una vez con `PMREMGenerator`). Solo se aplica al plástico, así que las galletas mantienen su iluminación. No se descarga ningún HDR (la CSP no cambia).
- **Mapa del plástico:** un canvas con dos canales:
  - rojo: transmisión, menor en los sellos;
  - verde: rugosidad y opacidad, mayor en los sellos y en vetas finas (las arrugas).
- **Fondo de escena:** el mismo de la página (`bg` o `dark-bg`). Con transmisión, lo que se ve a través de un canvas transparente sería negro y agrisaría la bolsa. Por la misma razón, el plástico con transmisión no lleva tone mapping (si lo llevara, el fondo se aplicaría dos veces).
- **Claro y oscuro** (`packageConfig.themes`):
  - claro: poco reflejo, un brillo propio mínimo y sombra de apoyo;
  - oscuro: más reflejo (`envIntensity`), luz de contorno desde atrás y menos opacidad en la versión `basic` (si no, la bolsa vela).

**Sticker** (`createStickerTexture`):
- Galleta del logo, "Antua" (Playfair Display 700) y "Galletas caseras" (Caveat 700, `--font-accent`), sobre fondo transparente.
- **Contorno:** `packageConfig.sticker`, con `enabled`, `halo` (grosor en píxeles de una textura de 1024) y `shadowBlur`. Los colores de letras, halo y sombra vienen del tema.
- **Cómo se dibuja:** primero el halo con sombra (la silueta engordada), después el logo y las letras. Va en una segunda pasada del frente del cuerpo, encima del plástico (`polygonOffset`, `renderOrder` 2).
- **Nitidez:** 1024 px, mipmaps trilineales y alfa premultiplicado (sin bordes oscuros al achicarse).
- **Fuentes:** Caveat no está en el CSS (se carga diferida, `lib/accentFont.ts`). El sticker primero espera esa carga y después `document.fonts.load` (Playfair y Caveat) y `document.fonts.ready`, y recién ahí vuelve a dibujar. Si no, el paquete mostraría una fuente de reemplazo.

## Selector de galletas (Fase 19)

Al llegar al final se puede cambiar la galleta del centro para ver todos los diseños 3D.

- **Datos:** `useCookieCatalog` trae los productos activos de la API que tienen ficha (`COOKIE_LOOKS`), con nombre, una oración de descripción y precio "desde". Arranca en "Clásica con chips", la protagonista. Si la API falla, no hay selector y el final muestra el texto de siempre.
- **Estado:** `PackageHero` guarda la galleta elegida. La comparten la capa HTML (`CookieSelector`) y la escena (`carousel` = la lista del catálogo y el índice elegido).
- **Interacción:**
  - **Botones:** anterior y siguiente, que dan la vuelta.
  - **Miniaturas:** un `radiogroup` con roving tabindex (flechas, Inicio y Fin).
  - **Arrastre:** horizontal sobre la galleta, en una capa con `touch-action: pan-y` que solo existe con el final a la vista. No se capturan la rueda ni el scroll.
  - **Foco:** cualquier foco dentro de la capa final lleva el scroll al final (`revealFinale`).
- **Accesibilidad:** `aria-label` en los controles; el grupo se llama "Elegí una galleta". Una región `aria-live="polite"` anuncia "nombre, desde $ precio. Galleta n de N".
- **Transición:** el carrusel continuo de la Fase 20, en `## Coreografía de las galletas`.
- **Memoria:**
  - Están montadas la actual, la que sale (solo durante la transición) y las dos vecinas, precargadas e invisibles.
  - Las demás se desmontan y `ProceduralCookie` libera geometría y materiales.
  - Un e2e hace 50 cambios seguidos y compara las geometrías vivas (`window.__antuaScene`, que solo existe con `antua.force3d`).
- **Fallback:** sin WebGL o con movimiento reducido, `StaticHero` muestra el mismo selector con la ilustración SVG grande como imagen principal. El cambio es instantáneo.

### La galleta 3D de cada tipo

`cookie3DFor(slug)` (`src/three/cookie/cookieTypes.ts`) parte de la galleta 3D de siempre y toma de la ficha de la ilustración:
- la masa y el borde;
- el color del topping;
- la cantidad y el tamaño de las piezas, según el tipo de topping (chips chicos y muchos, trozos y frutos secos grandes y pocos, semillas diminutas…);
- el relieve, según la textura;
- la semilla.

Un test verifica que no haya dos tipos iguales. Si cambia una ilustración, cambia su 3D.

| Tipo (slug) | Categorías | Topping / textura | Masa / borde | Color de topping | Piezas × tamaño | Relieve | Semilla |
|---|---|---|---|---|---|---|---|
| `seed-almendras-coco` | veganas, sin-azucar | nuts / crumbly | #E8C48F / #C49455 | #F3E2C2 | 11 × 0.11 | 0.032 | 11 |
| `seed-avellanas-blanco` | clasicas | chunks / smooth | #D9A066 / #A8642E | #F5EBD8 | 12 × 0.12 | 0.022 | 12 |
| `seed-avena-pasas` | sin-gluten | oats / crumbly | #D3A46B / #A87A45 | #F1DFBE | 24 × 0.07 | 0.032 | 13 |
| `seed-caja-regalo` | packs | chips / smooth | #D9A066 / #A8642E | #3A2216 | 19 × 0.075 | 0.022 | 14 |
| `seed-clasica-chips` | clasicas | chips / smooth | #D9A066 / #A8642E | #3A2216 | 26 × 0.075 | 0.022 | 7 |
| `seed-doble-cacao` | veganas | chunks / cracked | #6B4430 / #4E3022 | #2B1A12 | 12 × 0.12 | 0.045 | 15 |
| `seed-jengibre` | sin-gluten | sprinkles / cracked | #C27E43 / #9A5C2A | #7A3E1C | 28 × 0.045 | 0.045 | 16 |
| `seed-limon-amapola` | clasicas | seeds / smooth | #F0D58F / #CDA85D | #2E2D2C | 72 × 0.028 | 0.022 | 17 |
| `seed-mani` | clasicas | plain / cracked | #D7A05F / #A9733A | #A9733A | 0 × 0.03 | 0.045 | 18 |
| `seed-temporada` | clasicas | sprinkles / smooth | #D98B45 / #B56D2E | #FFF2BD | 32 × 0.045 | 0.022 | 19 |
| `seed-triple-chocolate` | clasicas | chunks / cracked | #5E3A28 / #43281C | #2B1A12 | 14 × 0.12 | 0.045 | 20 |
| `seed-vainilla-sin-azucar` | sin-azucar | plain / smooth | #EDCB91 / #CFA96B | #CFA96B | 0 × 0.03 | 0.022 | 21 |
| `demo-clasica-chips` | clasicas | chips / smooth | #D9A066 / #A8642E | #3A2216 | 22 × 0.075 | 0.022 | 31 |
| `demo-doble-cacao` | clasicas | chunks / cracked | #6B4430 / #4E3022 | #C89A6A | 12 × 0.12 | 0.045 | 32 |
| `demo-almendra-naranja` | sin-gluten | nuts / crumbly | #E3B77A / #C4955A | #F2D3A2 | 12 × 0.11 | 0.032 | 33 |
| `demo-coco-limon` | sin-gluten | flakes / crumbly | #EFD9A8 / #D3B77F | #FFFBE9 | 36 × 0.055 | 0.032 | 34 |
| `demo-avena-banana` | veganas | oats / crumbly | #C9995C / #A8783F | #F5E3C0 | 24 × 0.07 | 0.032 | 35 |
| `demo-mani-cacao` | veganas | nuts / cracked | #A9714A / #835535 | #E7C08E | 12 × 0.11 | 0.045 | 36 |
| `demo-vainilla-eritritol` | sin-azucar | sprinkles / smooth | #EDCB91 / #CFA96B | #B97F45 | 24 × 0.045 | 0.022 | 37 |
| `demo-datiles-nuez` | sin-azucar, veganas | chunks / crumbly | #9C6B45 / #7A5233 | #5C3A24 | 12 × 0.12 | 0.032 | 38 |
| `demo-calabaza-especias` | de-temporada | sprinkles / cracked | #D98B45 / #B56D2E | #FFF2BD | 32 × 0.045 | 0.045 | 39 |
| `demo-frutilla-blanco` | de-temporada | berries / smooth | #E8C48F / #C9A06A | #C2414B | 13 × 0.09 | 0.022 | 40 |
| `demo-caja-surtida` | packs, clasicas | chips / smooth | #D9A066 / #A8642E | #3A2216 | 19 × 0.075 | 0.022 | 41 |
| `demo-caja-sin-gluten` | packs, sin-gluten | nuts / crumbly | #E3B77A / #C4955A | #F2D3A2 | 10 × 0.11 | 0.032 | 42 |

La protagonista del paquete sigue siendo `cookieConfig` (la galleta 3D original). En teléfonos se usa la versión liviana (`cookie3DFor(slug, true)`), con menos triángulos.

## Coreografía de las galletas (Fase 20)

Desde la Fase 20, todo lo que hacen las galletas sale de **funciones puras del progreso**, en `cookieChoreography.ts`:
- La escena (`PackageScene`) solo aplica posición, rotación y escala.
- Como son funciones puras, un test muestrea **toda** la animación y comprueba numéricamente que nada atraviesa nada (`cookieChoreography.test.ts`).
- Antes, la lógica estaba mezclada con el render, y así aparecieron los atravesamientos.

### Las funciones

| Función | Qué devuelve |
|---|---|
| `getCookiePose(k, progreso, ctx)` | La pose (posición, rotación, escala, opacidad y fase) de la galleta en la posición `k` del carrusel, en la escena. |
| `getCookieBagPose(k, progreso, ctx)` | Lo mismo, en coordenadas de la bolsa, mientras está adentro o subiendo. Es la que usan los tests de las paredes. |
| `getCarouselLayout(i, current, N)` | El lugar de la galleta `i` del catálogo cuando el selector está en `current` (un número real). |
| `relativeIndex(i, current, N)` | La posición relativa `k`, con vuelta circular, entre `-N/2` y `N/2`. |
| `packageShape(config)` | La forma real del paquete: espesor interior, línea de rasgado y apertura de la boca. La comparten la malla y los tests. |

### La salida

1. **Adentro:** las galletas van paradas y de frente (el espesor hacia la cámara), en **tres capas de profundidad** que caben en el espesor real de la almohada (`insideSlot`):
   - adelante, la del centro (`k = 0`);
   - al medio, `k = ±1`;
   - atrás, `k = ±2`.

   Antes iban inclinadas 0,85 rad y casi duplicaban el espesor interior: por eso cruzaban el plástico.
2. **La boca se abre:** `packageFrame().open` va de 0 a 1 mientras se rasga. `deformBody` separa cada pared hacia afuera cerca del borde (`MOUTH.flare` y `MOUTH.from`), sin abrir los costados. No hay ninguna tapa cruzando la boca.
3. **Suben casi verticales** dentro de la bolsa, cada una en su capa, hasta quedar enteras por encima del borde dentado (`exitHeight`). Recién ahí se separan.
4. **Vuelan** a su lugar del carrusel: giran de "paradas" a la inclinación final (`COOKIE_TILT`) y cambian de escala.
5. **Escalonamiento** (`EMERGE_LAYERS`): primero salen las de atrás, después las del medio y al final la del centro. Así ninguna se cruza con una que todavía no salió. El paquete baja recién después.

### El carrusel del final

- **Valor que lo mueve:** `current`, un número real que GSAP anima (550 ms) cuando cambia la elegida.
- **Lugar de cada galleta:** sale de su `k` relativo con `getCarouselLayout`. La del centro va adelante y más grande; las vecinas, atrás y a los costados; se ven cinco (`k` de -2 a 2).
- **Separación sin cruces:** se calcula con el **radio real** (`COOKIE_BOUNDS`) por la escala. La pendiente que se integra garantiza, para cualquier `k` real, al menos `R·(escala(k) + escala(k+1)) + gap` entre vecinas. Así nunca se cruzan, ni en reposo ni a mitad de un cambio.
- **Vuelta circular:** las de los extremos se achican hasta cero antes del salto, así ninguna cruza el centro. Con pocas galletas (3 o 4), el borde se acerca.
- **Identidad de cada galleta:** su **índice del catálogo** (montadas: la elegida y 3 a cada lado). Cada una con su configuración y sus materiales. Por eso las laterales son siempre las vecinas reales y se corren al navegar.
- **Atributos para los tests:** `data-visible` (índices visibles, de izquierda a derecha) y `data-sealed`, en el contenedor de la escena.

### Cómo ajustar sin romper los tests

- **Volumen de la galleta** (`COOKIE_BOUNDS`): sale de la geometría real de los 25 tipos (`cookieBounds.test.ts`). Si cambian los chips o el domo, el test avisa y hay que actualizarlo.
- **Abanico y carrusel** (`CAROUSEL`):
  - escala del centro y de las vecinas (también para teléfonos);
  - `gap`, `drop` y `depth`.

  Cualquier valor es seguro mientras la escala no crezca hacia afuera: la separación se recalcula sola.
- **Boca** (`MOUTH`): más `flare` da más lugar para salir. Si se reduce, el test de las paredes puede fallar.
- **Pila de adentro** (`insideSlot`, `INSIDE_SCALE`): las capas tienen que separarse más que el espesor de una galleta (unos 0,17 a escala 0,32) y caber en el espesor de la almohada. El test lo mide en cada punto del borde de cada galleta.
- **Escalonamiento** (`EMERGE_LAYERS`): si dos capas se solapan demasiado en el tiempo, el test de las parejas lo detecta.
- **Después de ajustar:** corré `pnpm vitest run src/three/package`. El test imprime la holgura mínima de las paredes, de las parejas y del paquete, y en el carrusel la separación mínima y el peor caso.

## Ajustes frecuentes

- **Más largo o más corto:** `PACKAGE_SCROLL` en `packageConfig.ts`. Si cambia, actualizá también `DEVICES[].scroll` en `qa/package-captures.ts`.
- **Ritmo de cada etapa:** `PACKAGE_STAGES`. Mantené el orden (los tests lo controlan) y una pequeña superposición entre etapas.
- **Textos:** el contenido está en `PackageHero.tsx`. Cuándo aparece cada capa está en `textLayers()` (`packageTimeline.ts`). Nunca hay dos capas del todo visibles a la vez.
- **Galletas que salen:** son la elegida en el selector (al principio, "Clásica con chips") y sus vecinas reales del catálogo. Mientras el catálogo no llegó, se usa `FALLBACK_COOKIES`. Para el abanico, la boca, el escalonamiento y el carrusel, ver `## Coreografía de las galletas`.
- **Colores del paquete:** `packageConfig.themes`. Son colores de material, derivados de la paleta de DESIGN.md: la luz los modifica, así que no son tokens de UI.
- **Logo y textos del frente:** salen de `src/brand/logoGeometry.ts`. Si cambia el logo, el paquete lo toma solo.
- **Póster y composición estática:** `PackageArt.tsx`. Si cambian las proporciones del paquete 3D, ajustá el póster para que el cambio al 3D no salte.

- **Plástico y sticker:** `packageConfig.themes` (colores, reflejo, opacidad de la versión liviana, sombra) y `packageConfig.sticker` (contorno). La pila de adentro está en `insideSlot` e `INSIDE_SCALE`.
- **Selector:** la duración del cambio (`SWAP`) está en `PackageScene.tsx`.

Después de ajustar, sacá las capturas y miralas:

```sh
pnpm qa:build && pnpm qa:preview          # en otra terminal, con la API corriendo
QA_BASE_URL=http://localhost:4173 node qa/package-captures.ts
QA_BASE_URL=http://localhost:4173 QA_DEV_URL=http://localhost:5173 node qa/fase19-captures.ts   # paquete, selector, tarjeta e ilustraciones
```

## Carga y rendimiento

- **Three.js no está en el JS inicial.** `PackageScene` se importa con `lazy()` y solo se monta:
  - cuando la página terminó de cargar y el navegador quedó libre (`useAfterLoadIdle`);
  - y la sección está a la vista.

  El chunk inicial (`index`) no incluye Three, y el de la Home tampoco.
- **Mientras carga**, el póster SVG ocupa el mismo lugar con el mismo tamaño (sin saltos de diseño) y se ve "Cargando el paquete…" (`role="status"`). El póster se desvanece cuando la escena dibujó su primer cuadro.
- **Pausa automática:** `frameloop` pasa a `'never'` cuando la sección sale de la pantalla o la pestaña queda oculta.
- **Resolución:** en teléfonos y equipos modestos (`isLowEndDevice`), `dpr` es 1; si no, entre 1 y 1,5. En teléfonos salen 3 galletas en vez de 5, con menos triángulos (`packageConfigMobile` y `cookieForType`).
- **Sin instancias:** son 5 galletas como máximo, cada una con su forma, y el instancing no valdría la complejidad. Si un día salen muchas iguales, conviene un `InstancedMesh`.
- **Liberación de recursos:** geometrías, materiales y la textura del frente se liberan al desmontar.

## Fallbacks

| Situación | Qué se ve |
| --- | --- |
| `prefers-reduced-motion: reduce` | Composición estática: el paquete abierto en SVG, el texto y los enlaces. Sin pin y sin cargar el chunk 3D. |
| Sin WebGL, o WebGL por software (`useWebGLSupport`) | La misma composición estática. |
| El 3D falla al cargar o al dibujar | `WebGLErrorBoundary` avisa (`onError`) y la sección pasa a la composición estática. |

## Accesibilidad

- **Un único h1** ("Hechas para darte un gustito."), en HTML como el resto de los textos, que se pueden seleccionar y leer con lector de pantalla. El canvas y los SVG son decorativos (`aria-hidden`).
- **"Saltar la animación"** es el primer enlace de la sección: aparece al enfocarlo y lleva al contenido que sigue (`#despues-del-paquete`).
- **El botón de pausa** detiene la flotación en reposo (WCAG 2.2.2). El resto del movimiento lo maneja el scroll del visitante.
- **Los enlaces a la tienda están desde el principio**, en la bienvenida: nadie tiene que recorrer la animación para comprar. Cuando esa capa se va, sus enlaces salen también del orden de tabulación (el h1 se queda).
- **Si el foco llega a los enlaces finales antes de que se vean**, el scroll se lleva al final del recorrido (`revealFinale`). Nada queda enfocado sin verse.
- **La frase intermedia** se oculta también para tecnologías de asistencia cuando no se ve. La capa final no se oculta, para que Tab pueda llegar a sus enlaces.
- **Tests:**
  - `e2e/home-paquete.spec.ts`: recorrido sin errores de consola, h1 único, reversibilidad, enlace a la tienda, saltar la animación, foco en los enlaces finales, y axe al principio, a mitad y al final en claro y oscuro.
  - `e2e/keyboard.spec.ts`: movimiento reducido y sin WebGL.

## Pruebas con el 3D forzado

Playwright corre sin GPU (WebGL por software), y en ese caso la Home muestra la composición estática a propósito. Para probar o capturar la versión animada, los tests guardan `localStorage['antua.force3d'] = '1'`. Es solo para tests y capturas: los visitantes nunca lo tienen. Aun forzado, si no hay contexto WebGL se usa la composición estática.
