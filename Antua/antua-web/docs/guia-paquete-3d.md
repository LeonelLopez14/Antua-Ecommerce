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
| `src/three/package/frontTexture.ts` | Frente del paquete, dibujado en un canvas: papel, etiqueta, logo (los mismos trazos que `src/brand/logoGeometry.ts`) y tipografías del sitio. |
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

## Ajustes frecuentes

- **Más largo o más corto:** `PACKAGE_SCROLL` en `packageConfig.ts`. Si cambia, actualizá también `DEVICES[].scroll` en `qa/package-captures.ts`.
- **Ritmo de cada etapa:** `PACKAGE_STAGES`. Mantené el orden (los tests lo controlan) y una pequeña superposición entre etapas.
- **Textos:** el contenido está en `PackageHero.tsx`. Cuándo aparece cada capa está en `textLayers()` (`packageTimeline.ts`). Nunca hay dos capas del todo visibles a la vez.
- **Galletas que salen:** `EMERGING_TYPES_DESKTOP` y `EMERGING_TYPES_MOBILE`, con slugs de `docs/catalogo-visual.md`. La del medio es `'protagonista'`. Toman la masa, el borde y el color de los toppings de `COOKIE_LOOKS`, con la forma de la galleta 3D.
- **Abanico:** `fanSlots(count, spread)`. En teléfonos se usa una apertura de 0,95 para que las de los costados entren en pantalla.
- **Colores del paquete:** `packageConfig.themes`. Son colores de material, derivados de la paleta de DESIGN.md: la luz los modifica, así que no son tokens de UI.
- **Logo y textos del frente:** salen de `src/brand/logoGeometry.ts`. Si cambia el logo, el paquete lo toma solo.
- **Póster y composición estática:** `PackageArt.tsx`. Si cambian las proporciones del paquete 3D, ajustá el póster para que el cambio al 3D no salte.

Después de ajustar, sacá las capturas y miralas:

```sh
pnpm qa:build && pnpm qa:preview          # en otra terminal, con la API corriendo
QA_BASE_URL=http://localhost:4173 node qa/package-captures.ts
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
