/* Junto Review · almacenamiento en Google Drive (Google Apps Script)
   Recibe archivos desde el sitio y los guarda en carpetas de Drive de la cuenta donde esté desplegado (la del club o la tuya).
   - Imágenes de notas: solo las puede subir el equipo. El sitio manda la sesión de Supabase y acá se verifica con is_admin().
     Quedan con «cualquiera con el enlace puede ver» para poder mostrarse en la revista.
   - Archivos de envíos (PDF o Word, hasta 5 MB): los puede subir cualquiera, con tope diario. Quedan PRIVADOS en la carpeta.
   Pasos en supabase/README.md, Parte H. Esta es una opción: sin ella, todo sigue yendo a Supabase.
   Propiedades del script (Configuración del proyecto → Propiedades del script):
     SUPABASE_URL  = https://xxxx.supabase.co          SUPABASE_KEY = la clave publishable (la misma de config.js)
   Las carpetas «Junto/imagenes» y «Junto/envios» se crean solas en Mi unidad. */

var MAX_BYTES = 5 * 1024 * 1024;
var TOPE_ENVIOS_DIA = 40;

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    var kind = d.kind === "imagen" ? "imagen" : d.kind === "envio" ? "envio" : "";
    if (!kind) return out({ ok: false, error: "tipo" });
    var bytes = Utilities.base64Decode(String(d.data || ""));
    if (!bytes.length || bytes.length > MAX_BYTES) return out({ ok: false, error: "tamano" });

    var mime = String(d.mime || "");
    if (kind === "imagen") {
      if (["image/jpeg", "image/png", "image/webp"].indexOf(mime) < 0) return out({ ok: false, error: "formato" });
      if (!esEquipo(String(d.token || ""))) return out({ ok: false, error: "no autorizado" });
    } else {
      var okMime = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
      if (okMime.indexOf(mime) < 0) return out({ ok: false, error: "formato" });
      if (!hayCupo()) return out({ ok: false, error: "tope diario" });
    }

    var nombre = String(d.name || "archivo").replace(/[^\w.\- ]+/g, "_").slice(0, 80);
    var carpeta = carpetaDe(kind === "imagen" ? "imagenes" : "envios");
    var f = carpeta.createFile(Utilities.newBlob(bytes, mime, Utilities.getUuid().slice(0, 8) + "-" + nombre));
    if (kind === "imagen") {
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      return out({ ok: true, id: f.getId(), url: "https://lh3.googleusercontent.com/d/" + f.getId() });
    }
    return out({ ok: true, id: f.getId() });
  } catch (err) {
    return out({ ok: false, error: "error" });
  }
}

/* Verifica con Supabase que la sesión sea de alguien del equipo (la función is_admin() mira el mail del token). */
function esEquipo(token) {
  if (!token) return false;
  var p = PropertiesService.getScriptProperties();
  var r = UrlFetchApp.fetch(p.getProperty("SUPABASE_URL") + "/rest/v1/rpc/is_admin", {
    method: "post", contentType: "application/json", payload: "{}", muteHttpExceptions: true,
    headers: { apikey: p.getProperty("SUPABASE_KEY"), Authorization: "Bearer " + token }
  });
  return r.getResponseCode() === 200 && r.getContentText().trim() === "true";
}

function hayCupo() {
  var p = PropertiesService.getScriptProperties();
  var hoy = Utilities.formatDate(new Date(), "America/Argentina/Buenos_Aires", "yyyyMMdd");
  var n = p.getProperty("DRIVE_DIA") === hoy ? parseInt(p.getProperty("DRIVE_N") || "0", 10) : 0;
  if (n >= TOPE_ENVIOS_DIA) return false;
  p.setProperty("DRIVE_DIA", hoy); p.setProperty("DRIVE_N", String(n + 1));
  return true;
}

function carpetaDe(sub) {
  var raiz = una(DriveApp.getRootFolder(), "Junto");
  return una(raiz, sub);
}
function una(padre, nombre) {
  var it = padre.getFoldersByName(nombre);
  return it.hasNext() ? it.next() : padre.createFolder(nombre);
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

/* ---------- Copia de seguridad (opcional) ----------
   Guarda en Drive (carpeta «Junto/copias») un JSON con las tablas de la base. Necesita la clave SERVICE_ROLE de Supabase
   en las propiedades del script como SUPABASE_SERVICE (secreta: nunca en config.js ni en GitHub).
   Programala con un activador: Activadores → Agregar → copiaDeSeguridad → Según el tiempo → Semanal. */
function copiaDeSeguridad() {
  var p = PropertiesService.getScriptProperties();
  var url = p.getProperty("SUPABASE_URL"), key = p.getProperty("SUPABASE_SERVICE");
  if (!url || !key) throw new Error("Faltan SUPABASE_URL y SUPABASE_SERVICE en las propiedades del script.");
  var tablas = ["notes", "issues", "submissions", "submission_authors", "subscribers", "site_settings", "admins", "favorites", "folders", "profiles", "note_reads", "note_likes"];
  var data = {};
  tablas.forEach(function (t) {
    var filas = [], desde = 0, paso = 1000;
    while (true) {
      var r = UrlFetchApp.fetch(url + "/rest/v1/" + t + "?select=*", {
        muteHttpExceptions: true,
        headers: { apikey: key, Authorization: "Bearer " + key, Range: desde + "-" + (desde + paso - 1) }
      });
      if (r.getResponseCode() >= 300) { filas = null; break; }
      var lote = JSON.parse(r.getContentText());
      filas = filas.concat(lote);
      if (lote.length < paso) break;
      desde += paso;
    }
    data[t] = filas;   /* null = la tabla no existe todavía */
  });
  var fecha = Utilities.formatDate(new Date(), "America/Argentina/Buenos_Aires", "yyyy-MM-dd");
  var carpeta = carpetaDe("copias");
  carpeta.createFile("junto-" + fecha + ".json", JSON.stringify(data), "application/json");
  /* conserva las últimas 12 copias */
  var archivos = [], it = carpeta.getFiles();
  while (it.hasNext()) archivos.push(it.next());
  archivos.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); });
  archivos.slice(12).forEach(function (f) { f.setTrashed(true); });
}
