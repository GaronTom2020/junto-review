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
   - Asunto: `Tu código para ingresar a Junto`
   - Cuerpo (**tiene que incluir `{{ .Token }}`**: es el código que la gente escribe dentro de la app; sin eso el ingreso en la app instalada no funciona):
     ```html
     <p>Hola:</p>
     <p>Tu código para ingresar a Junto es:</p>
     <h2 style="letter-spacing:.2em">{{ .Token }}</h2>
     <p>Escribilo en la pantalla de ingreso. Sirve una sola vez y vence en una hora.</p>
     <p>También podés <a href="{{ .ConfirmationURL }}">ingresar con este enlace</a>, pero si se abre dentro de Gmail u otro navegador no te deja adentro de la app instalada: usá el código.</p>
     <p>Si no lo pediste vos, ignorá este mail.</p>
     <p>Círculo de Ciencias Políticas · UCEMA</p>
     ```
   - Por qué: en un celular, el enlace de un mail se abre en el navegador (o en el visor de Gmail), no en la app instalada, y la sesión queda ahí. El código se escribe dentro de la app y la sesión queda donde corresponde.

## Parte D · Probar todo antes de abrir (checklist)

Hacelo en el sitio publicado, con un mail distinto del del club para el rol de «autor».

- [ ] En *Enviar*, mandar una pieza de prueba (con un archivo PDF chico y otra con enlace). Aparece el número de seguimiento.
- [ ] En *Enviar* → «Consultar el estado» con ese número y mail: dice «Recibida».
- [ ] Ingresar a `…/#admin` con un mail del equipo: llega el mail con el enlace, se abre el panel y aparece el envío.
- [ ] Abrir el envío: se ve el contacto y el archivo; cambiar el estado; «Responder al autor» abre Gmail con el mensaje armado.
- [ ] «Publicar como nota», pegar un texto, elegir el número, marcar *Publicada*. En la portada aparece la nota y desaparece el cartel de maqueta.
- [ ] Desde un celular, ingresar como lector, *Guardar* una nota y ver «Tu cuenta».
- [ ] Con un mail ajeno al club, anotarse en «Recibí las novedades» (Parte F): llega el mail de confirmación, el enlace confirma, y la baja funciona.
- [ ] Revisar que los mails no caigan en spam (si caen, en Gmail marcá «No es spam» una vez).

Cuando la lista esté completa, ya se puede abrir la convocatoria.

## Parte E · Mantenimiento (todo gratis)

- **Pausa por inactividad:** el plan gratuito pausa el proyecto si pasa una semana sin uso. El archivo `.github/workflows/keepalive.yml` hace una consulta liviana cada lunes para evitarlo; en GitHub, pestaña *Actions*, tiene que figurar «Mantener activo Supabase». Si alguna vez se pausa, en el panel de Supabase hay un botón *Restore project* y los datos se conservan.
- **Copia de seguridad:** el plan gratuito no guarda copias descargables. Una vez al mes, en *Table Editor*, abrí las tablas `submissions`, `submission_authors` y `notes` y usá *Export → CSV*. Guardalos en la carpeta compartida del club.
- **Archivos huérfanos:** el espacio de archivos es de 1 GB. Cada tanto, en *Storage* → `envios`, borrá los de envíos ya archivados.
- **Spam:** la base ya limita a 5 envíos por mail por día y 30 por hora en total, y los archivos a 5 MB (solo PDF y DOCX). Si aun así hay abuso, en *Authentication* → *Attack Protection* se activa un captcha gratuito (Cloudflare Turnstile) y me pedís que lo conecte.
- **Dar de alta o de baja a alguien del equipo:** `insert into public.admins (email) values ('…');` o `delete from public.admins where email = '…';` en el *SQL Editor*.

## Parte F · Avisos y mails desde el panel (gratis, con el Gmail del club)

Con esto: (1) al equipo le llega un mail cuando entra una pieza nueva, y (2) el equipo puede mandar mails a los autores desde el panel, con plantillas. Los mails salen de la casilla del club y quedan en su carpeta *Enviados*. Es independiente de la Parte C (que es solo para los mails de ingreso).

**F1. Crear el servicio de mails (Google Apps Script).**
1. Entrá con el Gmail del club a **script.google.com** → *Proyecto nuevo*.
2. Borrá el código que trae y pegá todo el contenido de `supabase/apps-script.gs`. Guardá (ícono de disquete).
3. A la izquierda, el engranaje *Configuración del proyecto* → abajo, *Propiedades de la secuencia de comandos* → *Agregar propiedad*: nombre `SECRET`, valor una clave larga que inventes (30 letras y números al azar). **Copiala**, la vas a necesitar en F3.
4. Arriba a la derecha: *Implementar* → *Nueva implementación* → engranaje → *Aplicación web*. En *Ejecutar como* elegí **Yo**; en *Quién tiene acceso*, **Cualquier usuario**. *Implementar*.
5. Google pide autorizar. Si dice «Google no verificó esta app»: *Configuración avanzada* → *Ir a (nombre del proyecto)* → *Permitir*. Es tu propio script y solo puede mandar mails desde esa casilla.
6. Copiá la **URL de la aplicación web** (termina en `/exec`).

**F2. Instalar la parte de la base.** En Supabase → *SQL Editor* → *New query* → pegá todo `supabase/avisos.sql` → *Run*. Si dice que falta la extensión `pg_net`: *Database* → *Extensions* → activá `pg_net` y corré de nuevo.

**F3. Cargar los ajustes.** En *SQL Editor* corré esto, cambiando los valores (la clave tiene que ser idéntica a la de F1):
```sql
insert into public.settings (key, value) values
  ('mail_url',    'PEGAR-ACÁ-LA-URL-/exec'),
  ('mail_secret', 'PEGAR-ACÁ-LA-CLAVE'),
  ('aviso_a',     'mail-uno@gmail.com,mail-dos@gmail.com'),
  ('sitio',       'https://garontom2020.github.io/junto-review/')
on conflict (key) do update set value = excluded.value;
```
`aviso_a` son las casillas que reciben el aviso (hasta 5, separadas por coma).

**F3b. Estado real de los mails.** El panel muestra «Enviado» solo cuando el servicio de mails confirmó que salió, y «No salió (motivo)» si no (por ejemplo `no autorizado`: la clave `SECRET` del script y `mail_secret` no coinciden). Requiere haber corrido la versión actual de `avisos.sql`.

**F4. Probar.** Mandá una pieza de prueba desde *Enviar*: tiene que llegarle el aviso al equipo en un minuto (el aviso no trae nombre ni mail del autor, solo los datos de la pieza y el enlace al panel). Después, en `#admin`, abrí un envío, elegí una plantilla en «Enviar un mail al autor» y mandátelo a vos.

**Suscripciones (lectores sin cuenta).** Cualquiera puede leer todo sin ingresar. En la portada y al final del feed hay una caja «Recibí las novedades»: la persona deja su mail y recibe un mail para confirmar (doble confirmación, para que nadie anote a otro). Con la confirmación queda como suscriptor; cada mail de confirmación trae también el enlace de baja. Para que salga el mail de confirmación hace falta haber hecho esta Parte F; sin ella, la gente queda «pendiente» y no se entera.
- En el panel, pestaña **Suscriptores**: ves cuántos hay, copiás los mails confirmados, descargás un CSV o eliminás a alguien.
- Para avisar de un número nuevo: copiá los mails y pegalos en **CCO** de un mail desde Gmail. El sistema no manda boletines solo (Apps Script permite unos 100 mails por día, pocos para una lista grande; Gmail permite unos 500 por día).
- Anti-abuso: un mismo mail solo puede recibir una confirmación cada 10 minutos y hay un tope de 60 pedidos por hora.
- Si ya habías corrido `schema.sql` antes, **volvé a correrlo** (y `avisos.sql`): es seguro y agrega lo nuevo.

**Límites de los mails.** Desde Apps Script Gmail permite unos 100 mails por día; el sistema se frena solo en 90. Alcanza de sobra para un club. Si algún día cambiás el código del script, hay que volver a *Implementar* → *Administrar implementaciones* → editar → *Nueva versión*.

### Límites del plan gratuito (para tener una idea)

500 MB de base, 1 GB de archivos, 5 GB de transferencia por mes y hasta 50.000 usuarios activos al mes. Para un club alcanza con mucho margen.

## Parte G · Imágenes, videos y orden de las notas (v7)

Si ya tenías el proyecto andando, copiá el contenido de `supabase/v7-imagenes-orden.sql` en **SQL Editor → New query → Run** (se puede correr más de una vez). Agrega la imagen de portada de cada nota, el orden en el sitio y un bucket público `imagenes`. Hasta que lo corras, el sitio sigue funcionando igual y el panel te avisa qué falta cuando intentás guardar con imágenes u orden.

- **Imágenes:** en el panel, dentro de una nota, «Insertar imagen» o «Subir imagen de portada». Se achican en el navegador (máx. 1600 px, JPG) antes de subirse: unos 200 a 400 KB cada una, así que el 1 GB gratis rinde para miles. Solo el equipo puede subir.
- **Videos:** no se suben. Pegás un enlace de YouTube o Vimeo con «Insertar video» y la nota lo incrusta.
- **Orden:** en la pestaña Notas, Subir / Bajar / Poner en portada. La primera es la tapa. Las notas nuevas publicadas entran primero.
- **Números:** al crear o editar un número, tildás las notas que lo componen.

## Parte H · Modo de muestra y tuits (v9)

Corré `supabase/v9-muestra.sql` en **SQL Editor → New query → Run** (se puede repetir). Después, en el panel (`#admin`) hay una pestaña **Ajustes** con el interruptor del **modo de muestra**:

- **Encendido** (por defecto): si no hay notas publicadas se ven las de ejemplo, y los textos entre corchetes se ven como recordatorio.
- **Apagado**: el sitio muestra solo lo publicado. Se ocultan los placeholders, los bloques de ejemplo y la cita bibliográfica (hasta que haya nombre de revista). Sin notas, la portada dice que todavía no hay.

Para incrustar un tuit en una nota: «Insertar tuit» en el editor, o una línea `@tuit https://x.com/usuario/status/123…`. Carga el contenido desde X (un tercero), con la opción de no rastreo activada.

## Parte I · Enlaces para compartir, RSS, perfil de autor, aviso a suscriptores e importar Word (v10)

No hace falta SQL nuevo si ya corriste `v9-muestra.sql` (las biografías usan la misma tabla de ajustes).

**Enlaces con vista previa (WhatsApp, X, buscadores) y RSS.** Un robot de GitHub (`.github/workflows/paginas.yml`) lee las notas publicadas y genera, cada 30 minutos, una página liviana por nota en `n/<id>/`, más `sitemap.xml`, `feed.xml` y `robots.txt`. Esas páginas tienen el título, el resumen y la imagen para la vista previa; quien las abre en un navegador pasa enseguida a la lectura normal, así que la interfaz no cambia. El botón **Compartir** de cada nota copia ese enlace (o abre el menú de compartir del celular). Si una nota es tan nueva que su página todavía no existe, `404.html` igual lleva a la lectura.
1. Después de subir el v10, abrí en GitHub la pestaña **Actions → Páginas para compartir → Run workflow** para generarlas ya, sin esperar.
2. Si falla con un error de permisos: **Settings → Actions → General → Workflow permissions → Read and write permissions**.
3. La imagen de vista previa por defecto es `assets/img/og.png`. La URL absoluta de la portada (en `index.html`, `og:image`) apunta a `https://garontom2020.github.io/junto-review/`: si el sitio cambia de dirección, hay que actualizarla.

**RSS** es un formato para que otras personas y programas sigan la revista (con una app lectora) sin tener que entrar al sitio: la dirección es `…/feed.xml`.

**Perfil de autor/a.** Al tocar el nombre en la firma de una nota se abre `#autor/<nombre>` con todas sus notas. En el panel, **Ajustes → Biografías de autores**, podés sumar una biografía corta.

**Aviso a suscriptores.** En el panel: **Números →** elegí el número **→ Avisar a los suscriptores**. Manda un mail personal a cada suscriptor confirmado, con su propio enlace de baja, desde la casilla del club (requiere la Parte F). Gmail permite unos 100 por día: se manda de a 80 y, al volver a tocar el botón, sigue con quienes faltan. No es automático a propósito: así nadie manda un aviso masivo sin querer.

**Importar un Word.** En el editor de una nota: **Importar desde Word** (o **Importar el Word del envío** si la pieza vino con un .docx). Convierte títulos, negrita, cursiva, subrayado, enlaces, listas, citas e imágenes. Usa la librería mammoth.js (`assets/vendor/`, BSD-2), que se carga solo en el panel. Los PDF no se convierten solos.

**Política de privacidad.** Es una página del sitio (`#privacidad`), con un texto estándar basado en la Ley 25.326. Completá `[EMAIL]` y `[FECHA]` en `index.html` y pedí que la revise la universidad. Reemplaza al borrador `supabase/PRIVACIDAD.md`.

## Parte J · Carpetas, usuarios, lecturas, me gusta y resumen semanal (v13)

1. Supabase → *SQL Editor* → pegá `supabase/v13-metricas.sql` → *Run*. Se puede correr varias veces.
2. Qué instala: carpetas para las notas guardadas, nombres de usuario, lecturas completas por cuenta, visitas anónimas por nota, me gusta (requieren cuenta) y funciones para el resumen del equipo.
3. *Resumen semanal por mail:* necesita haber corrido `avisos.sql` (Parte F) y tener cargado el ajuste `aviso_a`. Para el envío automático de los lunes (9:00 de Argentina) activá **pg_cron** en *Database → Extensions* y volvé a correr `v13-metricas.sql`. Sin pg_cron, el botón «Mandarme este resumen por mail» de *Panel → Métricas* funciona igual.
4. Cómo se cuenta (para que sea difícil inflar los números):
   - **Lectores:** un aparato cuenta una vez por nota y por día (identificador al azar guardado en el aparato, sin datos personales).
   - **Leída completa (solo con cuenta):** el servidor la acepta si pasó al menos el 35 % del tiempo de lectura estimado desde que se abrió la nota (tope 10 min). Llamar a la API sin leer no suma.
   - **Minutos leídos:** suma de los minutos estimados de las notas completadas, no tiempo en pantalla.
   - **Me gusta:** uno por cuenta y nota.
5. El resumen trae: lectores con más notas leídas, lectores con más minutos, colaboradores con más notas publicadas (total) y colaboradores más leídos del período, más las 5 notas más leídas.

## Parte K · Almacenamiento externo y copias de seguridad

Lo que más pesa en el almacenamiento son las imágenes de las notas (el sitio ya las achica a unos 200 KB) y los archivos de los envíos (tope 5 MB). El texto de las notas casi no pesa. Con el plan gratuito (1 GB de archivos, 500 MB de base) alcanza para miles de imágenes. Los riesgos reales son otros: que el plan gratuito **pause** el proyecto tras 7 días sin uso (ya lo evita `keepalive.yml`) y que **no haya copias**. Por eso hay dos opciones, ambas opcionales y gratuitas con tu Drive:

**1. Archivos en Google Drive (en lugar del bucket de Supabase)**
1. Entrá con la cuenta de Google cuyo Drive querés usar → script.google.com → *Nuevo proyecto* → pegá `supabase/drive.gs`.
2. *Configuración del proyecto → Propiedades del script*: agregá `SUPABASE_URL` (la de config.js) y `SUPABASE_KEY` (la clave publishable de config.js).
3. *Implementar → Nueva implementación → Aplicación web*: ejecutar como **Yo**, acceso **Cualquier persona**. Autorizá los permisos de Drive y copiá la URL que termina en `/exec`.
4. En `config.js` agregá `driveUrl:"…/exec"` (coma después de supabaseKey). Si Drive falla, el sitio sigue usando Supabase solo.
5. Las imágenes suben a `Junto/imagenes` (visibles con el enlace) y los envíos a `Junto/envios` (privados). Los envíos quedan como `drive:<id>` y el panel abre el archivo en Drive.
6. Límites: imágenes solo del equipo (se verifica la sesión con `is_admin()`); envíos hasta 5 MB, PDF o Word, 40 por día. No está probado contra un Drive real.

**2. Copia de seguridad semanal a Drive**
1. En el mismo proyecto de Apps Script agregá la propiedad `SUPABASE_SERVICE` con la clave **service_role** (Supabase → Settings → API). Es secreta: solo va en Propiedades del script, nunca en `config.js` ni en GitHub.
2. *Activadores → Agregar activador*: función `copiaDeSeguridad`, según el tiempo, semanal. Guarda `Junto/copias/junto-AAAA-MM-DD.json` y conserva las últimas 12.
3. Para restaurar: el JSON tiene una lista de filas por tabla; se importa por la API o por el SQL Editor.

Si algún día el almacenamiento de Supabase no alcanza: Cloudflare R2 (10 GB gratis, sin cobro de salida) es la alternativa sin costo más sólida; haría falta un adaptador parecido a `drive.gs`.

## Diagnóstico del backend

Con Node instalado (sin dependencias), desde la carpeta del proyecto:
```bash
node scripts/diagnostico.mjs
```
Revisa que el proyecto esté activo, que estén las tablas y funciones de cada versión, que lo privado no se filtre al público y que el ingreso por mail esté activado. No usa claves secretas ni escribe datos.

## Cómo está armado

| Archivo | Para qué |
|---|---|
| `supabase/schema.sql` | Tablas, reglas de seguridad y funciones. |
| `config.js` | URL y clave del proyecto. Vacío = el sitio queda como maqueta. |
| `backend.js` | Todo lo que habla con Supabase (`window.JR`). |
| `admin.js` | El panel del equipo (`#admin`). |
| `supabase/avisos.sql` | Aviso de envío nuevo y mails desde el panel (Parte F). |
| `supabase/apps-script.gs` | El servicio que manda los mails desde el Gmail del club. |
| `supabase/PRIVACIDAD.md` | Borrador de política de privacidad para revisar. |

**Flujo de un envío.** La persona envía → se guarda con un número de seguimiento (`JR-AAMMDD-XXXX`) → el equipo lo ve en `#admin` → cambia el estado, responde al autor y publica como nota → la nota aparece en el feed y en el número elegido.

**Anonimato.** Nombre y mail de quien envía viven en una tabla aparte que solo lee el equipo. Si elige anónimo, el nombre ni se guarda; el mail sí, para poder responderle. La nota publicada solo tiene el campo `autor`, que queda vacío (se muestra «Anónimo»).

**Texto de las notas.** En el panel, párrafos separados por una línea en blanco; una línea que empieza con `## ` es un intertítulo y con `> ` una cita destacada.

**Qué puede hacer el equipo en el panel.** Ver y gestionar envíos (estado, notas internas), publicar, crear, editar y eliminar notas, crear, editar y eliminar números, eliminar envíos (con su archivo) y mandar mails con plantillas. Todo lo destructivo pide confirmación y no se puede deshacer.

## Limitaciones actuales (para tenerlas claras)

**Sin probar:** todo el backend se probó contra un Supabase simulado y, las reglas de la base, contra Postgres real; no contra un proyecto Supabase real ni contra Apps Script. Es probable que aparezcan ajustes menores al conectarlo.

**Del plan gratuito:** el proyecto se pausa si pasa una semana sin uso (el workflow semanal lo evita); no hay copias de seguridad automáticas; 500 MB de base y 1 GB de archivos; unos 100 mails por día desde Apps Script y unos 500 por día para los mails de ingreso (Gmail).

**De contenido y edición:**
- Las notas son texto plano: párrafos, intertítulos (`## `) y citas (`> `). No hay negritas, enlaces dentro del texto, imágenes ni notas al pie.
- El texto de un envío adjunto (DOCX/PDF) hay que copiarlo a mano al editor: no se convierte solo.
- No hay historial de versiones ni se puede deshacer un borrado.
- El PDF de cada número sale del botón «Guardar como PDF» del navegador, no de un archivo generado.
- El nombre de la revista, el logo oficial en SVG y el contenido real del número cero siguen pendientes.

**De permisos y control:** todas las personas del equipo tienen los mismos permisos (cualquiera puede borrar); no hay registro de quién cambió qué, salvo los mails enviados.

**De alcance público:**
- Las direcciones del sitio llevan `#` (por ejemplo `#nota-…`). Google no las indexa bien y, al compartir un enlace por WhatsApp o redes, no aparece una vista previa con el título. Para una revista pública es la limitación más importante; arreglarla exige cambiar el esquema de direcciones y generar una página por nota.
- El feed y el buscador cargan todas las notas de una vez: andan bien hasta unos cientos.
- No hay comentarios ni seguimiento de autores o temas. Los boletines a suscriptores se mandan a mano (copiando los mails al CCO de Gmail); no hay envío masivo automático.
- No hay captcha: solo los topes de envíos y de tamaño de archivo.
- La accesibilidad se revisó con teclado y contraste, no con lector de pantalla, y las pruebas se hicieron solo en Chromium.
- La publicación de cambios al sitio es manual (GitHub Desktop).

## Parte L: eficiencia (v16)

Corré `supabase/v16-eficiencia.sql` una vez en el SQL Editor (después de `v13-metricas.sql`). Qué hace:

- Agrega índices y contadores por nota (`note_counts`): el número de lectores y de me gusta deja de calcularse contando todas las visitas cada vez que alguien abre el sitio.
- `record_view()` ya no cuenta todas las visitas del día en cada visita.
- Limpieza semanal programada (`purge_old()`, con pg_cron si está disponible): borra visitas de más de 120 días (los contadores se conservan), el registro de pedidos de mail de más de 2 días y los mails del panel de más de 180 días. Si pg_cron no está, podés correr `select public.purge_old();` a mano de vez en cuando.

Del lado del sitio, sin tocar nada más:

- La portada ya no baja el texto de todas las notas: baja solo los datos de cada una, y el texto se pide al abrirla (y el de la siguiente, de antemano).
- Se guarda una copia en el aparato. Cada visita pregunta solo por la marca de versión (`v` en `site_settings`, que el panel actualiza al publicar o cambiar algo); si no cambió, no se vuelven a pedir las notas (como máximo se refresca cada 30 minutos).
- Las cifras de lectores y me gusta se piden una vez cada 10 minutos por sesión, y cada nota se anota como visita una sola vez por día y por aparato.
