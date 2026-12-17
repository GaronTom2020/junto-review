# Junto Review: hand-over para Claude Code

Maqueta navegable, mobile first, de la revista digital del Círculo de Ciencias Políticas de UCEMA (club Junto, fusión de Rotterdam, Giovanni Sartori y Levellers). Hoy es un único `index.html` sin dependencias de build. Tu trabajo es convertirlo en un proyecto mantenible y, después, en el producto real.

## Qué es y para qué sirve
Plataforma donde estudiantes del club y externos publican piezas periodísticas y académicas. Principios de producto ya decididos por Tomas (el dueño):
- **Todo se publica.** No hay rechazo. Lo que cambia es el nivel del sello: Abierto (revisión mínima de formato), Editado (un editor devuelve comentarios), Arbitrado (dos revisores, camino de los textos académicos). El autor elige cuánta revisión quiere.
- **Mobile first.** Se lee y se envía desde el celular. Scroll vertical continuo que engancha con notas similares.
- **Dos líneas:** Periodismo (600 a 1.500 palabras) y Académico (2.500 a 6.000 palabras).
- El nombre de la revista **no está decidido**. El encabezado dice solo "Junto". No inventes uno. En la cita bibliográfica figura `[NOMBRE DE LA REVISTA]`.

## Estado actual
Funciona en el navegador sin servidor: `python3 -m http.server` y abrir `http://localhost:8000`, o abrir el archivo directo.

| Parte | Estado |
|---|---|
| Portada con hero, hemiciclo animado e índice filtrable | Hecha |
| Lectura en scroll continuo con notas similares, barra de progreso y barra inferior "Siguiente nota" | Hecha, con datos de ejemplo |
| Formulario de envío con validación y estados | Hecho, **no envía nada** |
| Contenido real, logo oficial, backend, autenticación | Pendiente |

## Estructura del código
Todo está en `index.html`, en este orden: tokens CSS, header, portada, nota, enviar, script.
- **Datos:** array `NOTES` al inicio del script (id, línea, nivel 1 a 3, título, tags, minutos de lectura).
- **Rutas por hash:** `#portada`, `#nota-<id>`, `#enviar`. Función `route()` y `show()`. En un sitio propio podés pasar a rutas reales.
- **Scroll continuo:** `buildStream`, `appendNext`, `related` (similitud por tags compartidos, más un punto si es la misma línea). Un `IntersectionObserver` sobre `#sentinel` agrega la siguiente nota. `updateDock` mantiene el título de la próxima en la barra inferior.
- **Sellos:** función `meter(n, dark)`, tres barras verticales (las tres hebras del manual) rellenas según el nivel.
- **Formulario:** `rules` y `validate()`. El botón queda deshabilitado hasta que todo es válido y el texto `#falta` dice qué falta.

## Sistema de diseño (manual de marca de Junto v2)
Tokens en `:root`: nogal `#2a1f17`, cuero `#5b3a26`, salvia `#b4c8a8`, musgo `#3f5a3a`, papel `#f2f0e7`. Secretarías: Rotterdam lacre `#8a3d2b`, Sartori ocre `#8a6222`, Levellers verde mar `#3f6b5c` (variantes claras para fondo oscuro: `#d9876f`, `#d9ac5e`, `#8fbfa9`).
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
1. Sacar del HTML las dos piezas que existen solo por el entorno de preview de Claude: el `<meta name="claude:search">` y el `<script type="module">` final (restaura campos del formulario). Con un sitio propio no hacen falta.
2. Separar en `index.html`, `styles.css`, `app.js` y `data/notes.json` sin cambiar el comportamiento.
3. Subir a GitHub Pages (rama `main`, carpeta raíz) para tener una URL de prueba.
4. Probar en celular real (iOS Safari y Android Chrome) y en 360 px de ancho. Esta maqueta solo se revisó en pantalla ancha.

## Pendientes que dependen de Tomas
- Nombre de la revista y lema (la propuesta "Pensar en voz alta" está a validar).
- Logo oficial en SVG para reemplazar el monograma de tres hebras dibujado a mano en el header. El manual indica que el logotipo se usa siempre como imagen.
- Contenido real del número cero (8 a 10 piezas pedidas a socios y docentes antes de abrir la convocatoria).
- Cómo se reciben los envíos. Opciones a evaluar con él: formulario de Google conectado a una hoja, o un backend propio. No elijas sin consultarlo.
- Política de autoría, uso de IA y licencia (el formulario ya pide ambas declaraciones).

## Cosas a tener presentes
- El scroll continuo debe seguir mostrando algo útil al llegar al final del número (hoy aparece el bloque "Llegaste al final" con el botón de enviar).
- Las notas del ejemplo tienen cuerpo en placeholders. Al cargar texto real, mantené `max-width: 65ch` y el tamaño de lectura de 19 px.
- No hay tests. Si agregás build o dependencias, avisá antes: el valor del proyecto hoy es que abre con doble clic.
