# Junto Review

Maqueta navegable de la revista digital del Círculo de Ciencias Políticas de UCEMA (club Junto). Pensada primero para celular: portada con índice filtrable, lectura en scroll continuo con notas similares y formulario para enviar piezas.

Sin build ni dependencias: `index.html`, `styles.css`, `app.js` y `data/notes.json`. Hay que servirlo (el JSON se lee con `fetch`):

```
python3 -m http.server
```

y abrir http://localhost:8000.

Contenido de ejemplo: los títulos son ilustrativos y lo que aparece entre corchetes es un placeholder. El formulario envía por FormSubmit a la casilla del club (pendiente de validar con el servicio real).

Para continuar el trabajo, leer [`CLAUDE.md`](CLAUDE.md).

## Backend (opcional)

El sitio funciona sin backend como maqueta. Para envíos reales, panel del equipo y cuentas de lectores, seguí `supabase/README.md` y completá `config.js`.
