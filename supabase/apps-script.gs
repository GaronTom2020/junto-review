/* Junto Review · servicio de mails (Google Apps Script)
   Recibe un pedido de la base de datos y manda el mail desde la casilla donde esté desplegado (la del club).
   Pasos en supabase/README.md, Parte F. La clave SECRET se guarda en "Propiedades del script", no en este código. */

function doPost(e) {
  try {
    var d = JSON.parse(e.postData.contents);
    var secret = PropertiesService.getScriptProperties().getProperty("SECRET");
    if (!secret || d.secret !== secret) return salida("no autorizado");

    var para = String(d.to || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean);
    var okMail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!para.length || para.length > 5 || !para.every(function (x) { return okMail.test(x); })) return salida("destinatario invalido");

    /* tope diario de seguridad (Gmail permite unos 100 mails por día desde Apps Script) */
    var props = PropertiesService.getScriptProperties();
    var hoy = Utilities.formatDate(new Date(), "America/Argentina/Buenos_Aires", "yyyyMMdd");
    var n = props.getProperty("DIA") === hoy ? parseInt(props.getProperty("N") || "0", 10) : 0;
    if (n + para.length > 90) return salida("tope diario");
    props.setProperty("DIA", hoy);
    props.setProperty("N", String(n + para.length));

    GmailApp.sendEmail(para.join(","), String(d.subject || "Junto").slice(0, 200), String(d.body || "").slice(0, 10000), { name: "Junto" });
    return salida("ok");
  } catch (err) {
    return salida("error");
  }
}

function salida(t) { return ContentService.createTextOutput(t); }
