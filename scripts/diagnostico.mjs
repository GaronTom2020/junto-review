#!/usr/bin/env node
/* Junto Review · diagnóstico del backend (Supabase). Sin dependencias.
   Uso:  node scripts/diagnostico.mjs
   Lee la URL y la clave PÚBLICAS de config.js y revisa, sin tocar nada, qué partes del esquema están instaladas
   y que las reglas de seguridad cierren lo que tienen que cerrar. No necesita ni usa claves secretas. */
import { readFileSync } from "node:fs";
const cfg = readFileSync(new URL("../config.js", import.meta.url), "utf8");
const URL_ = (/supabaseUrl:\s*"([^"]*)"/.exec(cfg) || [])[1], KEY = (/supabaseKey:\s*"([^"]*)"/.exec(cfg) || [])[1];
if (!URL_ || !KEY) { console.log("config.js no tiene URL y clave: el sitio corre en modo maqueta."); process.exit(0); }
const H = { apikey: KEY, Authorization: "Bearer " + KEY, "Content-Type": "application/json" };
let bad = 0;
const out = (ok, t, extra = "") => { if (!ok) bad++; console.log((ok ? "  OK   " : "  FALLA") + " " + t + (extra ? "  → " + extra : "")); };
async function call(path, opt = {}) {
  try { const r = await fetch(URL_ + path, { headers: H, ...opt }); let j = null; try { j = await r.json(); } catch {} return { s: r.status, j, h: r.headers }; }
  catch (e) { return { s: 0, j: null, err: e.message }; }
}
console.log("Proyecto:", URL_);
const ping = await call("/rest/v1/issues?select=vol&limit=1");
if (ping.s === 0) { console.log("\nNo se pudo conectar:", ping.err, "\n¿El proyecto está pausado (plan gratuito, 7 días sin uso)? Entrá a supabase.com/dashboard y tocá «Restore». ¿La URL de config.js es la correcta?"); process.exit(1); }
if (ping.s === 401 || ping.s === 403) { console.log("\nLa clave de config.js fue rechazada (" + ping.s + "). Copiá de nuevo la «publishable/anon key» en Settings → API."); process.exit(1); }

console.log("\n1. Tablas base (schema.sql)");
for (const t of ["issues", "notes", "site_settings", "subscribers"]) {
  const r = await call(`/rest/v1/${t}?select=*&limit=1`);
  out(r.s === 200 || (t === "subscribers" && r.s === 200), "tabla " + t, r.s === 404 ? "no existe: corré schema.sql" : r.s !== 200 ? "estado " + r.s : "");
}
const notes = await call("/rest/v1/notes?select=id,orden,portada_img&publicada=eq.true&limit=1");
out(notes.s === 200, "columnas de v7 (orden, portada_img)", notes.s !== 200 ? "corré v7-imagenes-orden.sql" : (notes.j.length ? "hay notas publicadas" : "todavía no hay notas publicadas"));

console.log("\n2. Cerrado al público (deben dar 0 filas o error de permiso)");
for (const t of ["submissions", "submission_authors", "subscribers", "admins", "favorites", "outbox"]) {
  const r = await call(`/rest/v1/${t}?select=*&limit=1`);
  const cerrado = r.s === 401 || r.s === 403 || (r.s === 200 && Array.isArray(r.j) && r.j.length === 0) || r.s === 404;
  out(cerrado, t + " no se filtra", r.s === 200 && r.j.length ? "¡DEVUELVE DATOS A CUALQUIERA! Revisá las políticas RLS" : r.s === 404 ? "(no existe; es normal si no corriste avisos.sql)" : "");
}

console.log("\n3. Funciones");
const fn = async (n, body) => { const r = await call("/rest/v1/rpc/" + n, { method: "POST", body: JSON.stringify(body) }); return r; };
let r = await fn("is_admin", {}); out(r.s === 200 && r.j === false, "is_admin() responde false para el público", r.s === 404 ? "no existe: corré schema.sql" : "");
r = await fn("track_status", { p_track: "JR-000000-XXXX", p_email: "nadie@example.com" }); out(r.s === 200 && Array.isArray(r.j) && !r.j.length, "track_status()", r.s === 404 ? "no existe" : "");
r = await fn("submit_piece", { p: {} }); out(r.s === 400 || r.s === 404 ? r.s === 400 : false, "submit_piece() rechaza datos vacíos (no se prueba un envío real)", r.s === 404 ? "no existe: corré schema.sql" : r.s === 200 ? "¡aceptó un envío vacío!" : "");

console.log("\n4. v13 · métricas, carpetas y usuarios (v13-metricas.sql)");
r = await fn("note_stats", {}); out(r.s === 200, "note_stats()", r.s === 404 ? "no instalada: corré v13-metricas.sql (la app funciona igual, sin métricas)" : "");
r = await fn("record_view", { p_note: "diagnostico-inexistente", p_viewer: "diagnostico-0000" }); out(r.s === 200 || r.s === 204, "record_view()", r.s === 404 ? "no instalada" : "");
for (const t of ["folders", "profiles", "note_reads", "note_likes"]) { const q = await call(`/rest/v1/${t}?select=*&limit=1`); out(q.s === 200 && Array.isArray(q.j) && q.j.length === 0, "tabla " + t + " cerrada y presente", q.s === 404 ? "no instalada" : ""); }
r = await fn("username_available", { p_name: "diagnostico_prueba" }); out(r.s === 200, "username_available()", r.s === 404 ? "no instalada" : "");

console.log("\n5. Archivos (buckets)");
const img = await fetch(URL_ + "/storage/v1/object/public/imagenes/__no_existe__.webp").catch(() => null);
out(!!img && (img.status === 400 || img.status === 404), "bucket público «imagenes» existe", img ? "estado " + img.status + (img.status === 404 || img.status === 400 ? "" : "") : "sin respuesta");
const env = await fetch(URL_ + "/storage/v1/object/public/envios/__no_existe__.pdf").catch(() => null);
out(!!env && env.status !== 200, "bucket «envios» no es público");

console.log("\n6. Autenticación");
const au = await call("/auth/v1/settings");
if (au.s === 200) {
  out(au.j.external && au.j.external.email === true, "ingreso por mail activado");
  out(!au.j.disable_signup, "registro de cuentas nuevas abierto (los lectores se anotan solos)");
  console.log("  (a mano) En Authentication → Email Templates → Magic Link, el cuerpo debe incluir {{ .Token }} para que funcione el ingreso con código dentro de la app instalada.");
} else out(false, "leer ajustes de auth", "estado " + au.s);

console.log(bad ? `\n${bad} cosa(s) para revisar.` : "\nTodo en orden.");
process.exit(bad ? 1 : 0);
