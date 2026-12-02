# FASE 18: Marca "Antua", ilustraciones de galletas y Home con paquete 3D en scroll

Leé este archivo completo antes de tocar nada. Todo el código nuevo va en TypeScript.

## Reglas generales (valen para toda la fase)

1. **Idempotencia.** Antes de cada parte, revisá si ya está hecha. Si lo está, decilo en el informe y seguí. No rehagas trabajo.
2. **No toques servicios ajenos.** No pares ni borres contenedores, volúmenes, puertos o bases que no sean de Antua (`Competika`, el MariaDB del 3306, etc.).
3. **Base de datos:** no apliques migraciones sin mi aprobación (se escriben en `antua-api/src/database/proposed/` y se documentan). Si necesitás datos nuevos en la base, proponelo; no cambies datos existentes. Hacé un dump antes de cualquier prueba que modifique datos.
4. **Git:** trabajá solo en la rama `feat/fase-18-marca-ilustraciones-3d`. Creala desde `main` actualizado si la Fase 17 ya está mergeada; si no lo está, desde `feat/fase-17-endurecimiento` y avisalo. Tenés permiso para hacer commits y push a mi repositorio de Antua en GitHub en esa rama. No hagas merge, no toques `main`, no reescribas historial. Commits chicos, uno por bloque lógico.
5. **Todo original.** El logo, el paquete y las ilustraciones los diseñás vos desde cero con código (SVG y geometría propia). No copies marcas, empaques ni ilustraciones existentes ni pegues arte de terceros. Registrá cualquier recurso externo en `docs/creditos.md`.
6. **Sin secretos ni valores personales** en código, docs o capturas.
7. **Respetá `DESIGN.md`** (tokens claro/oscuro, tipografías Playfair Display y Lato, radios) y las reglas de `/web-interface-guidelines`. Corré ese comando sobre lo nuevo antes de cerrar.
8. **Tests:** todo cambio de comportamiento lleva test. Al final tienen que pasar API e2e, unitarios del front, lint, build, Playwright y axe.

## Parte 0: Preparación

- Leé `DESIGN.md`, `docs/estado-frontend.md`, `docs/decisiones.md` y todo lo que haya de la Home 3D actual (`cookieConfig.ts` y los componentes R3F). Esa galleta 3D se **reutiliza**, no se reemplaza.
- Leé el catálogo real: seeds, entidades y, si hace falta, la base de desarrollo en modo lectura. Armá en `docs/catalogo-visual.md` una tabla con cada **tipo de galleta** y cada **variación** (sabor, versión sin gluten, tamaño, pack, lo que exista) con su slug. Esta tabla manda en las partes 2 y 3.
- Anotá la línea base: tests, peso del bundle de la Home y Lighthouse de la Home.

## Parte 1: Renombrar de "Antojarte" a "Antua"

El nombre de la marca es **Antua**. "Antojarte" no debe quedar como nombre de la tienda.

- Buscá sin distinguir mayúsculas ni tildes (`antojarte`, `Antojarte`, `ANTOJARTE`) en: código del front y la API, textos de interfaz, `<title>` y meta tags, Open Graph, JSON-LD, manifest, favicon y `alt`, plantillas de correo y remitente, textos legales (Términos, Privacidad, Nosotros, FAQ, Contacto), seeds, README, `DESIGN.md`, docs, tests y capturas de Playwright.
- No renombres carpetas, el repositorio, la base `antua_db` ni los paquetes: ya se llaman Antua.
- Si "antojarte" aparece como verbo común dentro de un texto (por ejemplo "para antojarte"), no es el nombre de la marca. Dejalo si el texto tiene sentido y listalo en el informe para que yo decida.
- Actualizá los tests que dependan del nombre.
- Verificá con una búsqueda final que no queden apariciones como nombre de marca y pegá el resultado en el informe.

## Parte 2: Logo de Antua

- Creá el logo: la palabra **Antua** en Playfair Display junto a una **galleta con una mordida** (un círculo con un recorte en el borde, con dos o tres chips). Diseño simple, legible a 16 px y a tamaño grande.
- Entregalo como componente `Logo` en TypeScript con variantes: `full` (galleta + palabra), `mark` (solo la galleta), `mono` (un solo color) y adaptación automática a modo claro y oscuro con los tokens.
- Generá también los recursos estáticos en `public/`: favicon SVG, `favicon.ico`, íconos PNG 192/512, `apple-touch-icon` y una imagen Open Graph 1200x630 con el logo. Hacelo con un script reproducible (`npm run assets:marca`) para poder regenerarlos.
- Reemplazá el logo viejo en header, footer, correos, 404, páginas de error y metadatos.
- Accesibilidad: el logo enlaza a la Home con nombre accesible "Antua, ir al inicio". Contraste según `DESIGN.md`.

## Parte 3: Ilustraciones de cada galleta y sus variaciones

Objetivo: una ilustración propia por **cada tipo de galleta del catálogo** y por **cada variación** que figure en `docs/catalogo-visual.md`.

- Estilo único y coherente con la marca: formas simples y cálidas, relieve suave (sombras planas, sin degradados pesados), texturas de migas y chips, bordes redondeados, paleta salida de los tokens. Que se vean artesanales y apetitosas.
- Construí un sistema, no dibujos sueltos: una galleta base parametrizable (`CookieIllustration`) con props tipadas (color de masa, tono de borde, tipo de chip o topping, cantidad y posición de chips, textura, mordida opcional, tamaño). Cada tipo del catálogo es una configuración de ese sistema. Las variaciones (sin gluten, tamaños, packs) se distinguen visualmente de forma clara, por ejemplo con insignia, textura o tamaño, y no solo por color.
- Un archivo de mapeo tipado `cookieIllustrations.ts` de slug de producto a configuración. Si aparece un producto sin ilustración, se usa una ilustración genérica y se registra un aviso en desarrollo.
- Dónde se usan: tarjetas de producto y ficha (como imagen por defecto cuando el producto no tiene foto, y como complemento si la tiene), Home, carrito, checkout, correos de pedido (SVG incrustado o PNG generado), estados vacíos, 404, panel admin.
- Exportá cada ilustración también como SVG suelto en `public/ilustraciones/` con un script (`npm run assets:ilustraciones`).
- Página de revisión solo en desarrollo, `/dev/ilustraciones`, con todas las galletas y variaciones en cuadrícula, en modo claro y oscuro, para que yo las revise. No debe estar en el build de producción.
- Accesibilidad: decorativas con `aria-hidden`; si comunican algo (por ejemplo "sin gluten"), el texto equivalente tiene que estar en pantalla.
- Rendimiento: SVG ligeros, sin imágenes rasterizadas incrustadas, y cuidá que el DOM de la lista de tienda no se vuelva pesado.
- Tests: cada slug del catálogo resuelve una ilustración; el componente renderiza sin errores en todas las variantes; axe sin violaciones en tienda y ficha.

## Parte 4: Home con paquete 3D que se rasga en el scroll

Esta es la parte principal. La Home pasa a abrir con un **paquete de galletas de la marca** y una animación guiada por el scroll.

### La secuencia (de arriba a abajo)

1. **Paquete cerrado.** Un paquete de galletas centrado, con el nombre **Antua** y el logo de la galleta mordida en el frente, sellado arriba con el borde plegado típico de un paquete. Ligera rotación y flotación en reposo. Un texto corto de bienvenida y una señal clara de "bajá para abrir".
2. **Se rasga.** Al hacer scroll, la parte superior del paquete se rasga: una franja superior se separa a lo largo de una línea irregular (borde dentado), se despega y se curva hacia afuera, y se va. El interior se ve oscuro y hueco.
3. **Salen las galletas.** Varias galletas (usá los tipos reales del catálogo) emergen desde la abertura, suben con una leve rotación y se acomodan en un arco o abanico por encima del paquete. El paquete baja y se desenfoca o se desvanece.
4. **Zoom.** La cámara se acerca a las galletas hasta quedar sobre **una galleta protagonista** con el diseño 3D que ya tenemos (`cookieConfig.ts`), con su animación actual. Aparece el texto de presentación y los botones hacia la tienda.
5. **Continúa la Home** con el resto de las secciones que ya existen, sin saltos.

### Cómo construirlo

- React Three Fiber + drei + GSAP `ScrollTrigger`. La sección fija (pin) el lienzo mientras dura la animación y el progreso del scroll controla un timeline (scrub). Largo orientativo: 300 a 400 vh; ajustalo al ritmo.
- **Sin secuestrar el scroll.** Nada de bloquear ni redirigir la rueda. El usuario scrollea normal y puede subir para volver atrás; la animación es reversible.
- El paquete es **procedural**, sin modelos externos: cuerpo tipo almohada (geometría con volumen y arrugas suaves por ruido), sellos superiores e inferiores con pliegues, material con textura de papel. La gráfica del frente (Antua + logo) sale de una textura creada con `CanvasTexture` a partir del componente `Logo`, para que quede nítida y no dependa de una imagen.
- **El rasgado** se resuelve con una franja superior como malla separada y una línea de corte irregular generada con ruido. Animá el avance del rasgón con un uniforme de shader (descartá fragmentos según la línea de rasgado y el progreso) y el despegue de la franja con rotación y desplazamiento. Si hay una forma más simple y más robusta de lograr el mismo efecto, usala y explicalo.
- **Las galletas** reutilizan la galleta 3D existente (instancias con distintas configuraciones de `cookieConfig` según el tipo del catálogo). Si usás muchas, hacelo con instancing.
- **Cámara y luces:** una sola cámara que viaja con el scroll (posición y `fov` interpolados). Iluminación cálida coherente con modo claro y oscuro; el fondo respeta los tokens de cada tema.
- **Capas de texto en HTML** (no dentro del canvas) sincronizadas con el progreso, para que sean seleccionables, accesibles y legibles. Un único `h1` en la Home.
- **Carga:** el canvas se carga de forma diferida (lazy). Mientras carga se ve un póster estático (el paquete en SVG o imagen liviana) sin salto de layout. Mostrar un indicador de carga discreto.

### Requisitos que no se negocian

- **`prefers-reduced-motion`:** sin animación guiada ni pin. Mostrar una composición estática (paquete abierto con galletas) y el contenido normal de la Home.
- **Sin WebGL o falla del canvas:** fallback a la composición estática con las ilustraciones SVG de la Parte 3. La Home tiene que quedar completa y usable.
- **Móvil:** versión simplificada y probada en viewport de móvil: menos galletas, menos polígonos, `dpr` limitado, y sin gestos que choquen con el scroll táctil. Tiene que mantener un ritmo fluido en un teléfono de gama media.
- **Rendimiento:** presupuesto: el JS inicial de la Home no debe crecer por Three.js (todo lo 3D en un chunk diferido); Lighthouse de la Home en móvil no debe empeorar más de 5 puntos respecto de la línea base de la Parte 0. Pausá el render cuando la sección no esté visible y liberá geometrías, materiales y texturas al desmontar (sin fugas de memoria).
- **Accesibilidad:** el contenido clave (nombre de la marca, propuesta, enlaces a la tienda) existe en el DOM y se alcanza con teclado sin depender de la animación. Foco visible, orden lógico, un enlace "saltar la animación" al comienzo de la sección que lleva al contenido siguiente. Contraste correcto de los textos sobre el fondo en ambos temas. axe sin violaciones.
- **Modo claro y oscuro** con el paquete y el fondo adaptados a cada uno.

### Verificación visual

- Con Playwright, tomá capturas en 6 puntos del recorrido (0 %, 20 %, 40 %, 60 %, 80 %, 100 %) en escritorio y móvil, en claro y oscuro, y guardalas en `docs/capturas/fase-18/`. Miralas vos mismo y corregí lo que se vea mal (proporciones, cortes de geometría, texto ilegible, saltos) antes del informe.
- Tests: la Home carga sin errores de consola, el fallback aparece con WebGL desactivado y con `prefers-reduced-motion`, el `h1` es único, el enlace a la tienda funciona.
- Documentá el ajuste fino en `docs/guia-paquete-3d.md`: dónde se cambian colores, textura del frente, cantidad de galletas, duración del scroll, intensidad del rasgado y qué tipos de galleta salen.

## Parte 5: Cierre

- Actualizá `DESIGN.md` (nombre Antua, logo, ilustraciones, y la sección de movimiento con las reglas de la animación en scroll), `docs/decisiones.md`, `docs/progreso.md`, `docs/estado-frontend.md` y `docs/creditos.md`.
- Corré todo: API e2e, unitarios, lint, build, Playwright, axe y Lighthouse. Pegá los números antes y después.
- Hacé push de la rama. No abras el PR: lo abro yo.

## Formato del informe final

1. Qué se hizo por parte (0 a 5), y qué ya estaba hecho.
2. Tabla del catálogo visual: tipos y variaciones con su ilustración (o lo que falte).
3. Resultado de la búsqueda final de "Antojarte" y los casos que dejaste para mi decisión.
4. Tests y métricas antes y después (bundle, Lighthouse móvil y escritorio).
5. Qué se ve en las capturas por tramo y lo que corregiste tras mirarlas.
6. Decisiones que tomaste y por qué, y las que me tocan a mí.
7. Riesgos o cosas que no pudiste verificar.
8. Lo que tengo que hacer yo, en orden.
