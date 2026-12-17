# Poner en marcha el backend de Junto Review (gratis y listo para el público)

Todo esto usa planes gratuitos: GitHub Pages (el sitio), Supabase (base de datos, archivos y cuentas), Gmail (los mails de ingreso) y GitHub Actions (mantener el proyecto activo). Tiempo total: unos 40 minutos, en este orden.

**Antes de empezar, tené a mano:** el acceso a `clubrotterdamucema@gmail.com` y la computadora con GitHub Desktop.

---

## Parte A · Subir este parche al sitio (GitHub Desktop)

1. Descomprimí el zip y **copiá todo su contenido sobre `C:\Users\tomas.garona\Documents\GitHub\junto-review`**, aceptando reemplazar los archivos. Aparecen archivos nuevos (`backend.js`, `admin.js`, `config.js`, `supabase/`, `.github/`).
2. En GitHub Desktop: *Current Branch* → *New Branch* → nombre `backend` → *Create*.
3. Abajo a la izquierda escribí un resumen («Backend con Supabase») → *Commit to backend*.
4. *Publish branch*. Después *Create Pull Request*, y en GitHub, *Merge pull request*.
5. Si GitHub rechaza el archivo `.github/workflows/keepalive.yml` (a veces pasa con los permisos), borrá esa carpeta, repetí el commit y listo: es opcional (ver Parte E).

Hasta acá el sitio sigue igual que hoy: sin Supabase configurado funciona como maqueta.

## Parte B · Crear el proyecto en Supabase

1. Entrá a **supabase.com** → *Start your project* → ingresá con el Gmail del club.
2. *New project*: nombre `junto-review`, región **South America (São Paulo)**, plan **Free**. Inventá una contraseña de base y **guardala** (la pide rara vez, pero no se puede recuperar).
3. Esperá un par de minutos a que diga que está listo.
4. Menú izquierdo → *SQL Editor* → *New query* → pegá **todo** el contenido de `supabase/schema.sql` → *Run*. Tiene que decir «Success». Se puede correr de nuevo sin romper nada.
5. Menú → *Project Settings* → *API*. Copiá:
   - **Project URL**
   - La clave **anon public**. *No uses la `service_role`: esa es secreta y nunca va al sitio.*
6. Abrí `config.js` y pegalas entre las comillas:
   ```js
   supabaseUrl:"https://xxxxxxxx.supabase.co",
   supabaseKey:"eyJ...."
   ```
   (La clave anon es pública por diseño. Lo que protege los datos son las reglas del paso 4.)
7. Menú → *Authentication* → *URL Configuration*:
   - **Site URL:** `https://garontom2020.github.io/junto-review/`
   - **Redirect URLs:** agregá `https://garontom2020.github.io/junto-review/**` y, si probás en tu compu, `http://localhost:8000/**`.
8. Dar permisos al equipo: *SQL Editor* → *New query* y corré, con el mail de cada persona del equipo (el mismo con el que va a ingresar):
   ```sql
   insert into public.admins (email) values ('mail-uno@gmail.com'), ('mail-dos@gmail.com');
   ```
9. Subí `config.js` con el mismo procedimiento de GitHub Desktop (commit → publish → pull request → merge).

## Parte C · Mails de ingreso gratis y sin tope bajo

El servicio de mails que trae Supabase manda solo unos pocos por hora: sirve para probar, no para el público. La alternativa gratuita más simple es usar el Gmail del club, que admite unos 500 mails por día.

1. Entrá a `clubrotterdamucema@gmail.com` → *Gestionar tu cuenta de Google* → *Seguridad*. Activá la **verificación en dos pasos** si no la tiene.
2. Buscá **Contraseñas de aplicaciones** (myaccount.google.com/apppasswords), creá una llamada `Junto` y copiá las 16 letras.
3. En Supabase → *Authentication* → *Emails* → *SMTP Settings* → activar *Enable custom SMTP*:
   - **Sender email:** `clubrotterdamucema@gmail.com`
   - **Sender name:** `Junto`
   - **Host:** `smtp.gmail.com` · **Port:** `465`
   - **Username:** `clubrotterdamucema@gmail.com`
   - **Password:** las 16 letras de la contraseña de aplicación
4. *Authentication* → *Rate Limits*: subí «Rate limit for sending emails» a **60** por hora.
5. *Authentication* → *Emails* → *Templates*: hay dos plantillas que se usan, *Confirm signup* (la primera vez que alguien ingresa) y *Magic Link* (las siguientes). En las dos, poné este **asunto** y este **cuerpo** (el `{{ .ConfirmationURL }}` no se toca):
   - Asunto: `Tu enlace para ingresar a Junto`
   - Cuerpo:
     ```html
     <p>Hola:</p>
     <p>Entrá a Junto con este enlace. Sirve una sola vez y vence en una hora:</p>
     <p><a href="{{ .ConfirmationURL }}">Ingresar a Junto</a></p>
     <p>Si no lo pediste vos, ignorá este mail.</p>
     <p>Círculo de Ciencias Políticas · UCEMA</p>
     ```

## Parte D · Probar todo antes de abrir (checklist)

Hacelo en el sitio publicado, con un mail distinto del del club para el rol de «autor».

- [ ] En *Enviar*, mandar una pieza de prueba (con un archivo PDF chico y otra con enlace). Aparece el número de seguimiento.
- [ ] En *Enviar* → «Consultar el estado» con ese número y mail: dice «Recibida».
- [ ] Ingresar a `…/#admin` con un mail del equipo: llega el mail con el enlace, se abre el panel y aparece el envío.
- [ ] Abrir el envío: se ve el contacto y el archivo; cambiar el estado; «Responder al autor» abre Gmail con el mensaje armado.
- [ ] «Publicar como nota», pegar un texto, elegir el número, marcar *Publicada*. En la portada aparece la nota y desaparece el cartel de maqueta.
- [ ] Desde un celular, ingresar como lector, *Guardar* una nota y ver «Tu cuenta».
- [ ] Revisar que los mails no caigan en spam (si caen, en Gmail marcá «No es spam» una vez).

Cuando la lista esté completa, ya se puede abrir la convocatoria.

## Parte E · Mantenimiento (todo gratis)

- **Pausa por inactividad:** el plan gratuito pausa el proyecto si pasa una semana sin uso. El archivo `.github/workflows/keepalive.yml` hace una consulta liviana cada lunes para evitarlo; en GitHub, pestaña *Actions*, tiene que figurar «Mantener activo Supabase». Si alguna vez se pausa, en el panel de Supabase hay un botón *Restore project* y los datos se conservan.
- **Copia de seguridad:** el plan gratuito no guarda copias descargables. Una vez al mes, en *Table Editor*, abrí las tablas `submissions`, `submission_authors` y `notes` y usá *Export → CSV*. Guardalos en la carpeta compartida del club.
- **Archivos huérfanos:** el espacio de archivos es de 1 GB. Cada tanto, en *Storage* → `envios`, borrá los de envíos ya archivados.
- **Spam:** la base ya limita a 5 envíos por mail por día y 30 por hora en total, y los archivos a 5 MB (solo PDF y DOCX). Si aun así hay abuso, en *Authentication* → *Attack Protection* se activa un captcha gratuito (Cloudflare Turnstile) y me pedís que lo conecte.
- **Dar de alta o de baja a alguien del equipo:** `insert into public.admins (email) values ('…');` o `delete from public.admins where email = '…';` en el *SQL Editor*.

### Límites del plan gratuito (para tener una idea)

500 MB de base, 1 GB de archivos, 5 GB de transferencia por mes y hasta 50.000 usuarios activos al mes. Para un club alcanza con mucho margen.

## Cómo está armado

| Archivo | Para qué |
|---|---|
| `supabase/schema.sql` | Tablas, reglas de seguridad y funciones. |
| `config.js` | URL y clave del proyecto. Vacío = el sitio queda como maqueta. |
| `backend.js` | Todo lo que habla con Supabase (`window.JR`). |
| `admin.js` | El panel del equipo (`#admin`). |
| `supabase/PRIVACIDAD.md` | Borrador de política de privacidad para revisar. |

**Flujo de un envío.** La persona envía → se guarda con un número de seguimiento (`JR-AAMMDD-XXXX`) → el equipo lo ve en `#admin` → cambia el estado, responde al autor y publica como nota → la nota aparece en el feed y en el número elegido.

**Anonimato.** Nombre y mail de quien envía viven en una tabla aparte que solo lee el equipo. Si elige anónimo, el nombre ni se guarda; el mail sí, para poder responderle. La nota publicada solo tiene el campo `autor`, que queda vacío (se muestra «Anónimo»).

**Texto de las notas.** En el panel, párrafos separados por una línea en blanco; una línea que empieza con `## ` es un intertítulo y con `> ` una cita destacada.

**Aviso de envíos nuevos.** Hoy no llega ningún mail cuando alguien envía: hay que mirar el panel. Se puede automatizar a pedido.
