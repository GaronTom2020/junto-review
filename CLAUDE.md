# Junto Review: hand-over para Claude Code

Maqueta navegable, mobile first, de la revista digital del Círculo de Ciencias Políticas de UCEMA (club Junto, fusión de Rotterdam, Giovanni Sartori y Levellers). Hoy es un único `index.html` sin dependencias de build. Tu trabajo es convertirlo en un proyecto mantenible y, después, en el producto real.

## Qué es y para qué sirve
Plataforma donde estudiantes del club y externos publican piezas periodísticas y académicas. Principios de producto ya decididos por Tomas (el dueño):
- **Todo se publica.** No hay rechazo. Lo que cambia es el nivel del sello: Abierto (revisión mínima de formato), Editado (un editor devuelve comentarios), Arbitrado (dos revisores, camino de los textos académicos). El autor elige cuánta revisión quiere.
- **Mobile first.** Se lee y se envía desde el celular. Scroll vertical continuo que engancha con notas similares.
- **Dos líneas:** Periodismo (600 a 1.500 palabras) y Académico (2.500 a 6.000 palabras).
- El nombre de la revista **no está decidido**. El encabezado dice solo "Junto". No inventes uno. En la cita bibliográfica figura `[NOMBRE DE LA REVISTA]`.

## Estado actual
Ya no es un único HTML: `index.html` (marcado), `styles.css`, `app.js`, `data/notes.json`, `assets/img` (logos transparentes derivados de los oficiales) y `assets/svg` (elementos gráficos del manual). **Ojo:** como los datos se leen con `fetch`, abrir el archivo con doble clic ya no carga las notas; usar `python3 -m http.server` (o GitHub Pages). La página avisa si pasa.

| Parte | Estado |
|---|---|
| Portada con hemiciclo animado, índice filtrable (línea, autor/a, tema, texto) | Hecha |
| Leer: feed continuo de todas las notas y lectura de una nota con notas similares (barra inferior en móvil, carril lateral en escritorio) | Hecha, con datos de ejemplo |
| Números: archivo por volumen y número, lectura tipo libro (inspirada en el manual de ICONA) y PDF por impresión del navegador | Hecha |
| Proceso: cómo se revisa (tres sellos, etapas, líneas) | Hecha, con placeholders |
| Enviar: formulario con nombre o anónimo, email, número de seguimiento y envío de mail | Hecha, **sin probar contra el servicio real** (ver abajo) |
| Nosotros | Hecha, con placeholders |
| Buscador compacto (botón que abre panel; `/` en escritorio) | Hecho |
| Backend (Supabase): envíos guardados con número de seguimiento, consulta de estado, panel del equipo (`#admin`: envíos, notas, números), cuentas de lectores con notas guardadas y feed ordenado | Hecho, **probado contra un Supabase simulado y contra Postgres real para las reglas de seguridad, no contra un proyecto Supabase real** (ver `supabase/README.md`) |
| Imágenes (portada y dentro del texto, achicadas al subir al bucket público `imagenes`), videos incrustados por enlace de YouTube/Vimeo, panel con vista previa en vivo, orden de notas (la primera es la tapa) y armado de números tildando notas | Hecho en v7, **probado contra Supabase simulado y Postgres real para las reglas**; falta correr `supabase/v7-imagenes-orden.sql` (Parte G) |
| Enlaces compartibles (`n/<id>/` + sitemap + RSS generados por `scripts/generar.mjs` en GitHub Actions cada 30 min, sin dependencias), botón Compartir, `404.html`, perfil de autor, política de privacidad estándar, aviso a suscriptores desde el panel, importación de Word (mammoth.js vendorizado, autorizado por Tomas, solo en el panel), modo de muestra y tuits incrustados | Hecho en v10, probado contra Supabase simulado, Postgres real (reglas) y un servidor REST de prueba para el generador; **no probado**: la Action en GitHub, X real, mails reales |
| Editor visual (v12): se escribe sobre el mismo dibujo que ve el lector (`editor.js`, contenteditable, se guarda en el formato de texto de siempre; «Ver como texto» alterna), barra con ayudas, ecuaciones LaTeX (KaTeX vendorizado, autorizado por Tomas), notas al pie clicables, tablas reales editables, adornos del manual (`@deco`), imágenes al ancho de la columna con vista ampliada, herramientas del equipo en el feed (editar, subir, bajar, portada), arrastrar y soltar para ordenar, importación de Word con ecuaciones (OMML→LaTeX), notas al pie y tablas | Hecho en v12, probado en Chromium contra Supabase simulado; **no probado**: iOS/Android reales, lector de pantalla |
| App instalable y pantalla de carga (v13): `manifest.webmanifest`, `sw.js` (service worker: red primero, imágenes y librerías guardadas), splash en línea en `index.html` (la J se dibuja y luego se revela «unto»; `data-device` se fija antes del primer pintado), página fija sin zoom de pantalla (`touch-action`, `maximum-scale`, `gesturestart`) con zoom de texto en artículos (pellizco o A−/A+, variable `--rs`) y vista ampliada de imágenes con pellizco propio, barra de progreso gruesa que se pone verde al terminar la nota | Hecho en v13, probado en Chromium móvil emulado; **no probado**: iOS/Android reales |
| Ingreso con código de 6 dígitos (`verifyOtp`, la plantilla del mail debe llevar `{{ .Token }}`), guardadas con carpetas (en el aparato sin cuenta, en la cuenta con ella; se fusionan al ingresar), nombre de usuario, lecturas y «ya leída» (el feed pone primero lo no leído y marca «Nueva»), visitas anónimas, me gusta con cuenta, orden por nuevas/más leídas/más queridas, pestaña Métricas y resumen semanal (`supabase/v13-metricas.sql`), almacenamiento opcional en Drive y copias (`supabase/drive.gs`), `scripts/diagnostico.mjs` | Hecho en v13; el SQL se probó en Postgres local con roles y RLS; **no probado**: contra un proyecto Supabase real, Drive real, pg_cron |
| v14: cuenta unificada (`#cuenta` incluye guardadas con carpetas, usuario y, para el equipo, el panel embebido sin botón; `#guardadas` redirige), carpeta por defecto «Leer más tarde» con ícono de libro, barra inferior fija en móvil (Portada · Leer · Enviar · Cuenta), herramientas del artículo pegadas arriba, recarga al deslizar hacia abajo desde el tope (vuelve la animación y se piden los datos), portada en secciones configurables por el equipo (`site_settings['portada']`, JSON: tapa + secciones con título, estilo mosaico/grilla/descripciones/lista/carrusel/destacada/texto, columnas, tamaño, imagen y descripción, y las notas que se quiera en el orden que se quiera) y editor en vivo sobre la propia portada (barra del equipo siempre visible) | Hecho en v14, probado en Chromium móvil emulado con un administrador simulado; **no probado**: celular real, guardado contra Supabase real |
| v13: títulos de 4 niveles (`## ` a `##### `), ecuaciones numeradas (`$$tex$$ {n=1}`, número a la derecha) con referencias navegables (`[eq:1]`), resúmenes de hasta 300 palabras (corre `supabase/v13-resumen.sql`), portada sin los tres sellos, presentación Lista/Descripciones/Mosaico (la elige quien lee; se recuerda en el navegador), y Hemeroteca personalizable desde el panel (portada del número, editorial, apostillas, secciones, secciones con texto propio, presentación inicial del índice). El diseño de cada número se guarda como JSON en `site_settings` con la clave `issue:<vol>-<n>` (sin cambios de esquema) | Hecho en v13, probado en Chromium contra Supabase simulado; **no probado**: iOS/Android reales |
| v14: pestaña **Diseño** del panel: bloques en grilla de 4 columnas para Portada, Hemeroteca, Enviar y Nosotros (nota, imagen, texto, lista de notas, adorno, línea). Grilla de 12 columnas: cada bloque elige ancho (1 a 12), fondo, tamaño del título y, con imagen, lugar (arriba/izquierda/derecha/de fondo), forma o proporción propia (`4:3`), encuadre libre con deslizadores (`fx`, `fy` de 0 a 100 %), acercamiento (100 a 300 %) y alto mínimo; los bloques se reordenan arrastrando su título. Se guarda en `site_settings` como `layout:<página>` (JSON); sin bloques la página se ve como siempre; en celular se apilan. Vista previa en vivo en el panel | Hecho en v14, probado en Chromium contra Supabase simulado; **no probado**: iOS/Android reales |
| Contenido real, logo en SVG, nombre de la revista | Pendiente |

## Estructura del código
- **Dispositivo:** `detect()` en `app.js` escribe `data-device="mobile|desktop"` y `data-input="touch|mouse"` en `<html>`; el CSS cambia navegación (hoja a pantalla completa en móvil, menú en línea en escritorio), lectura (dock vs. carril), índice y libro según esos atributos.
- **Backend:** `config.js` (URL y clave), `backend.js` (`window.JR`, todo lo que habla con Supabase), `admin.js` (panel `#admin`), `supabase/schema.sql` (tablas, RLS, funciones), `supabase/avisos.sql` + `supabase/apps-script.gs` (aviso de envío nuevo y mails del panel vía Apps Script con el Gmail del club; opcional). Sin config el sitio usa `data/notes.json` (maqueta); con config y notas publicadas usa la base. La nota de tapa es la primera de la lista. Las notas reales traen `cuerpo` en texto (`## ` intertítulo, `> ` cita, `![pie](https://…)` imagen, `@video https://…` video de YouTube o Vimeo, `@tuit https://x.com/…`, `@deco nombre` adorno de `assets/svg`, `$tex$` y `$$tex$$` ecuaciones LaTeX, `[^1]` y `[^1]: texto` notas al pie, tabla con `| a | b |` y `| --- | --- |`) y no llevan Lorem Ipsum. Navegación: Portada · Hemeroteca (`#numeros`) · Enviar (incluye el proceso; `#proceso` abre Enviar en esa sección) · Nosotros; Leer ya no es pestaña: se llega deslizando al final de la portada o con `#feed`. Rutas extra: `#autor/<nombre>` (perfil con biografía de `site_settings`), `#privacidad`, `#ingresar`, `#cuenta`, `#admin`, `#suscripcion/<token>` (confirmar), `#baja/<token>`. Leer es libre; hay suscripción por mail sin cuenta (tabla `subscribers`, doble confirmación, pestaña Suscriptores en el panel).
- **Datos (modo maqueta):** `data/notes.json` (`notas`: id, linea, nivel 1 a 3, titulo, tags, min, autor o `null` si es anónima; `volumenes` → `numeros` con `notas`, `fecha`, `pdf`). Los autores de ejemplo son placeholders `[AUTOR/A n]`.
- **Rutas por hash:** `#portada` (acepta `?autor=`, `?tema=`, `?q=`, `?linea=`), `#feed`, `#nota-<id>`, `#numeros`, `#numero-<vol>-<n>` (con `?imprimir=1` abre el diálogo de PDF), `#proceso`, `#enviar`, `#nosotros`, `#responder/<token>`.
- **PDF:** `@media print` y `@page` en `styles.css`. Si un número tiene `pdf` en el JSON se ofrece la descarga directa.
- **Envío:** si `config.js` tiene URL y clave de Supabase, `JR.submit()` (`backend.js`) sube el archivo y llama a la función `submit_piece`, que guarda el envío con número de seguimiento generado en el servidor; nombre y mail quedan en una tabla aparte solo legible por el equipo. Sin `config.js`, funciona la vía anterior: `sendMail()` por FormSubmit (`formsubmit.co/ajax/clubrotterdamucema@gmail.com`; exige activar el correo en el primer envío real, y el enlace `#responder/<token>` arma la respuesta). Si todo falla, hay `mailto:` de respaldo.
- **Sellos:** `meter(n, dark)`, tres barras. **Scroll continuo:** `buildStream`, `appendNext`, `related`, `IntersectionObserver` sobre `#sentinel`.

## Sistema de diseño (manual de marca de Junto v2)
Tokens en `:root` (papel alto `#E8E5D8`, línea `#CFC8B6` y tinta suave `#6B5A4B` ya incorporados): nogal `#2a1f17`, cuero `#5b3a26`, salvia `#b4c8a8`, musgo `#3f5a3a`, papel `#f2f0e7`. Secretarías: Rotterdam lacre `#8a3d2b`, Sartori ocre `#8a6222`, Levellers verde mar `#3f6b5c` (variantes claras para fondo oscuro: `#d9876f`, `#d9ac5e`, `#8fbfa9`).
- **Dominante:** verde musgo. **Acento único:** lacre. Neutros: papel y nogal.
- **Tipografía:** Libre Caslon Display para titulares y numerales, Georgia para lectura, Arial para etiquetas y formularios. Escala con `clamp()`.
- **Movimiento:** curvas `--ease` (salida suave) y `--spring` (leve rebote), animaciones de 350 a 700 ms. Hay un bloque global para `prefers-reduced-motion`. Mantenelo.
- **Textura:** puntos finos sobre el hero y la convocatoria. Esquinas rectas, sin tarjetas redondeadas.

## Reglas de diseño que Tomas pidió (no las rompas)
1. Prohibido Inter, Roboto, Open Sans y Helvetica. **Excepción acordada:** Arial, porque el manual de marca lo fija para textos y etiquetas. Está aislado en la variable `--f-ui`; si Tomas decide cumplir la regla literal, se cambia ahí.
2. Sin gradientes en títulos, glassmorphism, orbes ni acentos violeta o índigo. Sin cuadrícula repetida de tres tarjetas iguales ni bordes izquierdos gruesos.
3. Una idea y una acción dominante por pantalla, con aire entre bloques.
4. Sin copy de relleno ni testimonios inventados. Donde falta un dato va un placeholder explícito entre corchetes (`[AUTOR/A]`, `[FECHA]`, `[CUERPO DE LA NOTA]`, `[ISSN]`, `[EMAIL]`, `[ENLACE]`, etc.). Los títulos de las seis notas son de ejemplo.
5. Nada de emojis como iconos. Foco visible, estados hover y disabled, contraste AA.
- Idioma de la interfaz: español rioplatense con voseo ("Elegís", "Enviá").

## Qué hacer primero
(Pasos 1 y 2 hechos: piezas del preview eliminadas y código separado.)
3. Subir a GitHub Pages (rama `main`, carpeta raíz) para tener una URL de prueba.
4. Probar en celular real (iOS Safari y Android Chrome) y en 360 px de ancho. Esta maqueta solo se revisó en pantalla ancha.

## Pendientes que dependen de Tomas
- Nombre de la revista y lema (la propuesta "Pensar en voz alta" está a validar).
- Logo oficial en SVG para reemplazar el monograma de tres hebras dibujado a mano en el header. El manual indica que el logotipo se usa siempre como imagen.
- Contenido real del número cero (8 a 10 piezas pedidas a socios y docentes antes de abrir la convocatoria).
- Crear el proyecto Supabase y seguir `supabase/README.md` (Tomas ya eligió Supabase para recibir envíos). Pendientes: SMTP propio para los mails de ingreso, política de privacidad, aviso automático de envíos nuevos y decidir si hace falta captcha.
- Política de autoría, uso de IA y licencia (el formulario ya pide ambas declaraciones).

## Cosas a tener presentes
- El scroll continuo debe seguir mostrando algo útil al llegar al final del número (hoy aparece el bloque "Llegaste al final" con el botón de enviar).
- Las notas del ejemplo tienen cuerpo en placeholders. Al cargar texto real, mantené `max-width: 65ch` y el tamaño de lectura de 19 px.
- Dependencias autorizadas, vendorizadas en `assets/vendor/`: mammoth.js (solo panel) y KaTeX (se carga solo cuando una página tiene ecuaciones; fuentes woff2 en `katex-fonts/`). El generador `scripts/generar.mjs` corre en Actions, no en el navegador. No hay tests en el repo. Si agregás build o dependencias, avisá antes: el valor del proyecto hoy es que abre con doble clic.
