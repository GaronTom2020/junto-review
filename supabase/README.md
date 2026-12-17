# Backend de Junto Review (Supabase)

Con esto el sitio guarda los envíos, tiene un panel para el equipo, y los lectores pueden ingresar y guardar notas.
Mientras `config.js` esté vacío, el sitio sigue funcionando como maqueta (notas de `data/notes.json`, envíos por FormSubmit).

Costo: el plan gratuito de Supabase alcanza de sobra para un club. Dos cosas a saber del plan gratuito: el proyecto **se pausa si pasa una semana sin uso** (se reactiva con un clic) y el servicio de mails que trae por defecto **manda muy pocos mails por hora** (ver el paso 6).

## Puesta en marcha (unos 15 minutos)

1. **Crear el proyecto.** Entrá a supabase.com, creá una cuenta con el mail del club y un proyecto nuevo (región: São Paulo). Guardá la contraseña de la base donde guardes las del club.
2. **Crear las tablas.** Menú *SQL Editor* → *New query* → pegá todo el contenido de `supabase/schema.sql` → *Run*. Se puede correr más de una vez sin romper nada.
3. **Conectar el sitio.** Menú *Project Settings* → *API*. Copiá *Project URL* y la clave *anon public* y pegalas en `config.js` (`supabaseUrl` y `supabaseKey`). Esa clave es pública por diseño: lo que protege los datos son las reglas del paso 2.
4. **Decirle a Supabase dónde vive el sitio.** *Authentication* → *URL Configuration*: en *Site URL* poné `https://garontom2020.github.io/junto-review/` y agregá la misma dirección en *Redirect URLs*. Sin esto el enlace del mail no vuelve al sitio.
5. **Darle permisos al equipo.** En *SQL Editor* corré, con los mails de cada persona del equipo (los mismos con los que van a ingresar):
   ```sql
   insert into public.admins (email) values ('mail-del-club@gmail.com');
   ```
6. **Mails de ingreso.** *Authentication* → *Emails* → *SMTP Settings*. El servicio por defecto manda solo unos pocos mails por hora: sirve para probar, no para abrir al público. Antes de lanzar, configurá un SMTP propio (por ejemplo una cuenta de Gmail del club con contraseña de aplicación, o un servicio como Resend).
7. **Publicar los cambios** (commit de `config.js`) y probar: enviá una pieza desde *Enviar*, entrá a `#admin` con un mail del equipo y fijate que aparezca.

## Qué hace cada parte

| Archivo | Para qué |
|---|---|
| `supabase/schema.sql` | Tablas, reglas de seguridad y funciones. |
| `config.js` | URL y clave del proyecto. |
| `backend.js` | Todo lo que habla con Supabase (`window.JR`). |
| `admin.js` | El panel del equipo (`#admin`). |

**Flujo de un envío.** La persona envía → se guarda con un número de seguimiento (`JR-AAMMDD-XXXX`) → el equipo lo ve en `#admin` → cambia el estado, responde al autor (se abre Gmail con el mensaje armado) y publica como nota → la nota aparece en el feed y en el número elegido. El autor puede consultar el estado en *Enviar* con su número y su mail.

**Anonimato.** Nombre y mail de quien envía viven en una tabla aparte (`submission_authors`) que solo lee el equipo. Si elige anónimo, el nombre ni se guarda; el mail sí, para poder responderle. La nota publicada solo tiene el campo `autor`, que queda vacío (se muestra "Anónimo").

**Texto de las notas.** En el panel, párrafos separados por una línea en blanco; una línea que empieza con `## ` es un intertítulo y con `> ` una cita destacada.

## Límites y cosas a decidir

- **Avisos de envíos nuevos:** hoy no llega ningún mail cuando alguien envía; hay que mirar el panel. Se puede agregar un aviso automático con una función de Supabase (a pedido).
- **Archivos adjuntos:** hasta 10 MB, solo PDF y DOCX, en un espacio privado; el equipo los abre con un enlace que dura 10 minutos.
- **Spam:** el formulario tiene un campo trampa y la base valida largos y formato, pero no limita cuántos envíos hace una misma persona. Si aparece spam, se agrega un captcha.
- **Datos personales:** el club pasa a guardar mails de autores y lectores. Conviene definir una política de privacidad antes de abrir la convocatoria.
- **Cuentas de lectores:** hoy permiten guardar notas y ordenar el feed según lo guardado. No se registra qué lee cada persona. Seguir autores o temas y recomendaciones quedan para cuando haya más notas.
