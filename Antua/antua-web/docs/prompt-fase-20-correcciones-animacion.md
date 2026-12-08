# FASE 20: Correcciones de la animación (paquete, galletas y selector)

Leé este archivo completo antes de tocar nada. Todo el código va en TypeScript.

Esta fase **no agrega funciones nuevas**: corrige cuatro defectos de la Home 3D y deja tests que impidan que vuelvan. Los defectos los vio el usuario en capturas.

## Reglas generales

1. **Idempotencia.** Si un punto ya está corregido, decilo en el informe y seguí.
2. **No toques servicios ajenos** (`Competika`, el MariaDB del 3306, etc.). Esta fase no toca la base de datos ni la API.
3. **Git:** rama `fix/fase-20-animacion-paquete`, creada desde `main` actualizado (si la Fase 19 aún no está en `main`, desde `feat/fase-19-ajustes-diseno-precios`, y avisalo). Tenés permiso para hacer commits y push a mi repositorio de Antua en esa rama. No hagas merge, no toques `main`, no reescribas historial. Un commit por defecto corregido.
4. **Respetá `DESIGN.md`**, las reglas de `/web-interface-guidelines`, `prefers-reduced-motion`, el fallback sin WebGL y la versión móvil.
5. **Mirá lo que construís.** Para cada defecto: primero reproducilo con una captura o una medición, después corregilo, después verificá con captura y con test. No des nada por corregido sin esa evidencia.
6. Al final tienen que pasar unitarios, lint, build, Playwright y axe, sin empeorar el bundle ni el Lighthouse móvil de la Home.

## Cómo trabajar los defectos 2 y 3 (importante)

No alcanza con mirar capturas para detectar atravesamientos. Hacé que la coreografía sea **una función pura del progreso**, por ejemplo `getCookiePose(index, progress)` que devuelve posición, rotación y escala, y `getCarouselLayout(index, currentFloat)` para el selector. El render solo aplica lo que esas funciones devuelven. Así se puede **muestrear toda la animación en un test** y comprobar numéricamente que no hay atravesamientos. Si hoy la lógica está mezclada con el render o con la línea de tiempo de GSAP, extraéla.

## Defecto 1: el paquete aparece "a medio cortar" sin haber hecho scroll

Con el scroll en 0 el paquete debe verse **íntegro y sellado**. Hoy se ve una línea de rasgado dentada cerca de la parte superior y la franja superior parece separada del cuerpo.

- Reproducí con Playwright: cargá la Home sin tocar el scroll y capturá. También con recarga en medio del recorrido, con el botón atrás del navegador (restauración de scroll) y después de que termine de cargar la fuente (el refresco de `ScrollTrigger` puede disparar un recálculo).
- Causas probables, a verificar una por una: el umbral del descarte por ruido en el shader es mayor que cero con progreso 0; el uniforme del progreso no se inicializa en 0 antes del primer frame; la franja superior arranca con un desplazamiento o rotación distintos de cero; el estado inicial de la línea de tiempo no se aplica hasta el primer `onUpdate`; el recálculo de `ScrollTrigger` deja el progreso en un valor intermedio.
- Corrección: con progreso 0 no se descarta ningún fragmento y la franja está exactamente en su posición sellada. Aplicá el estado de progreso 0 de forma sincrónica al montar, antes del primer render.
- Tests: unitario de la función del rasgado (con progreso 0 no hay fragmentos descartados, y el desplazamiento y la rotación de la franja son cero). Test visual de Playwright: la captura con `scrollY = 0` en claro y oscuro coincide con una captura de referencia versionada (con tolerancia pequeña) y no contiene la línea dentada de rasgado.
- Revisá además las dos bandas blancas planas de los sellos: se ven como cartón opaco. Hacelas un film plástico algo lechoso, sin llegar a opaco, coherente con el paquete transparente.

## Defecto 2: al salir, las galletas atraviesan el paquete

Cuando empiezan a salir, las galletas cruzan la pared de plástico en lugar de salir por la abertura. Además se ve un disco translúcido plano cruzando la boca del paquete, como una tapa.

- Reproducí con captura en 5 puntos del tramo de salida y con una medición numérica del atravesamiento (ver más abajo).
- Reglas físicas de la coreografía:
  - Mientras una galleta esté **por debajo del borde de la abertura** (el borde del rasgado), su recorrido debe quedar **dentro del volumen interior del paquete**: sube casi en vertical, y su orientación y desplazamiento en profundidad no pueden hacer que ningún punto de la galleta sobrepase las paredes delantera y trasera. Calculá el espesor interior real del paquete a esa altura.
  - Solo cuando la galleta superó el borde de la abertura puede separarse hacia adelante, girar y abrirse en abanico.
  - Al rasgarse, la boca del paquete se abre: las paredes se separan y se abren hacia afuera. Eso da lugar real para que salgan las galletas. Hacelo con un desplazamiento de vértices o una malla que se abra, en función del progreso.
  - Quitá el disco translúcido que cruza la boca. La abertura queda abierta y deja ver el interior.
  - Escalonamiento: las galletas salen una tras otra, con una separación suficiente para que no se atraviesen entre sí.
- Test geométrico (unitario): muestreá el progreso de 0 a 1 en pasos de 0,01 y para cada galleta calculá el volumen que ocupa (usá una caja orientada o un disco con espesor, no solo una esfera). Verificá que: (a) con la galleta por debajo del borde de la abertura, no sobrepasa las paredes del paquete; (b) ninguna pareja de galletas se atraviesa. Si el test falla, la fase no está terminada.

## Defecto 3: en el selector, las galletas grandes se atraviesan entre sí

Cuando las galletas son grandes y se cambia de galleta, la que entra cruza a la central o a las vecinas.

- Reemplazá el esquema actual por un **carrusel continuo** controlado por un valor flotante `current` (índice actual, animado con GSAP al cambiar). Cada galleta `i` se coloca con `getCarouselLayout(i, current)`, que usa la posición relativa `k` entre `-N/2` y `N/2` (con vuelta circular) y devuelve posición, rotación, escala y opacidad.
- La disposición debe ser **monótona**: las galletas ocupan huecos adyacentes y se mueven juntas hacia el hueco vecino, sin cruzarse nunca. La central va al frente y más grande; las vecinas se escalonan hacia atrás en profundidad (`z`) y a los lados, más chicas; las lejanas se reducen o se desvanecen y se ocultan. Mostrá 5 a la vez (`k` de -2 a 2).
- La separación se calcula con el **radio real** de cada galleta multiplicado por su escala y la perspectiva, no con valores fijos, para que siga funcionando con galletas grandes y con distintos tamaños de pantalla.
- La galleta que sale por un extremo y la que entra por el otro no deben cruzar el centro: entran y salen por los bordes, con su escala y opacidad llevadas a cero fuera de cuadro.
- Test geométrico (unitario): muestreá `current` de 0 a N en pasos de 0,02 y comprobá que ninguna pareja de galletas visibles se atraviesa (con volúmenes orientados, usando escala, posición y rotación reales). Probalo con el tamaño máximo de galleta.

## Defecto 4: solo cambia la galleta del medio

Al navegar por el selector, cambia únicamente la galleta central; las laterales siguen siendo las del abanico inicial.

- Con el carrusel del defecto 3, las laterales son siempre las vecinas reales (la anterior y la siguiente del catálogo, con vuelta circular) y se desplazan al navegar. Ninguna galleta queda fija.
- Revisá si el defecto viene de que las instancias laterales se crean una vez con su configuración inicial y no se vinculan al estado, o de un material compartido que se muta. Cada instancia debe tener su propia configuración y material (o un material reutilizado de forma segura por tipo, sin mutarlo). Contá la causa en el informe.
- Con 3, 5 o N galletas en el catálogo el comportamiento debe ser correcto (si N es menor que 5, mostrá las que haya sin duplicados raros).
- Mantené todo lo ya hecho: controles, teclado, arrastre en móvil con `touch-action: pan-y`, región `aria-live`, anuncio del nombre, precio "desde" y enlace a la ficha, reduced-motion y fallback sin WebGL.
- Test Playwright: navegar de la primera a la última galleta y volver cambia el contenido de **todas** las posiciones visibles (comprobalo con el estado expuesto de forma segura para tests, por ejemplo un atributo `data-` en el contenedor con la lista de índices visibles); sin errores de consola; sin fugas de memoria tras 50 cambios seguidos.

## Cierre

- Actualizá `docs/guia-paquete-3d.md` explicando las funciones puras de coreografía y cómo ajustar el abanico, la apertura de la boca, el escalonamiento y el carrusel sin romper los tests geométricos. Actualizá `docs/decisiones.md` y `docs/progreso.md`.
- Capturas en `docs/capturas/fase-20/`: paquete en reposo (scroll 0), cinco puntos del tramo de salida, y el selector con transición a medio camino (varios valores de `current`), en escritorio y móvil, claro y oscuro. Miralas y corregí antes del informe.
- Corré todo: unitarios, lint, build, Playwright, axe y Lighthouse. Pegá los números antes y después.
- Hacé push de la rama. No abras el PR: lo abro yo.

## Formato del informe final

1. Por cada defecto (1 a 4): causa real encontrada, corrección y evidencia (captura y test).
2. Resultados de los tests geométricos: cuántas muestras, el valor mínimo de separación y el peor caso.
3. Tests y métricas antes y después (bundle y Lighthouse móvil y escritorio).
4. Qué se ve en las capturas y lo que corregiste tras mirarlas.
5. Decisiones que tomaste y por qué, y las que me tocan a mí.
6. Riesgos o cosas que no pudiste verificar.
7. Lo que tengo que hacer yo, en orden.
