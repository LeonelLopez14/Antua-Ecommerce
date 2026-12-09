# Decisiones técnicas

Registros breves de las decisiones que dan forma al proyecto. Cada uno tiene:
- **Contexto:** qué problema había.
- **Decisión:** qué se eligió.
- **Descartado:** qué alternativa no se eligió y por qué.
- **Consecuencias:** qué implica.

El detalle de cómo se implementó está en [progreso.md](progreso.md), por fase.

## 1. NestJS + TypeORM + MySQL

- **Contexto:** una API de comercio con usuarios, pedidos, pagos, roles y un panel, escrita por una sola persona que viene de TypeScript en el front.
- **Decisión:** NestJS 11 con TypeORM y MySQL 8.4.
  - Nest da módulos, inyección de dependencias, guards, pipes de validación y testing integrados, con convenciones que se repiten en cada módulo (`controller`, `service`, `dto/`, `entities/`).
  - MySQL porque los datos son relacionales (pedido → ítems → variante → producto), necesitan transacciones y bloqueos de fila, y es lo más común en hostings económicos.
- **Descartado:**
  - **Express "a mano":** cada pieza (validación, auth, roles) habría que armarla y probarla aparte.
  - **Prisma:** buena experiencia, pero en su momento sus bloqueos de fila (`SELECT … FOR UPDATE`) pedían SQL crudo, y el stock depende de eso.
  - **MongoDB:** los pedidos y el stock son transaccionales y con relaciones; un documento no aporta nada y complica la consistencia.
- **Consecuencias:**
  - TypeORM exige cuidado con `migration:generate` (ver la 7).
  - Los decimales llegan como texto desde MySQL y hay que convertirlos a número al calcular.

## 2. Snapshots de precio

- **Contexto:** un precio puede cambiar entre que alguien agrega una galleta al carrito y paga. Y un pedido viejo tiene que seguir mostrando lo que se cobró, aunque el producto cambie de nombre o se borre.
- **Decisión:**
  - **En el carrito:** cada ítem guarda `unit_price_snapshot`, el precio al agregarlo. Al confirmar, si el precio actual es otro, el pedido **no se crea**: la API responde 409 `PRICE_CHANGED` con los precios nuevos, actualiza el carrito y el front pide confirmar.
  - **En el pedido:** cada ítem guarda `product_name_snapshot` y `unit_price_snapshot`.
  - **Montos:** todos los calcula el servidor. El front nunca manda un total.
- **Descartado:**
  - **Cobrar en silencio el precio nuevo:** sorpresa para la persona.
  - **Respetar el precio viejo:** un error de carga en el panel se vendería al precio equivocado.
  - **Leer el precio del producto al mostrar el pedido:** el historial cambiaría solo.
- **Consecuencias:** una tabla de ítems algo más ancha, y un paso extra en el checkout cuando un precio cambió (raro, y explícito).

## 3. Token de invitado

- **Contexto:** se puede comprar sin cuenta. El carrito del invitado y su pedido necesitan un dueño, pero no hay sesión, y el email no está verificado.
- **Decisión:** dos tokens aleatorios distintos.
  - **Carrito:** un UUID que viaja en la cabecera `X-Guest-Token`. Al iniciar sesión, el carrito se fusiona con el de la cuenta.
  - **Pedido:** uno de 256 bits, entregado una sola vez. En la base queda solo su hash SHA-256, se compara en tiempo constante y viaja en `X-Order-Token` (nunca en la URL). Sirve para ver el pedido y para vincularlo a una cuenta una sola vez, dentro de las 24 h.
- **Descartado:**
  - **Vincular pedidos por email:** cualquiera podría registrarse con un email ajeno y quedarse con los pedidos de otra persona (está prohibido a propósito, y lo prueba un test).
  - **Ver el pedido con id + email:** los ids son consecutivos.
  - **Una cookie:** el front y la API pueden estar en orígenes distintos, y el resto de la API ya usa cabeceras.
- **Consecuencias:**
  - Si el invitado pierde el link del correo, pierde el acceso al pedido (se resuelve por soporte).
  - El link para ver el pedido no vence: se acepta como un link de seguimiento (ver [seguridad.md](seguridad.md), hallazgo 14).

## 4. Transacciones y bloqueos de stock

- **Contexto:** dos personas pueden comprar la última galleta al mismo tiempo. Un pedido toca stock, cupón, carrito y pagos.
- **Decisión:**
  - **Crear un pedido es una sola transacción.** Cada variante se lee con `SELECT … FOR UPDATE` (`pessimistic_write`), se verifica el stock y se descuenta. Si algo falla, no queda nada a medias.
  - **El stock se reserva al crear el pedido**, no al pagar. Un pago rechazado no lo devuelve (se puede reintentar).
  - **Los pagos vencidos** (48 h) los cancela una tarea periódica, que devuelve stock y cupón en otra transacción.
  - **Los avisos de pago** se procesan con la fila del pedido bloqueada: dos avisos simultáneos no se pisan.
- **Descartado:**
  - **Bloqueo optimista** (versión y reintento): con picos de compra de un mismo producto, los reintentos se multiplican.
  - **Descontar al pagar:** se vendería más de lo que hay mientras alguien está en Mercado Pago.
  - **Una cola:** demasiada infraestructura para este volumen.
- **Consecuencias:** las compras simultáneas de una misma variante esperan en fila unos milisegundos, y el stock reservado por pedidos sin pagar no se vende durante 48 h.

## 5. Roles en la base, no claves compartidas

- **Contexto:** el panel empezó protegido con una clave compartida (`X-Admin-Key`). No dice quién hizo qué, no se puede revocar para una sola persona y termina copiada en lugares inseguros.
- **Decisión:**
  - **Un rol `admin` en el usuario**, leído de la base en cada request: quitarlo corta el acceso con el mismo token.
  - **Denegar por defecto:** toda ruta `/admin` sin `@Roles` responde 403, y un test recorre todas las rutas registradas para verificarlo.
  - **Nadie se vuelve admin desde la web:** el primer admin se crea en el servidor (`pnpm admin:create`).
  - **Auditoría:** cada acción del panel deja una entrada (quién, qué y cuándo, sin datos sensibles).
- **Descartado:**
  - **El rol dentro del JWT:** no se podría revocar hasta que venza.
  - **Un sistema de permisos finos:** hay un solo tipo de administrador.
- **Consecuencias:** una consulta extra por request autenticada (por id, indexada).

## 6. CSP estricta y Caddy

- **Contexto:** en producción hacen falta HTTPS, archivos estáticos con buena caché, compresión, cabeceras de seguridad y un proxy hacia la API, con poca configuración para mantener.
- **Decisión:**
  - **Caddy** sirve el front compilado y reenvía `/api`. Obtiene y renueva el certificado solo, y comprime con zstd o gzip.
  - **CSP sin `unsafe-inline` ni `unsafe-eval`** (`script-src 'self'`, `frame-ancestors 'none'`). Por eso el script que aplica el tema antes de pintar es un archivo aparte (`public/theme-init.js`) y no hay estilos ni scripts en línea.
  - **Las cabeceras se verifican** con `scripts/check-headers.sh`.
- **Descartado:**
  - **Nginx + certbot:** más piezas y más configuración para lo mismo.
  - **Servir el front desde Nest:** mezcla responsabilidades y pierde la caché y la compresión de un servidor de archivos.
  - **Una CSP con `unsafe-inline`:** quitaría la principal defensa si apareciera un XSS, justo porque el token vive en `localStorage`.
- **Consecuencias:** nada de scripts de terceros sin agregarlos a la CSP a propósito.

## 7. Migraciones explícitas

- **Contexto:** en la Fase 12, con `migrationsRun: true` y `pnpm dev` en modo watch, `migration:generate` escribió `DROP COLUMN` + `ADD COLUMN` para ampliar una columna. Llegó a la base en segundos y vació los ingredientes y alérgenos; se restauraron desde un respaldo.
- **Decisión:**
  - Esquema solo con migraciones (`synchronize: false`) y **nunca aplicadas solas** (`migrationsRun: false`).
  - Una migración se lee y recién después se aplica con `migration:run`. En producción, con un servicio aparte (`migrate`) y un usuario con permisos de esquema; la API usa uno que no puede alterar tablas.
  - Las migraciones propuestas viven en `src/database/proposed/`, con su análisis en [migraciones-pendientes.md](migraciones-pendientes.md).
- **Descartado:**
  - **`synchronize`:** puede borrar columnas al cambiar una entidad.
  - **Aplicar al arrancar:** es justo lo que causó la pérdida de datos.
- **Consecuencias:** un paso manual en cada despliegue con cambios de esquema. La API avisa en el log si falta alguna, y el seed se niega a correr.

## 8. Pagos con Mercado Pago Checkout Pro

- **Contexto:** la tienda está en Uruguay y cobra en pesos. Procesar tarjetas directamente exige cumplir PCI DSS.
- **Decisión:** **Checkout Pro**, la página de pago de Mercado Pago.
  - **Datos de tarjeta:** ninguno pasa por este sistema.
  - **Monto:** el pedido define el total y el cliente no manda ningún monto.
  - **Estado del pago:** lo cambia solo el servidor, con un webhook firmado (verificado con el validador del SDK oficial), la consulta del pago real al proveedor y la validación de monto y moneda. Las páginas de retorno (`/pago/exitoso`) no marcan nada: le preguntan al servidor.
  - **Credenciales:** solo se admiten las de prueba, y en producción los pagos quedan desactivados.
- **Descartado:**
  - **Checkout API (formulario de tarjeta propio):** más alcance de PCI y más superficie de ataque.
  - **Confiar en la URL de retorno:** se puede falsificar.
  - **Otros proveedores:** menos presentes en Uruguay para este caso.
- **Consecuencias:**
  - Hoy los pagos se simulan (no hay credenciales).
  - La integración real se prueba con las cuentas de prueba siguiendo [mercadopago-prueba.md](mercadopago-prueba.md).
  - La persona sale del sitio para pagar.

## 9. La marca pasa a llamarse Antua, sin tocar la infraestructura

- **Contexto:** la marca visible era "Antojarte". El nombre del repositorio, las carpetas, la base y los paquetes ya eran "antua".
- **Decisión:**
  - Se renombra todo lo que ve una persona: textos, metadatos, correos, dominios de ejemplo y documentación vigente.
  - Quedan sin cambio:
    - los identificadores de infraestructura: el proyecto de Compose, las imágenes, las unidades de systemd, el usuario del servidor y las rutas de `/opt` y `/var/backups`;
    - el historial (`progreso.md`, prompts y reportes de QA).
- **Descartado:** renombrar el proyecto de Compose junto con todo lo demás. Docker nombra los volúmenes con el proyecto, así que un despliegue existente arrancaría con volúmenes vacíos.
- **Consecuencias:**
  - Conviven "antua" en la marca y "antojarte" en la infraestructura, hasta que se decida migrarla (DESIGN.md, decisión abierta 7).
  - El seed limpia también las cuentas de demostración con el dominio anterior.

## 10. Logo e ilustraciones dibujados con código

- **Contexto:** no había logo ni fotos de producto. La demo usaba imágenes generadas aparte, distintas entre sí y sin relación con el catálogo.
- **Decisión:**
  - **Logo:** sus trazos están en un módulo (`src/brand/logoGeometry.ts`) que alimenta el componente, los favicons, la imagen para redes, los correos y el frente del paquete 3D.
  - **Ilustraciones:** cada tipo de galleta tiene la suya, armada con primitivas SVG a partir de un mapeo tipado (masa, borde, toppings, textura, presentación e insignias).
  - **Archivos estáticos:** dos scripts los generan (`assets:marca` y `assets:ilustraciones`), y la CI controla que estén al día.
- **Descartado:**
  - **Fotos o ilustraciones de bancos de imágenes:** licencias, peso e inconsistencia entre productos.
  - **Imágenes generadas una por una:** no se pueden reproducir ni ajustar.
  - **Un shader o un canvas por producto:** demasiado costo para una miniatura.
- **Consecuencias:**
  - Las imágenes pesan poco: unos 4 kB por galleta suelta.
  - Se ven igual en la web y en los correos, y cambiar un color es cambiar un dato.
  - Un producto nuevo sin entrada en el mapeo muestra la ilustración genérica (y lo avisa en desarrollo).
  - Cuando haya fotos reales, la imagen del producto las prioriza.

## 11. Home con un paquete 3D procedural movido por el scroll

- **Contexto:** la Home tenía una galleta 3D girando. La Fase 18 pide un paquete que se rasgue con el scroll, sin que el 3D pese en la carga inicial y con alternativas accesibles.
- **Decisión:**
  - **Paquete:** geometría procedural con un frente dibujado en un canvas (el logo, sin imágenes).
  - **Rasgado:** dos mallas comparten el borde dentado y la franja de arriba se deforma en la CPU solo cuando cambia el progreso.
  - **Coreografía:** una función pura del progreso, movida por GSAP ScrollTrigger con pin y scrub.
  - **Carga:** la escena va en un chunk diferido, con un póster SVG mientras tanto.
  - **Alternativas:** con movimiento reducido, sin WebGL o si falla, una composición estática en SVG.
- **Descartado:**
  - **Rasgado por shader:** un borde más orgánico, pero hay que reescribir la iluminación, aparecen artefactos de transparencia y cuesta más probarlo.
  - **Un modelo GLB:** pesa más y no toma el logo ni los colores del tema.
  - **Video:** no es reversible con el scroll, pesa más y no se adapta al tema.
  - **Scroll secuestrado** (saltos automáticos entre etapas).
- **Consecuencias:**
  - El JS inicial no crece por Three.js.
  - La animación se prueba como datos (tests de la línea de tiempo) y en el navegador con el 3D forzado (`antua.force3d`, solo para tests).
  - Ajustarla es cambiar números en `packageConfig.ts` y `packageTimeline.ts` (ver [guia-paquete-3d.md](guia-paquete-3d.md)).

## 12. Precios con una regla escrita, no tabla a mano

- **Contexto:** los precios de prueba estaban en otra escala (una galleta suelta costaba $2.400) y cada seed los calculaba distinto.
- **Decisión:**
  - **Una regla en un solo módulo** (`antua-api/src/products/pricing.ts`):
    - clásica suelta $150;
    - cajas con descuento por cantidad;
    - recargos por categoría, multiplicados y con tope ×1,60;
    - packs con el promedio de lo que incluyen;
    - redondeo a $10.
  - **Seeds:** los dos la usan, y un test exige que coincidan con ella.
  - **Envío:** tarifa fija y envío gratis desde un umbral, ambos en el entorno, con un único cálculo para el carrito y el pedido.
  - **Base de desarrollo:** se actualiza con una migración de datos **propuesta**, con los valores escritos, que no pisa precios editados desde el panel. Fuentes y tabla: [precios-uruguay.md](precios-uruguay.md).
- **Descartado:**
  - **Calcular el precio en la API al vender:** el precio lo define el panel. La regla es para los datos de prueba y para decidir, no una restricción.
  - **Copiar la tabla de referencia del pedido:** sus cajas no salían de la regla escrita (por ejemplo, $1.600 contra $1.584 → $1.580). Se aplicó la regla y se dejó la diferencia anotada.
  - **Zonas de envío y retiro en local:** hoy no existen, y DESIGN.md pide un solo método de envío. Agregarlos es otra decisión.
- **Consecuencias:**
  - Cambiar un coeficiente es cambiar un número y regenerar los seeds; los tests avisan si quedan desalineados.
  - Los pedidos viejos no cambian, porque guardan su precio.

## 13. Plástico con transmisión, y que baje solo si no alcanza

- **Contexto:** el paquete pasa a ser una bolsa transparente. La transmisión real (refractar lo que hay detrás) se ve mucho mejor, pero dibuja la escena una vez más.
- **Decisión:**
  - **Transmisión solo en escritorio,** a media resolución. En teléfonos y equipos modestos, transparencia por opacidad con el mismo reflejo.
  - **Medición en vivo:** `PerformanceMonitor` mide los primeros cuadros y, si no alcanzan unos 30 por segundo, pasa sola a la versión liviana.
  - **Reflejo:** sale de un entorno procedural, sin descargas, y solo se aplica al plástico.
  - **Sticker:** una textura con alfa, en una segunda pasada encima del plástico.
- **Descartado:**
  - **Transmisión en todos lados:** en una GPU débil, o en WebGL por software, la escena se arrastraba (0,5 cuadros por segundo en las pruebas).
  - **Un HDR de entorno:** pesa, viene de otro dominio (CSP) y cambiaba la iluminación de las galletas.
  - **Imprimir el logo en la misma textura del plástico:** con transmisión, el mapa de color tiñe lo que se ve a través.
- **Consecuencias:**
  - Dos aspectos posibles del plástico, parecidos.
  - Las capturas y los tests, que corren sin GPU, ven la versión liviana después de los primeros segundos.
  - El criterio está en [guia-paquete-3d.md](guia-paquete-3d.md).

## 14. La coreografía del paquete como funciones puras, verificada con geometría

- **Contexto:** en la Fase 19, las galletas atravesaban el plástico al salir, en el carrusel se cruzaban y las laterales no cambiaban. La lógica estaba mezclada con el render (posiciones calculadas cuadro a cuadro, una galleta del centro aparte y laterales fijas), y solo se revisaba mirando capturas.
- **Decisión:**
  - **Funciones puras:** todo lo que hacen las galletas sale de funciones puras del progreso (`getCookiePose`, `getCarouselLayout`), y la escena solo aplica el resultado.
  - **Tests que miden:** muestrean toda la animación (cada 0,01 de progreso y cada 0,02 de `current`) con volúmenes orientados de la galleta REAL, cuyas medidas salen de la geometría de los 25 tipos:
    - nada atraviesa las paredes del paquete mientras está adentro;
    - ninguna pareja se toca;
    - las que salieron no se meten en el paquete.
  - **Carrusel continuo:** un `current` real que anima GSAP. La separación sale del radio por la escala, con una cota que vale para cualquier posición intermedia.
  - **Galletas por índice del catálogo:** se identifican por su posición en el catálogo, no por un lugar fijo del abanico.
  - **Malla entera mientras está sellado:** el paquete se dibuja con una sola malla hasta que empieza el rasgado.
- **Descartado:**
  - **Detectar choques mirando capturas:** no alcanza, porque se cruzan por unos pocos cuadros.
  - **Esferas como volumen:** una galleta es un disco; con una esfera, el test sería o demasiado permisivo o imposible de cumplir.
  - **Física en tiempo real:** pesada, no reversible con el scroll y no se puede probar exhaustivamente.
- **Consecuencias:**
  - Ajustar la animación es cambiar números. Si un ajuste crea un atravesamiento, el test lo dice con el progreso y el punto exactos ([guia-paquete-3d.md](guia-paquete-3d.md)).
  - La cámara final se alejó un poco para que se vean las vecinas reales.

---

Decisiones más chicas, con su porqué en el código o en progreso.md:
- fechas en UTC en la conexión;
- moneda única (UYU);
- secretos solo en `.env`, validados al arrancar;
- logs JSON con redacción ([despliegue.md](despliegue.md));
- espera de 7 días para versiones nuevas de dependencias ([seguridad.md](seguridad.md)).
