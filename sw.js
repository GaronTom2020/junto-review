/* Junto · service worker. Hace que la app abra rápido (y sin pantalla blanca) aunque la conexión sea lenta.
   - Páginas, scripts y estilos: primero la red (si tarda más de 3 s, lo guardado), para que un cambio publicado se vea enseguida.
   - Imágenes, fuentes y librerías: primero lo guardado.
   - Supabase, mails y todo lo de otros dominios: no se toca. Para forzar una actualización, subí VERSION. */
var VERSION="jr-v20",SHELL=["./","index.html","styles.css","app.js","backend.js","editor.js","admin.js","chequeos.js","lienzo.js","config.js","manifest.webmanifest","assets/img/j-tinta.webp","assets/img/logotipo-tinta.webp","assets/img/icon-192.png"];
var CDN=/^https:\/\/(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)\//;
self.addEventListener("install",function(e){
 e.waitUntil(caches.open(VERSION).then(function(c){return Promise.all(SHELL.map(function(u){return c.add(new Request(u,{cache:"reload"})).catch(function(){})}))}).then(function(){return self.skipWaiting()}));
});
self.addEventListener("activate",function(e){
 e.waitUntil(caches.keys().then(function(ks){return Promise.all(ks.filter(function(k){return k!==VERSION}).map(function(k){return caches.delete(k)}))}).then(function(){return self.clients.claim()}));
});
function put(req,res){if(res&&(res.ok||res.type==="opaque")){var cp=res.clone();caches.open(VERSION).then(function(c){c.put(req,cp)})}return res}
function netFirst(req,ms){
 return new Promise(function(ok){
  var done=false,t=setTimeout(function(){caches.match(req).then(function(m){if(m&&!done){done=true;ok(m)}})},ms);
  /* se revalida siempre con el servidor: si no, la copia del navegador puede mezclar archivos viejos y nuevos */
  fetch(req.mode==="navigate"?req:new Request(req,{cache:"no-cache"})).then(function(r){clearTimeout(t);if(!done){done=true;ok(put(req,r))}else put(req,r)},function(){clearTimeout(t);caches.match(req).then(function(m){if(!done){done=true;ok(m||Response.error())}})});
 });
}
function cacheFirst(req){return caches.match(req).then(function(m){return m||fetch(req).then(function(r){return put(req,r)})})}
self.addEventListener("fetch",function(e){
 var r=e.request;if(r.method!=="GET")return;
 var u=new URL(r.url);
 if(u.origin!==location.origin){if(CDN.test(r.url))e.respondWith(cacheFirst(r));return}
 var p=u.pathname;
 if(/\/(n\/|sitemap\.xml|feed\.xml|robots\.txt)/.test(p))return;            /* páginas generadas: siempre de la red */
 if(r.mode==="navigate"||/\.(html|js|css|json|webmanifest)$/.test(p)||/\/$/.test(p))e.respondWith(netFirst(r,3000));
 else e.respondWith(cacheFirst(r));
});
