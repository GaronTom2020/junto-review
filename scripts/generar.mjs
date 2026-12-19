// Genera, a partir de las notas publicadas en Supabase, lo que el sitio (hash-routed) no puede dar solo:
//   n/<id>/index.html  página liviana con título, resumen e imagen para la vista previa al compartir (WhatsApp, X, etc.) y para buscadores.
//                      Quien la abre en un navegador pasa enseguida a la lectura normal (#nota-<id>); la interfaz no cambia.
//   sitemap.xml, feed.xml (RSS) y robots.txt.
// Sin dependencias: solo Node 18+. Lee la URL y la clave PÚBLICAS de config.js (las mismas que usa el sitio).
// Uso: node scripts/generar.mjs   (variables opcionales: SITE_URL, OUT, REST_URL, REST_KEY)
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(process.env.OUT || ".");
const cfgSrc = fs.existsSync("config.js") ? fs.readFileSync("config.js", "utf8") : "";
const grab = (k) => (cfgSrc.match(new RegExp(k + '\\s*:\\s*"([^"]*)"')) || [])[1] || "";
const URL_BASE = (process.env.REST_URL || grab("supabaseUrl")).replace(/\/+$/, "");
const KEY = process.env.REST_KEY || grab("supabaseKey");
let SITE = process.env.SITE_URL || "";
if (!SITE && process.env.GITHUB_REPOSITORY) {
  const [owner, repo] = process.env.GITHUB_REPOSITORY.split("/");
  SITE = `https://${owner.toLowerCase()}.github.io/${repo}/`;
}
if (!SITE) { console.error("Falta SITE_URL (o GITHUB_REPOSITORY)."); process.exit(1); }
if (!SITE.endsWith("/")) SITE += "/";
if (!URL_BASE || !KEY) { console.log("config.js todavía no está completo: no hay nada que generar."); process.exit(0); }

const NOMBRE = "Junto · Círculo de Ciencias Políticas · UCEMA";
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const recorte = (s, n) => { s = String(s || "").replace(/\s+/g, " ").trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s; };

async function rest(q) {
  const r = await fetch(`${URL_BASE}/rest/v1/${q}`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
}
let notas;
try { notas = await rest("notes?select=*&publicada=eq.true&order=orden.asc.nullslast,publicada_en.desc"); }
catch { notas = await rest("notes?select=*&publicada=eq.true&order=publicada_en.desc"); }

// ---- texto de la nota (mismas marcas que el editor) a HTML simple
function fmt(h) {
  return h.replace(/\*\*([^\s*](?:[^*]*[^\s*])?)\*\*/g, "<strong>$1</strong>")
    .replace(/\+\+([^\s+](?:[^+]*[^\s+])?)\+\+/g, "<u>$1</u>")
    .replace(/~~([^\s~](?:[^~]*[^\s~])?)~~/g, "<s>$1</s>")
    .replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g, "<em>$1</em>")
    .replace(/(^|[\s(¿¡])_([^\s_](?:[^_]*[^\s_])?)_(?=$|[\s.,;:!?)])/g, "$1<em>$2</em>");
}
function inline(s) {
  const links = [];
  const h = esc(sinMarcas(s)).replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g, (m, t, u) => { links.push(`<a href="${u}" rel="noopener noreferrer">${fmt(t)}</a>`); return `\u0000${links.length - 1}\u0001`; });
  return fmt(h).replace(/\u0000(\d+)\u0001/g, (m, i) => links[+i]);
}
const sinMarcas = (s) => String(s).replace(/\[eq:([\w.-]+)\]/g, "($1)").replace(/\[\^[\w-]+\](?!:)/g, "").replace(/\\\$/g, "$");
function cuerpoHTML(t) {
  return String(t || "").replace(/\r/g, "").split(/\n{2,}/).map((c) => c.trim()).filter(Boolean).map((c) => {
    let m;
    if (/^@deco\s/.test(c)) return "";
    if (/^\$\$[\s\S]+\$\$(\s*\{[^}]*\})?$/.test(c)) return `<p>${esc(c.replace(/\s*\{[^}]*\}$/, "").replace(/^\$\$|\$\$$/g, "").trim())}</p>`;
    if (c.split("\n").every((l) => /^\[\^[\w-]+\]:/.test(l))) return `<ol>${c.split("\n").map((l) => `<li>${inline(l.replace(/^\[\^[\w-]+\]:\s*/, ""))}</li>`).join("")}</ol>`;
    if (c.split("\n").every((l) => /^\|.*\|?$/.test(l.trim()))) {
      const rows = c.split("\n").map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim())).filter((r) => !r.every((x) => /^:?-{2,}:?$/.test(x)));
      return `<table>${rows.map((r, i) => `<tr>${r.map((x) => `<${i ? "td" : "th"}>${inline(x)}</${i ? "td" : "th"}>`).join("")}</tr>`).join("")}</table>`;
    }
    if ((m = /^(#{2,5}) (.+)$/.exec(c))) return `<h${m[1].length}>${esc(m[2].trim())}</h${m[1].length}>`;
    if (/^> /.test(c)) return `<blockquote>${inline(c.replace(/^> ?/gm, "").replace(/\n/g, " ").trim())}</blockquote>`;
    const ls = c.split("\n");
    if (ls.every((l) => /^- /.test(l))) return `<ul>${ls.map((l) => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;
    if (ls.every((l) => /^\d+[.)] /.test(l))) return `<ol>${ls.map((l) => `<li>${inline(l.replace(/^\d+[.)] /, ""))}</li>`).join("")}</ol>`;
    if ((m = /^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)(?:[ \t]*\{[^}]*\})?$/.exec(c))) return `<figure><img src="${esc(m[2])}" alt="${esc(m[1])}"></figure>`;
    if ((m = /^@(?:video|tuit)\s+(https:\/\/\S+)$/.exec(c))) return `<p><a href="${esc(m[1])}" rel="noopener noreferrer">${esc(m[1])}</a></p>`;
    return `<p>${inline(c.replace(/\n/g, " "))}</p>`;
  }).join("\n");
}

const fechaLarga = (iso) => { try { return new Date(iso).toLocaleDateString("es-AR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }); } catch { return ""; } };
const imagenDe = (n) => (n.portada_img && /^https:\/\//.test(n.portada_img)) ? n.portada_img : SITE + "assets/img/og.png";

function pagina(n) {
  const url = `${SITE}n/${n.id}/`, desc = recorte(n.resumen || n.cuerpo, 200), img = imagenDe(n);
  const quien = n.autor ? n.autor : "Anónimo";
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(n.titulo)} · Junto</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(url)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${esc(NOMBRE)}">
<meta property="og:locale" content="es_AR">
<meta property="og:title" content="${esc(n.titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
<meta property="og:image" content="${esc(img)}">
${n.publicada_en ? `<meta property="article:published_time" content="${esc(n.publicada_en)}">\n` : ""}<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(n.titulo)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${esc(img)}">
<link rel="alternate" type="application/rss+xml" title="${esc(NOMBRE)}" href="${esc(SITE)}feed.xml">
<script>location.replace(${JSON.stringify(SITE + "#nota-" + n.id)});</script>
<style>body{margin:0;padding:2rem 1rem;background:#f2f0e7;color:#2a1f17;font:19px/1.7 Georgia,serif}article{max-width:42rem;margin:0 auto}h1{font-weight:400;line-height:1.1}a{color:#8a3d2b}img{max-width:100%;height:auto}</style>
</head>
<body>
<article>
<h1>${esc(n.titulo)}</h1>
<p><small>${esc(quien)}${n.publicada_en ? " · " + esc(fechaLarga(n.publicada_en)) : ""} · <a href="${esc(SITE)}#nota-${esc(n.id)}">Leer en Junto</a></small></p>
${n.resumen ? `<p><em>${esc(n.resumen)}</em></p>\n` : ""}${cuerpoHTML(n.cuerpo)}
</article>
</body>
</html>
`;
}

// ---- escribir
fs.rmSync(path.join(OUT, "n"), { recursive: true, force: true });
for (const n of notas) {
  if (!/^[a-z0-9-]+$/.test(n.id)) continue;
  const dir = path.join(OUT, "n", n.id);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "index.html"), pagina(n));
}

const fechaISO = (n) => (n.publicada_en || new Date().toISOString()).slice(0, 10);
const urls = [{ loc: SITE, mod: null }]
  .concat(notas.filter((n) => /^[a-z0-9-]+$/.test(n.id)).map((n) => ({ loc: `${SITE}n/${n.id}/`, mod: fechaISO(n) })));
fs.writeFileSync(path.join(OUT, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
  urls.map((u) => `  <url><loc>${esc(u.loc)}</loc>${u.mod ? `<lastmod>${u.mod}</lastmod>` : ""}</url>`).join("\n") + `\n</urlset>\n`);

const rfc = (iso) => new Date(iso || Date.now()).toUTCString();
fs.writeFileSync(path.join(OUT, "feed.xml"),
  `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">\n<channel>\n` +
  `<title>${esc(NOMBRE)}</title>\n<link>${esc(SITE)}</link>\n<description>Notas y artículos del Círculo de Ciencias Políticas de UCEMA.</description>\n<language>es-AR</language>\n` +
  `<atom:link href="${esc(SITE)}feed.xml" rel="self" type="application/rss+xml"/>\n` +
  notas.filter((n) => /^[a-z0-9-]+$/.test(n.id)).slice(0, 30).map((n) =>
    `<item>\n<title>${esc(n.titulo)}</title>\n<link>${esc(SITE + "n/" + n.id + "/")}</link>\n<guid isPermaLink="true">${esc(SITE + "n/" + n.id + "/")}</guid>\n` +
    `<pubDate>${rfc(n.publicada_en)}</pubDate>\n${n.autor ? `<dc:creator>${esc(n.autor)}</dc:creator>\n` : ""}<description>${esc(recorte(n.resumen || n.cuerpo, 400))}</description>\n</item>`
  ).join("\n") + `\n</channel>\n</rss>\n`);

fs.writeFileSync(path.join(OUT, "robots.txt"), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}sitemap.xml\n`);
console.log(`Listo: ${notas.length} nota(s) → n/<id>/, sitemap.xml, feed.xml y robots.txt en ${OUT}`);
