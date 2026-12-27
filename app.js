/* Junto Review · comportamiento
   Datos en data/notes.json. Rutas por hash: #portada, #feed, #nota-<id>, #numeros, #numero-<vol>-<n>,
   #proceso, #enviar, #nosotros y #responder/<token> (solo administración). */
(function(){
"use strict";

/* ---------- Utilidades ---------- */
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var html=document.documentElement,reduce=matchMedia("(prefers-reduced-motion: reduce)");
var MAIL_CLUB="clubrotterdamucema@gmail.com";
var LV=["","Abierto","Editado","Simple ciego"];
var C_LIGHT=["#8a3d2b","#8a6222","#3f6b5c"],C_DARK=["#d9876f","#d9ac5e","#8fbfa9"];
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function norm(s){return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()}
function sr(t){var e=$("#sr");e.textContent="";setTimeout(function(){e.textContent=t},30)}
function ph(t){return /^\[.*\]$/.test(t)?'<span class="ph">'+esc(t)+'</span>':esc(t)}
function fechaNota(n){
 if(n&&n.pub){try{return esc(new Date(n.pub).toLocaleDateString("es-AR",{day:"numeric",month:"long",year:"numeric"}))}catch(e){}}
 return ph("[FECHA]");
}
var ARROW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
function meter(n,dark){
 var c=dark?C_DARK:C_LIGHT,h='<svg class="m" viewBox="0 0 18 16" aria-hidden="true">';
 for(var i=0;i<3;i++){h+= i<n ? '<rect x="'+(i*7)+'" y="1" width="4" height="14" rx="1" fill="'+c[i]+'"/>' : '<rect x="'+(i*7+.5)+'" y="1.5" width="3" height="13" rx="1" fill="none" stroke="currentColor" stroke-opacity=".55"/>';}
 return h+'</svg>';
}
function hydrate(root){$$("[data-meter]",root).forEach(function(el){var k=el.closest(".ct");el.innerHTML=meter(+el.dataset.meter,k?k.classList.contains("tono-dark"):!!el.dataset.dark||!!el.closest(".tono-dark"));el.style.display="inline-flex"});$$(".car",root).forEach(setupCar)}
/* carrusel: puntos y/o flechas en lugar de la barra de desplazamiento */
function setupCar(c){
 if(c.dataset.on)return;c.dataset.on="1";
 var rail=$(".rail-h",c),dots=$(".car-dots",c),prev=$(".car-prev",c),next=$(".car-next",c);
 function max(){return rail.scrollWidth-rail.clientWidth}
 function pages(){return max()>2?Math.ceil(max()/rail.clientWidth-.02)+1:1}
 function go(i){rail.scrollTo({left:Math.min(max(),i*rail.clientWidth),behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})}
 function at(){var n=pages();return rail.scrollLeft>=max()-4?n-1:Math.min(n-1,Math.round(rail.scrollLeft/(rail.clientWidth||1)))}
 function paint(){
  var n=pages(),i=at();c.classList.toggle("car-static",n<2);
  if(dots.children.length!==n){var h="";for(var k=0;k<n;k++)h+='<button type="button" aria-label="Página '+(k+1)+' de '+n+'"></button>';dots.innerHTML=h}
  [].forEach.call(dots.children,function(d,k){d.setAttribute("aria-current",String(k===i))});
  }
 /* sin fin: pasando la última se vuelve a la primera (y al revés), con un fundido para no rebobinar todo */
 function wrapTo(x){rail.classList.add("car-fade");setTimeout(function(){rail.scrollTo({left:x,behavior:"instant"});rail.classList.remove("car-fade")},180)}
 function step(d){
  if(d>0&&rail.scrollLeft>=max()-4)return wrapTo(0);
  if(d<0&&rail.scrollLeft<=4)return wrapTo(max());
  go(d>0?Math.floor(rail.scrollLeft/(rail.clientWidth||1)+.02)+1:Math.ceil(rail.scrollLeft/(rail.clientWidth||1)-.02)-1);
 }
 prev.addEventListener("click",function(){step(-1)});
 next.addEventListener("click",function(){step(1)});
 var tx=0,ty=0,edge=0;
 rail.addEventListener("touchstart",function(e){var t=e.touches[0];tx=t.clientX;ty=t.clientY;edge=max()<3?0:rail.scrollLeft>=max()-4?1:rail.scrollLeft<=4?-1:0},{passive:true});
 rail.addEventListener("touchend",function(e){var t=e.changedTouches[0],dx=t.clientX-tx;if(!edge||Math.abs(dx)<45||Math.abs(dx)<Math.abs(t.clientY-ty))return;if(edge===1&&dx<0)wrapTo(0);else if(edge===-1&&dx>0)wrapTo(max())},{passive:true});
 dots.addEventListener("click",function(e){var i=[].indexOf.call(dots.children,e.target.closest("button"));if(i>=0)go(i)});
 rail.addEventListener("scroll",paint,{passive:true});
 if(window.ResizeObserver)new ResizeObserver(paint).observe(rail);else paint();
}
function copyText(txt,done,fail){try{navigator.clipboard.writeText(txt).then(done,fail)}catch(e){fail()}}

/* encuadre de las imágenes: se guarda en la propia dirección (#enc=x,y o #enc=x,y,entera), que el servidor ignora */
function framing(img){
 var m=/#enc=(\d{1,3}),(\d{1,3})(,entera)?$/.exec(img.getAttribute("src")||"");
 if(m){img.style.objectPosition=m[1]+"% "+m[2]+"%";img.style.objectFit=m[3]?"contain":"";img.dataset.enc="1"}
 else if(img.dataset.enc){img.style.objectPosition=img.style.objectFit="";delete img.dataset.enc}
}
document.addEventListener("load",function(e){if(e.target&&e.target.tagName==="IMG")framing(e.target)},true);

/* ---------- Dispositivo: la página se configura según el aparato ---------- */
function detect(){
 var w=innerWidth,touch=matchMedia("(pointer: coarse)").matches||matchMedia("(hover: none)").matches;
 var mobile=w<820||(touch&&w<1100);
 var d=mobile?"mobile":"desktop",i=touch?"touch":"mouse";
 if(html.dataset.device!==d){html.dataset.device=d;closeMenu();closeSearch()}
 html.dataset.input=i;
}
var rz;addEventListener("resize",function(){clearTimeout(rz);rz=setTimeout(detect,120)});
addEventListener("orientationchange",function(){setTimeout(detect,200)});

/* ---------- Datos ---------- */
var NOTES=[],VOLS=[],issueOf={};
function byId(id){return NOTES.filter(function(n){return n.id===id})[0]}
function lineCls(n){return n.linea==="Periodismo"?"line-p":"line-a"}
/* filtro por fecha de publicación: últimos N días y/o entre dos fechas (AAAA-MM-DD); las notas sin fecha quedan afuera */
function dateOk(n,pd,d1,d2){
 if(!pd&&!d1&&!d2)return true;if(!n.pub)return false;
 var t=new Date(n.pub);if(isNaN(t))return false;
 if(pd&&Date.now()-t.getTime()>pd*864e5)return false;
 var day=t.toLocaleDateString("sv");return !(d1&&day<d1)&&!(d2&&day>d2);
}
function fechaCorta(n){if(!n.pub)return "";var t=new Date(n.pub);return isNaN(t)?"":t.toLocaleDateString("es-AR",{day:"numeric",month:"short",year:"numeric"})}
function cvDate(v){return /^\d{4}-\d{2}-\d{2}$/.test(v||"")?v:""}
function authorHTML(n,link){
 if(!n.autor)return '<span class="anon">Anónimo</span>';
 var inner=/^\[/.test(n.autor)?ph(n.autor):esc(n.autor);
 return link&&!/^\[/.test(n.autor)?'<a href="#autor/'+encodeURIComponent(n.autor)+'">'+inner+'</a>':inner;
}
function authorPlain(n){return n.autor||"Anónimo"}
function issueTag(n){var i=issueOf[n.id];return i?"Vol. "+i.vol+" · N.º "+i.n:""}

var DEMO=true,MUESTRA=true,BIOS={},FAV={},JRX=window.JR||{enabled:false,on:function(){}};
/* equipo de la revista: el panel (Ajustes) lo guarda en site_settings['equipo']; sin eso, esta lista (la misma que trae index.html) */
var EQUIPO_BASE=[{rol:"Editora en jefe",nombre:"Denisse Cabaud"},{rol:"Comité de revisores",nombre:"[NOMBRES]"},{rol:"Responsable del sitio web",nombre:"Tomas Garona",email:"tgarona@juntoucema.com.ar"}],EQUIPO=EQUIPO_BASE;
function parseTeam(t){try{var l=JSON.parse(t||"null");if(Array.isArray(l))return l.filter(function(x){return x&&x.rol&&x.nombre})}catch(e){}return EQUIPO_BASE}
function teamRows(mail){
 /* quienes comparten función van juntos bajo una sola etiqueta, en el orden en que se cargaron */
 var g=[],by={};
 EQUIPO.forEach(function(x){var k="·"+x.rol.trim().toLowerCase(),nm=/^\[.*\]$/.test(x.nombre)?'<span class="ph">'+esc(x.nombre)+'</span>':esc(x.nombre);
  if(!by[k]){by[k]={rol:x.rol,dd:[]};g.push(by[k])}
  by[k].dd.push(nm+(mail&&x.email?' · <a href="mailto:'+esc(x.email)+'">'+esc(x.email)+'</a>':''))});
 return g.map(function(r){return '<div><dt>'+esc(r.rol)+'</dt>'+r.dd.map(function(d){return '<dd>'+d+'</dd>'}).join("")+'</div>'}).join("");
}
function paintTeam(){var dl=$("#equipo-list");if(dl)dl.innerHTML=teamRows(true)}
window.JR_TEAM={get:function(){return EQUIPO},set:function(l){EQUIPO=l;paintTeam()}};
var LIKED={},STATS={},READ={},VIEWED={},LASTVISIT=0,FEEDSORT="vos";
try{READ=JSON.parse(localStorage.getItem("jr-read")||"{}")||{};LASTVISIT=+localStorage.getItem("jr-last")||0;localStorage.setItem("jr-last",String(Date.now()))}catch(e){}
function byName(a,b){return a.nombre.localeCompare(b.nombre,"es")}
function isNew(n){return !!(LASTVISIT&&n.pub&&!READ[n.id]&&new Date(n.pub).getTime()>LASTVISIT)}
function sv(n,k){return STATS[n.id]?STATS[n.id][k]||0:0}

/* ---------- Guardadas con carpetas: en el aparato si no hay cuenta, en la cuenta si la hay ---------- */
var Lib={data:{folders:[],map:{}},cf:true,
 local:function(){try{var d=JSON.parse(localStorage.getItem("jr-lib")||"null");if(d&&d.map)return {folders:d.folders||[],map:d.map}}catch(e){}return {folders:[],map:{}}},
 saveLocal:function(){try{localStorage.setItem("jr-lib",JSON.stringify(Lib.data))}catch(e){}},
 remote:function(){return !!(JRX.enabled&&JRX.user)},
 canFolders:function(){return !Lib.remote()||Lib.cf},
 sync:function(){FAV={};Object.keys(Lib.data.map).forEach(function(id){FAV[id]=1})},
 has:function(id){return Object.prototype.hasOwnProperty.call(Lib.data.map,id)},
 load:function(){
  if(!Lib.remote()){Lib.data=Lib.local();Lib.cf=true;Lib.sync();return Promise.resolve()}
  return JRX.libLoad().then(function(d){Lib.data={folders:d.folders,map:d.map};Lib.cf=d.carpetas;Lib.sync();return Lib.merge()});
 },
 /* lo que guardaste sin cuenta pasa a la cuenta cuando ingresás */
 merge:function(){
  var l=Lib.local(),ids=Object.keys(l.map);if(!ids.length&&!l.folders.length)return Promise.resolve();
  var fmap={},chain=Promise.resolve();
  l.folders.forEach(function(f){
   var ex=Lib.data.folders.filter(function(x){return x.nombre===f.nombre})[0];
   if(ex)fmap[f.id]=ex.id;else if(Lib.cf)chain=chain.then(function(){return JRX.folderAdd(f.nombre).then(function(r){Lib.data.folders.push(r);fmap[f.id]=r.id})});
  });
  ids.forEach(function(id){chain=chain.then(function(){if(Lib.has(id))return;var fid=fmap[l.map[id]]||"";return JRX.libSet(id,fid).then(function(){Lib.data.map[id]=fid})})});
  return chain.then(function(){try{localStorage.removeItem("jr-lib")}catch(e){}Lib.sync()},function(){Lib.sync()});
 },
 set:function(id,folder){
  var had=Lib.has(id),prev=Lib.data.map[id];Lib.data.map[id]=folder||"";Lib.sync();
  if(!Lib.remote()){Lib.saveLocal();return Promise.resolve()}
  return JRX.libSet(id,folder).catch(function(e){if(had)Lib.data.map[id]=prev;else delete Lib.data.map[id];Lib.sync();throw e});
 },
 remove:function(id){
  var prev=Lib.data.map[id];delete Lib.data.map[id];Lib.sync();
  if(!Lib.remote()){Lib.saveLocal();return Promise.resolve()}
  return JRX.libRemove(id).catch(function(e){Lib.data.map[id]=prev;Lib.sync();throw e});
 },
 folder:function(id){return Lib.data.folders.filter(function(f){return f.id===id})[0]},
 addFolder:function(nombre){
  nombre=String(nombre||"").trim().slice(0,40);if(!nombre)return Promise.reject(new Error("vacio"));
  var ex=Lib.data.folders.filter(function(x){return x.nombre.toLowerCase()===nombre.toLowerCase()})[0];if(ex)return Promise.resolve(ex);
  if(!Lib.remote()){var f={id:"l"+Date.now().toString(36)+Math.random().toString(36).slice(2,6),nombre:nombre};Lib.data.folders.push(f);Lib.data.folders.sort(byName);Lib.saveLocal();return Promise.resolve(f)}
  return JRX.folderAdd(nombre).then(function(f){Lib.data.folders.push(f);Lib.data.folders.sort(byName);return f});
 },
 renameFolder:function(id,nombre){
  nombre=String(nombre||"").trim().slice(0,40);var f=Lib.folder(id);if(!f||!nombre)return Promise.reject(new Error("vacio"));
  var old=f.nombre;f.nombre=nombre;Lib.data.folders.sort(byName);
  if(!Lib.remote()){Lib.saveLocal();return Promise.resolve()}
  return JRX.folderRename(id,nombre).catch(function(e){f.nombre=old;throw e});
 },
 delFolder:function(id){
  var f=Lib.folder(id),keep=Lib.data.folders.slice(),km=JSON.parse(JSON.stringify(Lib.data.map));
  Lib.data.folders=Lib.data.folders.filter(function(x){return x.id!==id});
  Object.keys(Lib.data.map).forEach(function(k){if(Lib.data.map[k]===id)Lib.data.map[k]=""});
  if(!Lib.remote()){Lib.saveLocal();return Promise.resolve()}
  return JRX.folderDelete(id).catch(function(e){Lib.data.folders=keep;Lib.data.map=km;throw e});
 }
};
function lastFolder(){try{var f=localStorage.getItem("jr-lastfolder");return f&&Lib.folder(f)?f:""}catch(e){return ""}}
function userBits(){
 return Lib.load().catch(function(){}).then(function(){
  if(!(JRX.enabled&&JRX.user)){LIKED={};return}
  return Promise.all([JRX.myLikes(),JRX.myReads()]).then(function(r){
   LIKED={};r[0].forEach(function(id){LIKED[id]=1});
   var ch=false;r[1].forEach(function(id){if(!READ[id]){READ[id]=Date.now();ch=true}});
   if(ch)try{localStorage.setItem("jr-read",JSON.stringify(READ))}catch(e){}
  });
 });
}
function refreshStats(){if(!JRX.enabled||DEMO)return;JRX.stats().then(function(m){STATS=m;dvRefresh();if(view==="portada"&&F.orden)renderList();var lk=$("[data-like]");if(lk&&view==="nota")paintLikes()})}
function loadData(){
 return JRX.init().then(function(ok){return ok?JRX.loadPublic():null}).then(function(pub){
  if(pub){
   /* el modo de muestra no depende de cuántas notas haya: encendido, las de ejemplo se suman a las reales; apagado, solo lo publicado */
   DEMO=false;MUESTRA=pub.muestra!==false;BIOS=pub.bios||{};EQUIPO=parseTeam(pub.equipo);LAY=parseLay(pub.portada);LAYOUTS=pub.layouts||{};
   if(!MUESTRA)return pub;
   return fetch("data/notes.json").then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(ex){
    var ids={};pub.notas.forEach(function(n){ids[n.id]=1});
    var add=ex.notas.filter(function(n){return !ids[n.id]});
    add.forEach(function(n){n.muestra=true});
    pub.notas=pub.notas.concat(add);
    var have={};pub.volumenes.forEach(function(v){v.numeros.forEach(function(n){have[v.vol+"-"+n.n]=1})});
    (ex.volumenes||[]).forEach(function(v){
     var nums=v.numeros.filter(function(n){return !have[v.vol+"-"+n.n]}).map(function(n){n.muestra=true;n.notas=n.notas.filter(function(id){return add.some(function(a){return a.id===id})});return n}).filter(function(n){return n.notas.length});
     if(!nums.length)return;
     var tv=pub.volumenes.filter(function(x){return x.vol===v.vol})[0];
     if(tv)tv.numeros=tv.numeros.concat(nums);else pub.volumenes.push({vol:v.vol,anio:v.anio,numeros:nums});
    });
    if(!pub.notas.some(function(n){return !n.muestra}))DEMO=true;
    return pub;
   },function(){return pub});
  }
  return fetch("data/notes.json").then(function(r){if(!r.ok)throw new Error(r.status);return r.json()});
 });
}
loadData().then(function(d){
 NOTES=d.notas;VOLS=d.volumenes||[];
 VOLS.forEach(function(v){v.numeros.forEach(function(n){n.notas.forEach(function(id){issueOf[id]={vol:v.vol,anio:v.anio,n:n.n}})})});
 paintTeam();
 return userBits();
}).then(function(){
 /* volver al destino que se guardó antes de salir a buscar el enlace del mail */
 try{var nx=localStorage.getItem("jr-next");if(nx&&JRX.user){localStorage.removeItem("jr-next");history.replaceState(null,"","#"+nx)}else if(/^#(access_token|error)/.test(location.hash)){history.replaceState(null,"","#portada")}}catch(e){}
 start();
}).catch(function(){
 endSplash();
 var file=location.protocol==="file:";
 $("#contenido").innerHTML='<div class="page-wrap"><h1 class="page-title">No se pudieron cargar las notas.</h1><p class="lead">'+(file?'Estás abriendo el archivo directo y el navegador bloquea la lectura de <code>data/notes.json</code>. Abrilo con un servidor local: <code>python3 -m http.server</code> y entrá a <code>http://localhost:8000</code>.':'Probá recargar la página.')+'</p></div>';
});

function endSplash(){
 var fast=html.classList.contains("boot-fast"),wait=Math.max(0,(fast?300:1750)-(Date.now()-(window.__t0||Date.now())));
 var fonts=document.fonts&&document.fonts.ready?Promise.race([document.fonts.ready,new Promise(function(r){setTimeout(r,1500)})]):Promise.resolve();
 fonts.then(function(){setTimeout(function(){
  html.classList.remove("boot");var sp=$("#splash");
  if(sp){sp.classList.add("out");setTimeout(function(){if(sp.parentNode)sp.parentNode.removeChild(sp)},700)}
  try{sessionStorage.setItem("jr-seen","1")}catch(e){}
 },wait)});
}
window.__endSplash=endSplash;
function start(){
 detect();
 var ssr=$("#ssr");if(ssr)ssr.parentNode.removeChild(ssr);
 document.documentElement.dataset.muestra=MUESTRA?"on":"off";
 if(!NOTES.length)document.documentElement.dataset.vacio="1";
 heroRender();updateAcct();
 $$(".sub-box,.subscribe").forEach(function(b){b.hidden=!JRX.enabled});
 hemiciclo();
 buildAuthors();
 hydrate(document);
 if(layPref())layApply(layPref());
 renderList();validate();route();fillBlocks();
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(moveInd);
 requestAnimationFrame(moveInd);
 endSplash();refreshStats();
}

/* ---------- Portada: la nota de tapa es la primera de la lista ---------- */
function heroRender(){
 var n=NOTES.length?(byId(TAPA_OVR)||byId(curLay().tapa)||NOTES[0]):null;
 if(!n){$("#h-tapa").textContent="Todavía no hay notas publicadas.";return}
 $("#h-tapa").textContent=n.titulo;
 var m=$("#hero-meter");m.dataset.meter=n.nivel;m.innerHTML="";hydrate($("#hero-meter").parentNode);
 $("#hero-lv").textContent=LV[n.nivel];
 $("#hero-meta").innerHTML=authorHTML(n,false)+" · "+n.min+" min de lectura · "+fechaNota(n);
 $("#hero-go").href="#nota-"+n.id;
 $("#hero-sample").hidden=!DEMO;
}

/* ---------- Cuenta (solo con backend) ---------- */
function updateAcct(){var a=$("#acct");a.href="#cuenta";$("#acct-lbl").textContent="Cuenta";a.setAttribute("aria-label",JRX.user?"Tu cuenta":"Cuenta")}
JRX.on(function(){
 updateAcct();
 userBits().then(function(){
  if(view==="cuenta")route();
  updateAdminBar();
  if(view==="nota"){paintLikes();$$("[data-save]").forEach(function(b){paintSave(b.dataset.save)})}
  if(JRX.user)JRX.myProfile().then(function(p){if(!p&&!sessionStorage.getItem("jr-uname-ask")){try{sessionStorage.setItem("jr-uname-ask","1")}catch(e){}toast("Elegí tu nombre de usuario.","Elegir",function(){location.hash="cuenta"})}});
 });
 if(view==="ingresar"&&JRX.user){var nx=null;try{nx=localStorage.getItem("jr-next");localStorage.removeItem("jr-next")}catch(e){}location.hash=nx||"cuenta"}
});

/* ---------- Portada configurable ----------
   La disposición (nota de tapa y secciones) se guarda como JSON en site_settings['portada'] y la decide el equipo:
   cada sección tiene título, estilo y las notas que quiera, en el orden que quiera. Si no hay nada guardado, hay una por defecto. */
var LAY=null;
var SEC_STYLES=[["mosaico","Mosaico destacado"],["grilla","Grilla pareja"],["desc","Lista con descripciones"],["lista","Lista compacta"],["carrusel","Carrusel horizontal"],["destacada","Nota destacada a ancho completo"],["portada","Portadas (imagen y título)"],["texto","Texto libre"]];
function parseLay(raw){try{var o=JSON.parse(raw);if(o&&Array.isArray(o.sec))return o}catch(e){}return null}
function layoutDefault(){
 var ids=NOTES.map(function(n){return n.id}),l={tapa:ids[0]||"",sec:[]};
 if(ids.length>1)l.sec.push({t:"Destacadas",e:"mosaico",ids:ids.slice(1,5)});
 if(ids.length>5)l.sec.push({t:"Para seguir leyendo",e:"desc",ids:ids.slice(5)});
 return l;
}
function curLay(){
 var l=LAY||layoutDefault();
 l.sec.forEach(function(sc){if(sc.ids)sc.ids=sc.ids.filter(function(id){return byId(id)})});
 if(!byId(l.tapa))l.tapa=NOTES[0]?NOTES[0].id:"";
 return l;
}
/* Marca RDA (Recomendaciones declinadas por el autor). Interactiva en la nota y el libro: pasar el cursor, enfocar o tocar muestra el significado.
   En listados va dentro de un enlace, así que ahí es solo una etiqueta con el significado en title. */
var RDA_TXT="Recomendaciones declinadas por el autor";
function rdaTag(n,plain){if(!n||!n.rda)return "";
 if(plain)return '<span class="rda" title="'+RDA_TXT+'" aria-label="RDA: '+RDA_TXT+'">RDA</span>';
 return '<span class="rda" tabindex="0" role="button" aria-expanded="false" aria-label="RDA: '+RDA_TXT+'" data-rda>RDA<span class="rda-tip" role="tooltip">'+RDA_TXT+'</span></span>'}
function noteLine(n){return '<span class="row-top"><span class="'+lineCls(n)+'">'+n.linea+'</span><span data-meter="'+n.nivel+'"></span><span class="lvname">'+LV[n.nivel]+'</span>'+rdaTag(n,true)+'</span>'}
function tileHTML(n,big,o){
 o=o||{};
 var img=o.img!==false&&n.img&&/^https:\/\//.test(n.img),deco=n.linea==="Periodismo"?"hebras-esquina-tinta":"arcos-marca";
 return '<a class="tile '+(big?"big ":"")+(img?"has-img":"no-img")+'" href="#nota-'+n.id+'">'+(img?'<img class="t-img" src="'+esc(n.img)+'" alt="" loading="lazy">':(o.img===false?'':'<img class="t-deco" src="assets/svg/'+deco+'.svg" alt="" aria-hidden="true">'))+
  '<span class="t-body">'+noteLine(n)+'<span class="t-title">'+esc(n.titulo)+'</span>'+((o.dek===undefined?big:o.dek)&&n.resumen?'<span class="t-dek">'+esc(n.resumen)+'</span>':'')+'<span class="row-meta">'+authorHTML(n,false)+' · '+n.min+' min'+(o.fe&&n.pub?' · '+fechaCorta(n):'')+rowFlags(n)+'</span></span></a>';
}
/* portada de la nota: la imagen ocupa la tarjeta y el título va sobre una faja lisa */
function coverHTML(n,o){
 var img=n.img&&/^https:\/\//.test(n.img);
 return '<a class="tile cover '+(img?"has-img":"no-img")+'" href="#nota-'+n.id+'">'+(img?'<img class="t-img" src="'+esc(n.img)+'" alt="" loading="lazy">':'<img class="t-deco" src="assets/svg/arcos-marca.svg" alt="" aria-hidden="true">')+
  '<span class="t-body">'+noteLine(n).replace('data-meter','data-dark="1" data-meter')+'<span class="t-title">'+esc(n.titulo)+'</span>'+(o.dek&&n.resumen?'<span class="t-dek">'+esc(n.resumen)+'</span>':'')+(o.fe&&n.pub?'<span class="row-meta">'+fechaCorta(n)+'</span>':'')+'</span></a>';
}
function descHTML(n,o){
 o=o||{};
 return '<li><a class="row desc-row" href="#nota-'+n.id+'"><span class="row-body">'+noteLine(n)+'<span class="row-title">'+esc(n.titulo)+'</span>'+(o.dek===false?'':'<span class="row-dek">'+(n.resumen?esc(n.resumen):ph("[RESUMEN]"))+'</span>')+'<span class="row-meta">'+authorHTML(n,false)+' · '+n.min+' min'+(o.fe&&n.pub?' · '+fechaCorta(n):'')+rowFlags(n)+'</span></span></a>'+saveBtn(n,true)+'</li>';
}
function carArrow(d){return '<button type="button" class="car-a '+(d<0?"car-prev":"car-next")+'" aria-label="'+(d<0?"Anteriores":"Siguientes")+'"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(d<0?"M15 5l-7 7 7 7":"M9 5l7 7-7 7")+'"/></svg></button>'}
/* color propio de las tarjetas (o renglones) de una sección o del índice */
function cardCls(c){return CV_COLS.indexOf(c)<0?"":"ct tono-"+c+(/^(papel|papel2|salvia)$/.test(c)?"":" tono-dark")}
function cardPaint(h,c){var k=cardCls(c);return k?h.replace(/class="tile /g,'class="tile '+k+' ').replace(/<li( |>)/g,'<li class="'+k+'"$1'):h}
function secHTML(sec,edit){
 var items=(sec.ids||[]).map(byId).filter(Boolean),e=sec.e,b="",o={img:sec.img,dek:sec.dek,fe:sec.fe},st=(sec.c?"--cols:"+(+sec.c)+";":"");
 if(e==="texto")b='<p class="sec-text" data-rt="x">'+fmtRich(sec.x||(edit?"Doble clic para escribir":""))+'</p>';
 else if(e==="etiquetas"){var ch=(sec.chips||[]).filter(function(c){return c.v&&(c.l||c.v)});b=ch.length?'<nav class="tagrow" aria-label="Etiquetas">'+ch.map(function(c){return '<a class="tagchip" href="'+chipHref(c)+'">'+fmtRich(c.l||c.v)+'</a>'}).join("")+'</nav>':(edit?'<p class="note">Sumá etiquetas desde la barra de abajo: nombre y condición.</p>':'')}
 else if(e==="mosaico")b='<div class="mosaic" style="'+st+'">'+items.map(function(n,i){var big=i===0&&items.length>=3&&!sec.c;return tileHTML(n,big,o)}).join("")+'</div>';
 else if(e==="grilla")b='<div class="mosaic even" style="'+st+'">'+items.map(function(n){return tileHTML(n,false,o)}).join("")+'</div>';
 else if(e==="destacada")b='<div class="feat">'+items.map(function(n){return tileHTML(n,true,o)}).join("")+'</div>';
 else if(e==="carrusel")b='<div class="car" style="'+st+'" data-nav="'+(sec.nav||"ambos")+'">'+carArrow(-1)+'<div class="rail-h">'+items.map(function(n){return tileHTML(n,false,o)}).join("")+'</div>'+carArrow(1)+'<div class="car-dots"></div></div>';
 else if(e==="portada")b='<div class="mosaic even covers" style="'+st+'">'+items.map(function(n){return coverHTML(n,o)}).join("")+'</div>';
 else if(e==="desc")b='<ol class="list con-desc">'+items.map(function(n){return descHTML(n,o)}).join("")+'</ol>';
 else b='<ol class="list">'+items.map(function(n,i){return rowHTML(n,i,sec.fe?RF_DEFAULT.concat("fecha"):null)}).join("")+'</ol>';

 if(e==="etiquetas"&&!b&&!edit)return "";
 if(e!=="texto"&&e!=="etiquetas"&&!items.length)return edit?'<section class="sec" aria-label="Sección vacía"><div class="sec-h"><h2 data-rt="t">'+fmtRich(sec.t||"Sección")+'</h2></div><p class="note">Ninguna nota cumple estas condiciones.</p></section>':"";
 b=cardPaint(b,sec.cc);
 var cl=(sec.tp?" tp-"+sec.tp:"")+(sec.ta?" ta-"+sec.ta:"")+(sec.fz?" fz-"+sec.fz:"")+(sec.fn?" fn-"+sec.fn:"")+(sec.al?" al-"+sec.al:"")+(sec.va?" va-"+sec.va:"");
 var thv=sec.va==="free"&&sec.th?' style="--thx:'+sec.th.x+';--thy:'+sec.th.y+'"':'';
 return '<section class="sec sec-'+e+cl+' tam-'+(sec.tam||"m")+(sec.t?"":" sin-t")+'" aria-label="'+esc(plain(sec.t)||"Sección")+'">'+(sec.t?'<div class="sec-h"'+thv+'><h2 data-rt="t">'+fmtRich(sec.t)+'</h2></div>':'')+b+'</section>';
}
function renderSecs(){
 var host=$("#secs");if(host){host.hidden=true;host.innerHTML=""}
 var filtering=!!(F.q||F.autor||F.tema||F.fecha||F.linea!=="Todo");
 [].forEach.call(document.querySelectorAll(".band-sec"),function(e){e.hidden=filtering&&!document.body.classList.contains("editando")});
 heroRender();
}
/* vista celular para el equipo: la misma página en un marco angosto; si hay cambios sin guardar, el marco los toma de JR_DRAFT */
var PV=window.parent!==window&&/[?&]movil=1/.test(location.search),PVD=null;
if(PV){try{PVD=window.parent.JR_DRAFT?JSON.parse(window.parent.JR_DRAFT):null}catch(e){}html.classList.add("pv")}
function movilOpen(pg,cv){
 window.JR_DRAFT=pg?JSON.stringify({pg:pg,cv:cv}):"";
 var hash=pg?"#"+pg:location.hash,back=document.activeElement,o=document.createElement("div");
 o.className="pv-box";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-label","Vista en celular");
 o.innerHTML='<div class="pv-bar"><span class="lbl">Vista en celular</span><span class="seg" role="group" aria-label="Ancho"><button type="button" data-w="360" aria-pressed="false">360</button><button type="button" data-w="390" aria-pressed="true">390</button><button type="button" data-w="430" aria-pressed="false">430</button></span><button type="button" class="btn btn-dark sm" data-x>Cerrar</button></div><iframe title="Vista en celular" style="width:390px"></iframe>';
 var f=$("iframe",o);f.src=location.pathname+"?movil=1"+hash;
 function close(){o.remove();window.JR_DRAFT="";document.removeEventListener("keydown",esc_,true);if(back&&back.focus)back.focus()}
 function esc_(e){if(e.key==="Escape"){e.stopPropagation();close()}}
 o.addEventListener("click",function(e){
  var w=e.target.closest("[data-w]");if(w){f.style.width=w.dataset.w+"px";$$("[data-w]",o).forEach(function(b){b.setAttribute("aria-pressed",String(b===w))});return}
  if(e.target===o||e.target.closest("[data-x]"))close();
 });
 document.addEventListener("keydown",esc_,true);document.body.appendChild(o);$("[data-x]",o).focus();
}
document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest('[data-ed="movil"]'))movilOpen()});
/* barra del equipo: siempre visible; en las páginas con lienzo ofrece editarlas en el lugar */
var CV_PAGES={portada:"portada",numeros:"Hemeroteca",enviar:"Enviar",nosotros:"Nosotros"},CURKEY="";
function cvKey(){return view==="numero"?CURKEY:(CV_PAGES[view]?view:"")}
function editing(){return !!(window.JRLienzo&&window.JRLienzo.active())}
function updateAdminBar(){
 var b=$("#adminbar");if(!b)return;
 if(PV||!(JRX.enabled&&JRX.admin)){b.hidden=true;document.body.classList.remove("editando");return}
 var nn=view==="nota"&&queue[cur]?byId(queue[cur]):null,canEdit=!!cvKey()&&html.dataset.device==="desktop",canNote=!!(nn&&nn.real);
 b.hidden=!(canEdit||canNote||editing());
 if(editing()||b.hidden)return;
 var h='<span class="lbl">Equipo</span>';
 if(canEdit)h+='<button class="btn btn-dark sm" type="button" data-ed="start">Editar esta página</button>';

 if(canNote)h+='<a class="btn btn-dark sm" href="#admin?editar='+encodeURIComponent(nn.id)+'">Editar esta nota</a>';
 if(html.dataset.device==="desktop")h+='<button class="btn btn-line sm" type="button" data-ed="movil">Ver en celular</button>';
 b.innerHTML=h;
}
function loadLienzo(cb){
 if(window.JRLienzo)return cb();
 var s=document.createElement("script");s.src="lienzo.js";s.onload=cb;s.onerror=function(){toast("No se pudo cargar el editor. Probá de nuevo.")};document.head.appendChild(s);
}
document.addEventListener("click",function(e){
 var t=e.target.closest&&e.target.closest('[data-ed="start"]');if(!t||!JRX.admin||!cvKey()||html.dataset.device!=="desktop")return;
 var pg=cvKey();t.disabled=true;
 loadLienzo(function(){
  t.disabled=false;
  JRX.adminSettingsIn(["draft:"+pg,"hist:"+pg,"presets:"+pg]).then(function(rows){
   var st={draft:null,hist:[],presets:[]};
   (rows||[]).forEach(function(r){var v=null;try{v=JSON.parse(r.value)}catch(e){}var k=r.key.split(":")[0];if(k==="draft")st.draft=v&&v.bands?v:null;else if(Array.isArray(v))st[k]=v});
  window.JRLienzo.start({page:pg,title:/^numero-/.test(pg)?"este número":CV_PAGES[pg],cv:cvNorm(st.draft||LAYOUTS[pg],pg),borrador:!!st.draft,store:layStore(pg,st),norm:function(c){return cvNorm(c,pg)},published:function(){return cvNorm(LAYOUTS[pg],pg)},notes:NOTES,byId:byId,render:canvasHTML,itemHTML:cvItemHTML,item:cvItem,band:cvBand,height:cvHeight,hydrate:hydrate,layout:layoutPage,natLabel:function(n){return natLabel(pg,n)},idxFields:{f:IDX_FIELDS,x:IDX_FLAGS,fl:IDX_FILT},idxNorm:idxNorm,applyIndex:applyIndex,fillSec:fillSec,cands:natParts,applyText:applyText,applyMove:applyMove,natKeys:natKeys(pg),applyNat:function(b){applyNat(b,pg)},secNotes:secNotes,authors:authorList(),tagList:tagList(),
   fmt:fmt,plain:plain,natText:NAT_TEXT,upload:function(blob){return JRX.uploadImage(blob)},movil:function(cv){movilOpen(pg,cv)},shapes:SHAPES,
   toast:toast,
   close:function(){updateAdminBar();fillBlocks()}});
  document.body.classList.add("editando");
  }).catch(function(){toast("No se pudo abrir el editor. Probá de nuevo.")});
 });
});

/* borrador (no lo ve nadie más que el equipo), publicación con las 10 versiones anteriores y disposiciones con nombre */
function layStore(pg,st){
 function put(k,v){return JRX.adminSetting(k+":"+pg,v?JSON.stringify(v):"")}
 return {
  hist:function(){return st.hist},presets:function(){return st.presets},hasDraft:function(){return !!st.draft},
  draft:function(cv){return put("draft",cv).then(function(){st.draft=cv})},
  discard:function(){return put("draft",null).then(function(){st.draft=null})},
  publish:function(cv){
   var h=[{t:Date.now(),cv:cvNorm(LAYOUTS[pg],pg)}].concat(st.hist).slice(0,10);
   return put("hist",h).then(function(){st.hist=h;return put("layout",cv)}).then(function(){LAYOUTS[pg]=cv;if(st.draft)return put("draft",null).then(function(){st.draft=null})});
  },
  savePresets:function(l){return put("presets",l).then(function(){st.presets=l})}
 };
}

/* Deslizar hacia abajo estando arriba de todo recarga la página: vuelve la animación de carga y se piden los datos de nuevo */
(function(){
 var y0=0,dy=0,on=false,el=$("#ptr");
 document.addEventListener("touchstart",function(e){
  on=false;dy=0;
  if(e.touches.length!==1||scrollY>0||html.classList.contains("lb-open")||$("#sheet")||html.classList.contains("boot"))return;
  if(view==="nota"&&cur>0)return;                        /* ahí, deslizar hacia abajo vuelve a la nota anterior */
  if(e.target.closest&&e.target.closest("input,textarea,select,.wys,.rail-h"))return;
  y0=e.touches[0].clientY;on=true;
 },{passive:true});
 document.addEventListener("touchmove",function(e){
  if(!on)return;
  dy=e.touches[0].clientY-y0;
  if(scrollY>0||dy<=0){el.classList.remove("on");el.style.setProperty("--d","0");return}
  el.classList.add("on");el.style.setProperty("--d",Math.min(1,dy/110).toFixed(3));
 },{passive:true});
 function end(){
  if(on&&dy>110){el.classList.add("go");try{sessionStorage.removeItem("jr-seen")}catch(x){}setTimeout(function(){location.reload()},180)}
  else{el.classList.remove("on");el.style.setProperty("--d","0")}
  on=false;dy=0;
 }
 document.addEventListener("touchend",end,{passive:true});document.addEventListener("touchcancel",end,{passive:true});
})();

/* ---------- Hemiciclo animado (portada) ---------- */
function hemiciclo(){
 var cx=300,cy=308,rows=[[110,11],[150,15],[190,19],[230,23],[270,27]],k=0,h="",col=["var(--lacre-l)","var(--ocre-l)","var(--mar-l)"];
 rows.forEach(function(r){var n=r[1];for(var i=0;i<n;i++){var a=Math.PI*(1-i/(n-1)),x=cx+r[0]*Math.cos(a),y=cy-r[0]*Math.sin(a),g=Math.min(2,Math.floor(i/n*3));h+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="6.5" fill="'+col[g]+'" style="--d:'+(k++*8)+'ms"/>'}});
 $("#hemi").innerHTML=h;
}

/* ---------- Índice con filtros (línea, autor/a, tema, texto) ---------- */
var F={linea:"Todo",autor:"",tema:"",q:"",orden:"",fecha:""},tabs=$$(".tab"),ind=$(".tab-ind");
function moveInd(){var b=tabs.filter(function(t){return t.getAttribute("aria-pressed")==="true"})[0];if(!b||!b.offsetWidth)return;ind.style.width=b.offsetWidth+"px";ind.style.transform="translateX("+b.offsetLeft+"px)"}
function matches(n,q){
 var hay=norm([n.titulo,n.tags.join(" "),authorPlain(n),n.linea,LV[n.nivel]].join(" "));
 return norm(q).split(/\s+/).filter(Boolean).every(function(t){return hay.indexOf(t)>-1});
}
function buildAuthors(){
 var names=[],anon=false;
 NOTES.forEach(function(n){if(n.autor){if(names.indexOf(n.autor)<0)names.push(n.autor)}else anon=true});
 names.sort(function(a,b){return a.localeCompare(b,"es")});
 var h='<option value="">Todos</option>'+names.map(function(a){return '<option value="'+esc(a)+'">'+esc(a)+'</option>'}).join("")+(anon?'<option value="__anon">Anónimo</option>':"");
 $("#f-autor").innerHTML=h;
}
function flagHTML(n){return isNew(n)?'<b class="badge">Nueva</b>':(READ[n.id]?'<span class="was-read">Leída</span>':'')}
var RF_DEFAULT=["num","linea","sello","nivel","titulo","resumen","autor","min","estado","imagen","guardar"];
function rowHTML(n,i,rf){
 rf=rf||RF_DEFAULT;var has=function(k){return rf.indexOf(k)>=0},body="",grp="",gk="";
 var flush=function(){if(grp)body+=gk==="top"?'<span class="row-top">'+grp+'</span>':'<span class="row-meta">'+grp+'</span>';grp="";gk=""};
 var add=function(k,h){if(!h)return;if(gk!==k)flush();gk=k;grp+=(k==="meta"&&grp?" · ":"")+h};
 rf.forEach(function(f){
  if(f==="linea")add("top",'<span class="'+lineCls(n)+'">'+n.linea+'</span>');
  else if(f==="sello")add("top",'<span data-meter="'+n.nivel+'"></span>');
  else if(f==="nivel")add("top",'<span class="lvname">'+LV[n.nivel]+'</span>');
  else if(f==="autor")add("meta",authorHTML(n,false));
  else if(f==="min")add("meta",n.min+" min");
  else if(f==="fecha")add("meta",fechaCorta(n));
  else if(f==="estado")add("meta",flagHTML(n));
  else if(f==="titulo"){flush();body+='<span class="row-title">'+esc(n.titulo)+'</span>'}
  else if(f==="resumen"&&n.real&&n.resumen){flush();body+='<span class="row-sum">'+esc(clip(n.resumen,230))+'</span>'}
 });
 flush();
 return '<li style="--i:'+i+'"><a class="row" href="#nota-'+n.id+'"><span class="num" aria-hidden="true">'+(has("num")?String(i+1).padStart(2,"0"):"")+'</span><span class="row-body">'+body+'</span>'+(has("imagen")?(n.img?'<span class="row-img" aria-hidden="true"><img src="'+esc(n.img)+'" alt="" loading="lazy"></span>':'<span class="row-img ph" aria-hidden="true"></span>'):'<span class="row-img" hidden></span>')+'</a>'+(has("guardar")?saveBtn(n,true):'')+'</li>';
}
function rowFlags(n){return isNew(n)?' · <b class="badge">Nueva</b>':(READ[n.id]?' · <span class="was-read">Leída</span>':'')}
function saveBtn(n,row){
 var on=Lib.has(n.id);
 return row?'<button class="row-save" type="button" data-save="'+n.id+'" aria-pressed="'+on+'" aria-label="'+(on?"Guardada: cambiar carpeta o quitar":"Guardar")+' «'+esc(n.titulo)+'»">'+SAVE_ICON+'</button>'
  :'<button class="save" type="button" data-save="'+n.id+'" aria-pressed="'+on+'">'+SAVE_ICON+'<span class="sl">'+(on?"Guardada":"Guardar")+'</span></button>';
}
function likeBtn(n){
 var c=sv(n,"likes");
 return '<button class="like" type="button" data-like="'+n.id+'" aria-pressed="'+(!!LIKED[n.id])+'">'+HEART_ICON+'<span class="sl">Me gusta</span><span class="cnt">'+(c>0?c:"")+'</span></button>';
}
function statLine(n){var l=sv(n,"lectores");return l>=3?' · '+l+' lecturas':''}
function ordered(mode,src){
 var l=(src||NOTES).slice(),idx={};NOTES.forEach(function(n,i){idx[n.id]=i});
 var byDate=function(a,b){return (new Date(b.pub||0)-new Date(a.pub||0))||idx[a.id]-idx[b.id]};
 if(mode==="nuevas")l.sort(byDate);
 else if(mode==="leidas")l.sort(function(a,b){return sv(b,"lectores")-sv(a,"lectores")||byDate(a,b)});
 else if(mode==="queridas")l.sort(function(a,b){return sv(b,"likes")-sv(a,"likes")||sv(b,"lectores")-sv(a,"lectores")||byDate(a,b)});
 return l;
}
function clip(s,n){s=String(s).replace(/\s+/g," ").trim();return s.length>n?s.slice(0,n).replace(/\s+\S*$/,"")+"…":s}
/* presentación elegida por quien lee (lista, descripciones o mosaico), recordada en el navegador */
var LAYS=[["lista","Lista"],["descripciones","Descripciones"],["mosaico","Mosaico"]];
function layPref(){try{var v=localStorage.getItem("jr-lay");return /^(lista|descripciones|mosaico)$/.test(v)?v:""}catch(e){return ""}}
function layToggle(cur,id){return '<div class="lay" role="group" aria-label="Cómo ver el listado" data-lay-for="'+id+'">'+LAYS.map(function(l){return '<button class="lay-b" type="button" data-lay="'+l[0]+'" aria-pressed="'+(cur===l[0])+'">'+l[1]+'</button>'}).join("")+'</div>'}
function layApply(mode){
 [].forEach.call(document.querySelectorAll("[data-layout]"),function(el){el.dataset.layout=mode});
 [].forEach.call(document.querySelectorAll("[data-lay]"),function(b){b.setAttribute("aria-pressed",String(b.dataset.lay===mode))});
}
document.addEventListener("click",function(e){
 var b=e.target.closest&&e.target.closest("[data-lay]");if(!b)return;
 try{localStorage.setItem("jr-lay",b.dataset.lay)}catch(x){}
 layApply(b.dataset.lay);
});
function renderList(){
 var items=ordered(F.orden).filter(function(n){
  return (F.linea==="Todo"||n.linea===F.linea)&&(!F.autor||(F.autor==="__anon"?!n.autor:n.autor===F.autor))&&(!F.tema||n.tags.indexOf(F.tema)>-1)&&(!F.q||matches(n,F.q))&&dateOk(n,+F.fecha,"","");
 });
 var X=IDX;
 if(X.lin)items=items.filter(function(n){return n.linea===X.lin});
 if(X.niv)items=items.filter(function(n){return n.nivel>=X.niv});
 if(X.dur)items=items.filter(function(n){return n.min<=X.dur});
 if(X.pd||X.d1||X.d2)items=items.filter(function(n){return dateOk(n,X.pd,X.d1,X.d2)});
 if(X.nread)items=items.filter(function(n){return !READ[n.id]});
 if(X.max)items=items.slice(0,X.max);
 var h="";
 items.forEach(function(n,i){
  h+=rowHTML(n,i,X.rf);
 });
 var l=$("#list");l.innerHTML=cardPaint(h,X.cc);hydrate(l);
 $("#list-empty").hidden=items.length>0;
 tabs.forEach(function(t){t.setAttribute("aria-pressed",String(t.dataset.f===F.linea))});moveInd();
 $("#f-autor").value=F.autor;$("#f-orden").value=F.orden;$("#f-fecha").value=F.fecha;
 $(".index").classList.toggle("sin-fechas",!NOTES.some(function(n){return n.pub}));
 var c="";
 if(F.autor)c+='<li><button class="chip" type="button" data-clear="autor" aria-label="Quitar el filtro de autor/a">Autor/a: <b>'+(F.autor==="__anon"?"Anónimo":esc(F.autor))+'</b> ×</button></li>';
 if(F.tema)c+='<li><button class="chip" type="button" data-clear="tema" aria-label="Quitar el filtro de tema">Tema: <b>'+esc(F.tema)+'</b> ×</button></li>';
 if(F.q)c+='<li><button class="chip" type="button" data-clear="q" aria-label="Quitar la búsqueda">Búsqueda: <b>'+esc(F.q)+'</b> ×</button></li>';
 $("#active-filters").innerHTML=c;
 var fl=!!(F.q||F.autor||F.tema||F.fecha||F.linea!=="Todo");[].forEach.call(document.querySelectorAll(".band-sec"),function(e){e.hidden=fl&&!document.body.classList.contains("editando")});
 return items.length;
}
tabs.forEach(function(t){t.addEventListener("click",function(){F.linea=t.dataset.f;var n=renderList();sr(n+" piezas")})});
$("#f-autor").addEventListener("change",function(){F.autor=this.value;var n=renderList();sr(n+" piezas")});
$("#f-fecha").addEventListener("change",function(){F.fecha=this.value;var n=renderList();sr(n+" piezas")});
$("#f-orden").addEventListener("change",function(){F.orden=this.value;ordUser=true;var n=renderList();sr("Ordenadas")});
$("#active-filters").addEventListener("click",function(e){var b=e.target.closest("[data-clear]");if(!b)return;F[b.dataset.clear]="";renderList()});
addEventListener("resize",moveInd);

/* ---------- Búsqueda (un botón chico que abre un panel) ---------- */
var sOpen=$("#search-open"),sPanel=$("#search-panel"),sQ=$("#q"),sSel=-1;
function openSearch(){closeMenu();sPanel.hidden=false;sOpen.setAttribute("aria-expanded","true");sQ.focus();renderSearch()}
function closeSearch(){if(sPanel.hidden)return;sPanel.hidden=true;sOpen.setAttribute("aria-expanded","false")}
function renderSearch(){
 var q=sQ.value.trim(),res=$("#results"),chips=$("#search-chips"),empty=$("#search-empty");
 sSel=-1;
 var list=q?NOTES.filter(function(n){return matches(n,q)}):NOTES.slice(0,4);
 res.innerHTML=list.slice(0,6).map(function(n){return '<li><a href="#nota-'+n.id+'" data-go><span class="r-t">'+esc(n.titulo)+'</span><span class="r-m">'+n.linea+' · '+LV[n.nivel]+' · '+esc(authorPlain(n))+'</span></a></li>'}).join("");
 empty.hidden=list.length>0;
 var ch="";
 if(q.length>=2){
  var nq=norm(q),seenA={},seenT={};
  NOTES.forEach(function(n){
   if(n.autor&&!seenA[n.autor]&&norm(n.autor).indexOf(nq)>-1){seenA[n.autor]=1;ch+='<a class="tagchip" href="#portada?autor='+encodeURIComponent(n.autor)+'" data-go>Autor/a: <b>'+esc(n.autor)+'</b></a>'}
   n.tags.forEach(function(t){if(!seenT[t]&&norm(t).indexOf(nq)>-1){seenT[t]=1;ch+='<a class="tagchip" href="#portada?tema='+encodeURIComponent(t)+'" data-go>Tema: <b>'+esc(t)+'</b></a>'}});
  });
  if(list.length>6)ch+='<a class="tagchip" href="#portada?q='+encodeURIComponent(q)+'" data-go>Ver las '+list.length+' en el índice</a>';
 }
 chips.innerHTML=ch;chips.hidden=!ch;
}
sOpen.addEventListener("click",function(){sPanel.hidden?openSearch():closeSearch()});
$("#search-close").addEventListener("click",function(){closeSearch();sOpen.focus()});
sQ.addEventListener("input",renderSearch);
sQ.addEventListener("keydown",function(e){
 var links=$$("#results a");
 if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();if(!links.length)return;sSel=(sSel+(e.key==="ArrowDown"?1:-1)+links.length)%links.length;links.forEach(function(a,i){a.classList.toggle("sel",i===sSel)});links[sSel].scrollIntoView({block:"nearest"})}
 else if(e.key==="Enter"){e.preventDefault();var q=sQ.value.trim();if(sSel>-1&&links[sSel])location.hash=links[sSel].getAttribute("href").slice(1);else if(q)location.hash="portada?q="+encodeURIComponent(q);closeSearch()}
});
sPanel.addEventListener("click",function(e){if(e.target.closest("[data-go]"))closeSearch()});
document.addEventListener("keydown",function(e){
 if(e.key==="Escape"){if(!sPanel.hidden){closeSearch();sOpen.focus()}else if($("#nav").classList.contains("open")){closeMenu();$("#menu-open").focus()}}
 else if(e.key==="/"&&!/^(input|textarea|select)$/i.test(document.activeElement.tagName)&&html.dataset.device==="desktop"){e.preventDefault();openSearch()}
});
document.addEventListener("click",function(e){if(!sPanel.hidden&&!e.target.closest(".mast"))closeSearch()});

/* ---------- Menú (móvil) ---------- */
var menuBtn=$("#menu-open"),navEl=$("#nav");
function openMenu(){closeSearch();navEl.classList.add("open");menuBtn.setAttribute("aria-expanded","true");menuBtn.setAttribute("aria-label","Cerrar el menú");document.body.style.overflow="hidden"}
function closeMenu(){if(!navEl.classList.contains("open"))return;navEl.classList.remove("open");menuBtn.setAttribute("aria-expanded","false");menuBtn.setAttribute("aria-label","Abrir el menú");document.body.style.overflow=""}
menuBtn.addEventListener("click",function(){navEl.classList.contains("open")?closeMenu():openMenu()});
navEl.addEventListener("click",function(e){if(e.target.closest("a"))closeMenu()});

/* ---------- Texto de relleno (Lorem Ipsum) para ver cómo llena la pantalla ----------
   Se genera de forma determinista a partir del id. Si una nota trae "resumen" o "cuerpo" (lista de párrafos) en
   data/notes.json, se usa eso y no el relleno. */
var LW=("lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nunc porta vitae mauris vestibulum fermentum rutrum pharetra egestas feugiat suspendisse potenti integer sagittis eros volutpat blandit faucibus ornare quam viverra orci").split(" ");
var SUBS=["Introducción","Marco teórico","Metodología","Resultados","Discusión","Conclusiones"];
function seedOf(str){var h=2166136261;for(var i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)}return h>>>0}
function rng(a){return function(){a|=0;a=a+0x6D2B79F5|0;var t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function sentence(r,min,span){var n=min+Math.floor(r()*span),w=[];for(var i=0;i<n;i++)w.push(LW[Math.floor(r()*LW.length)]);var t=w.join(" ");if(n>9&&r()>.5){var k=4+Math.floor(r()*(n-8)),p=t.split(" ");p[k]+=",";t=p.join(" ")}return t.charAt(0).toUpperCase()+t.slice(1)+"."}
function para(r){var k=3+Math.floor(r()*4),o=[];for(var i=0;i<k;i++)o.push(sentence(r,8,12));return o.join(" ")}
function wc(t){return t.split(/\s+/).length}
function fake(n){
 if(n._f)return n._f;
 if(n.real){n._f={resumen:n.resumen||"",blocks:parseBody(n.cuerpo||""),notes:[]};return n._f}
 var r=rng(seedOf(n.id)),ac=n.linea==="Académico",goal=n.min*(ac?200:170),blocks=[],words=0,pi=0,si=0,quote=sentence(r,9,6);
 if(n.cuerpo){n.cuerpo.forEach(function(t,i){blocks.push({t:"p",x:t});if(i===1)blocks.push({t:"q",x:quote})})}
 else while(words<goal){
  if(ac&&si<SUBS.length&&pi%3===0){blocks.push({t:"h",x:SUBS[si++]})}
  else if(!ac&&pi>0&&pi%4===0){blocks.push({t:"h",x:sentence(r,3,3).replace(/\.$/,"")})}
  var p=para(r);blocks.push({t:"p",x:p});words+=wc(p);pi++;
  if(pi===2)blocks.push({t:"q",x:quote});
 }
 var notes=[];if(ac)for(var i=0;i<6;i++)notes.push("Lorem, "+String.fromCharCode(65+i)+". ("+(2008+i*2)+"). "+sentence(r,4,4).replace(/\.$/,"")+". Ipsum Editorial.");
 n._f={resumen:n.resumen||para(r),blocks:blocks,notes:notes};return n._f;
}
function embedUrl(u){
 var m;u=String(u).trim();
 if((m=/^https:\/\/(?:www\.|m\.)?youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/)([\w-]{11})/.exec(u))||(m=/^https:\/\/youtu\.be\/([\w-]{11})/.exec(u)))return "https://www.youtube-nocookie.com/embed/"+m[1];
 if((m=/^https:\/\/(?:www\.)?vimeo\.com\/(?:video\/)?(\d{5,12})/.exec(u)))return "https://player.vimeo.com/video/"+m[1];
 return null;
}
/* Formato dentro del texto: **negrita**, *cursiva* o _cursiva_, ++subrayado++, ~~tachado~~ y [texto](https://enlace) */
function fmt(h){
 return h.replace(/\*\*([^\s*](?:[^*]*[^\s*])?)\*\*/g,"<strong>$1</strong>")
  .replace(/\+\+([^\s+](?:[^+]*[^\s+])?)\+\+/g,"<u>$1</u>")
  .replace(/~~([^\s~](?:[^~]*[^\s~])?)~~/g,"<s>$1</s>")
  .replace(/\*([^\s*](?:[^*]*[^\s*])?)\*/g,"<em>$1</em>")
  .replace(/(^|[\s(¿¡])_([^\s_](?:[^_]*[^\s_])?)_(?=$|[\s.,;:!?)])/g,"$1<em>$2</em>");
}
/* Ecuaciones ($…$ en línea, $$…$$ en bloque, sintaxis LaTeX) y notas al pie ([^1] en el texto, [^1]: … al final).
   KaTeX (assets/vendor, MIT) se carga solo cuando una página tiene ecuaciones. */
var FNMAP=null,FNNID="";
var BACK_ICON='<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3v5a2 2 0 0 1-2 2H3M6 7l-3 3 3 3"/></svg>';
function mathSpan(t,disp,edit){var tg=disp?"div":"span";return '<'+tg+' class="jr-math'+(disp?' blk':'')+'" data-tex="'+esc(t)+'"'+(disp?' data-display="1"':'')+(edit?' contenteditable="false"':'')+'>'+esc(t)+'</'+tg+'>'}
function fnRef(id,edit){
 var k=FNMAP&&FNMAP[id],lab=k?String(k):id;
 if(edit)return '<sup class="fnref" data-ref="'+esc(id)+'" contenteditable="false">'+esc(lab)+'</sup>';
 var t="fn-"+FNNID+"-"+id;
 return '<sup class="fnref"><a href="#'+t+'" id="fnr-'+FNNID+'-'+id+'" data-fn="'+t+'" aria-label="Nota al pie '+esc(lab)+'">'+esc(lab)+'</a></sup>';
}
function eqRef(id,edit){
 if(edit)return '<span class="eqref" data-eq="'+esc(id)+'" contenteditable="false">('+esc(id)+')</span>';
 var t='eq-'+esc(FNNID)+'-'+esc(id);
 return '<a class="eqref" href="#'+t+'" data-eqgo="'+t+'" aria-label="Ir a la ecuación '+esc(id)+'">('+esc(id)+')</a>';
}
function inline(s,edit){
 var links=[],keep=[],h=String(s).replace(/\\\$/g,"\u0002");
 h=h.replace(/\$([^\s$](?:[^$]*[^\s$])?)\$(?!\d)/g,function(m,t){keep.push(mathSpan(t.replace(/\u0002/g,"\\$"),false,edit));return "\u0003"+(keep.length-1)+"\u0004"});
 h=esc(h).replace(/\[\^([\w-]+)\]/g,function(m,id){keep.push(fnRef(id,edit));return "\u0003"+(keep.length-1)+"\u0004"})
  .replace(/\[eq:([\w.-]+)\]/g,function(m,id){keep.push(eqRef(id,edit));return "\u0003"+(keep.length-1)+"\u0004"})
  .replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|mailto:[^\s)]+)\)/g,function(m,t,u){
   links.push('<a href="'+u+'" target="_blank" rel="noopener noreferrer">'+fmt(t)+'</a>');return "\u0000"+(links.length-1)+"\u0001";
  });
 return fmt(h).replace(/\u0000(\d+)\u0001/g,function(m,i){return links[+i]}).replace(/\u0003(\d+)\u0004/g,function(m,i){return keep[+i]}).replace(/\u0002/g,"$");
}
/* opciones de un bloque entre llaves: {derecha,grande} */
function blkOpts(s){
 var o={};String(s||"").toLowerCase().split(/[\s,;]+/).forEach(function(w){
  if(/^(izquierda|centro|derecha)$/.test(w))o.a=w;
  else if(/^(chico|mediano|grande)$/.test(w))o.z=w;
  else if(/^n=[\w.-]+$/.test(w))o.n=w.slice(2);
 });
 return o;
}
function tblCells(l){
 l=l.trim();if(l.charAt(0)==="|")l=l.slice(1);
 var out=[],cur="";
 for(var i=0;i<l.length;i++){var c=l.charAt(i);if(c==="\\"&&l.charAt(i+1)==="|"){cur+="|";i++}else if(c==="|"){out.push(cur.trim());cur=""}else cur+=c}
 if(cur.trim()!==""||!out.length)out.push(cur.trim());
 return out;
}
/* el error anterior dejó guardados textos con entidades repetidas (&amp;amp;#39;): se vuelven a leer como el signo */
var ENT={"quot":'"',"#39":"'","amp":"&","lt":"<","gt":">"};
function desEsc(t){return String(t).replace(/&(?:amp;)*(quot|#39|amp|lt|gt);/g,function(m,k){return ENT[k]})}
function parseBody(t){
 return desEsc(t).replace(/\r/g,"").split(/\n{2,}/).map(function(c){return c.trim()}).filter(Boolean).map(function(c){
  var m;
  if((m=/^(#{2,5}) ([\s\S]+)$/.exec(c)))return {t:"h",l:m[1].length-1,x:m[2].replace(/\s*\n\s*/g," ").trim()};
  if(/^> /.test(c))return {t:"q",x:c.replace(/^> ?/gm,"").replace(/\n/g," ").trim()};
  var ls=c.split("\n");
  if(ls.length&&ls.every(function(l){return /^- /.test(l)}))return {t:"l",o:false,x:ls.map(function(l){return l.slice(2).trim()})};
  if(ls.length&&ls.every(function(l){return /^\d+[.)] /.test(l)}))return {t:"l",o:true,x:ls.map(function(l){return l.replace(/^\d+[.)] /,"").trim()})};
  if(ls.length&&ls.every(function(l){return /^\[\^[\w-]+\]:/.test(l)}))return {t:"fd",x:ls.map(function(l){var q=/^\[\^([\w-]+)\]:\s*(.*)$/.exec(l);return {id:q[1],x:q[2]}})};
  var tcap="";
  if(ls.length>1&&/^: /.test(ls[0])){tcap=ls[0].slice(2).trim();ls=ls.slice(1)}
  if(ls.length&&ls.every(function(l){return /^\|.*\|?$/.test(l.trim())})){
   var rows=ls.map(tblCells),head=null;
   if(rows.length>1&&rows[1].length&&rows[1].every(function(x){return /^:?-{2,}:?$/.test(x)})){head=rows[0];rows=rows.slice(2)}
   return {t:"tb",head:head,rows:rows,cap:tcap};
  }
  if((m=/^\$\$([\s\S]+)\$\$(?:[ \t]*\{([^}]*)\})?(?:[ \t]*\((\d{1,3})\))?$/.exec(c))){var mo=blkOpts(m[2]);if(m[3]&&!mo.n)mo.n=m[3];return {t:"m",x:m[1].trim(),o:mo}}
  if((m=/^([^$]{0,14})\$([^$]+)\$\s*\((\d{1,3})\)$/.exec(c))&&/^[\sA-Za-z0-9=+\-*\/().,]*$/.test(m[1])&&!/[a-z]{3,}/.test(m[1]))return {t:"m",x:((m[1].trim()?m[1].trim()+" ":"")+m[2]).trim(),o:{n:m[3]}};
  if((m=/^!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)(?:[ \t]*\{([^}]*)\})?$/.exec(c))){var io={};(m[3]||"").split(",").forEach(function(q){q=q.trim();var w=/^w\s*=\s*(\d{1,3})$/.exec(q);if(w)io.w=Math.max(15,Math.min(100,+w[1]));else if(q==="izquierda"||q==="derecha")io.a=q});return {t:"i",x:m[1],u:m[2],o:io}}
  if((m=/^@deco\s+([a-z0-9-]{3,40})(?:[ \t]*\{([^}]*)\})?$/.exec(c)))return {t:"d",x:m[1],o:blkOpts(m[2])};
  if((m=/^@video\s+(\S+)$/.exec(c))){var e=embedUrl(m[1]);if(e)return {t:"v",u:e,r:m[1]}}
  if((m=/^@tuit\s+(https:\/\/(?:www\.|mobile\.)?(?:twitter|x)\.com\/\w{1,15}\/status\/(\d{5,25}))\S*$/.exec(c)))return {t:"t",id:m[2],u:m[1]};
  return {t:"p",x:c.replace(/\n/g," ")};
 });
}
function bodyHTML(n,book,edit){
 var bl=fake(n).blocks,defs=[],map=Object.create(null);
 bl.forEach(function(b){if(b.t==="fd")b.x.forEach(function(d){if(!map[d.id]){defs.push(d);map[d.id]=defs.length}})});
 var pm=FNMAP,pn=FNNID;FNMAP=map;FNNID=n.id||"";
 try{
  var html=bl.map(function(b){
   if(b.t==="fd")return "";
   if(b.t==="h"){var hl=b.l||1;return '<h'+(hl+1)+' class="'+(book?"b-":"")+(hl===1?"sub":"sub"+hl)+'">'+esc(b.x.replace(/^\*+|\*+$/g,""))+'</h'+(hl+1)+'>'}
   if(b.t==="q"){
    if(edit)return '<blockquote class="pull"><p>'+inline(b.x,true)+'</p></blockquote>';
    if(b.x.split(/\s+/).length>=40)return '<blockquote class="cita-larga"><p>'+inline(b.x)+'</p></blockquote>';
    return book?'<blockquote class="b-quote"><img src="assets/svg/comillas-cuero.svg" alt="" width="28" height="22"><p>'+inline(b.x)+'</p></blockquote>':'<blockquote class="pull"><img src="assets/svg/comillas-cuero.svg" alt="" width="40" height="32"><p>'+inline(b.x)+'</p></blockquote>';
   }
   if(b.t==="i")return '<figure class="fig"'+((b.o&&b.o.w&&b.o.w<100)?' data-w="'+b.o.w+'" style="width:'+b.o.w+'%"':'')+((b.o&&b.o.a)?' data-align="'+b.o.a+'"':'')+(edit?' contenteditable="false" data-src="'+esc(b.u)+'"':'')+'><img src="'+esc(b.u)+'" alt="'+esc(b.x)+'"'+(edit?'':' loading="lazy" tabindex="0"')+'>'+(edit?'<figcaption contenteditable="true" data-ph="Pie de foto (opcional)">'+esc(b.x)+'</figcaption>':(b.x?'<figcaption>'+esc(b.x)+'</figcaption>':''))+'</figure>';
   if(b.t==="v")return '<div class="video"'+(edit?' contenteditable="false" draggable="true" data-raw="'+esc(b.r||b.u)+'"':'')+'><iframe src="'+esc(b.u)+'" title="Video" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" allow="encrypted-media; picture-in-picture; fullscreen"></iframe></div>';
   if(b.t==="t"){
    if(edit)return '<div class="tuit ed" contenteditable="false" draggable="true" data-raw="'+esc(b.u)+'"><span>Tuit incrustado: '+esc(b.u)+'</span></div>';
    return '<div class="tuit"><iframe src="https://platform.twitter.com/embed/Tweet.html?id='+esc(b.id)+'&dnt=true&lang=es&theme=light" title="Publicación de X" loading="lazy" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe><a class="tuit-a" href="'+esc(b.u)+'" target="_blank" rel="noopener noreferrer">Ver en X</a></div>';
   }
   if(b.t==="l")return '<'+(b.o?"ol":"ul")+' class="lst">'+b.x.map(function(x){return '<li>'+inline(x,edit)+'</li>'}).join("")+'</'+(b.o?"ol":"ul")+'>';
   if(b.t==="m"){var mh=mathSpan(b.x,true,edit),ex="";if(b.o&&b.o.a)ex+=' data-align="'+b.o.a+'"';if(b.o&&b.o.n)ex+=' data-eq="'+esc(b.o.n)+'" id="eq-'+esc(n.id||"")+'-'+esc(b.o.n)+'"';return ex?mh.replace('class="jr-math blk"','class="jr-math blk"'+ex):mh}
   if(b.t==="d")return '<div class="deco-w" data-deco="'+esc(b.x)+'"'+((b.o&&b.o.a)?' data-align="'+b.o.a+'"':'')+((b.o&&b.o.z)?' data-size="'+b.o.z+'"':'')+(edit?' contenteditable="false" draggable="true"':' aria-hidden="true"')+'><img src="assets/svg/'+esc(b.x)+'.svg" alt="" draggable="false"></div>';
   if(b.t==="tb"){
    var NUM=/^[-\u2212+]?\s*\d[\d.,]*\s*%?$/,all=(b.head?[b.head]:[]).concat(b.rows),nc=Math.max.apply(null,all.map(function(r){return r.length})),isn=[];
    for(var ci=0;ci<nc;ci++){var vals=b.rows.map(function(r){return r[ci]||""}).filter(Boolean);isn.push(vals.length>0&&vals.every(function(v){return NUM.test(v)}))}
    var cell=function(tag,x,i){return '<'+tag+(isn[i]?' class="n"':'')+(edit?' contenteditable="true"':'')+'>'+inline(x,edit)+'</'+tag+'>'};
    return '<figure class="tblfig"'+(edit?' contenteditable="false"':'')+'>'+((edit||b.cap)?'<figcaption'+(edit?' contenteditable="true" data-ph="Título de la tabla (opcional)"':'')+'>'+esc(b.cap||"")+'</figcaption>':'')+'<div class="tbl"'+(edit?'':' role="region" aria-label="'+esc(b.cap||"Tabla")+'" tabindex="0"')+'><table>'+(b.head?'<thead><tr>'+b.head.map(function(x,i){return cell("th",x,i)}).join("")+'</tr></thead>':'')+'<tbody>'+b.rows.map(function(r){return '<tr>'+r.map(function(x,i){return cell("td",x,i)}).join("")+'</tr>'}).join("")+'</tbody></table></div></figure>';
   }
   return '<p>'+(n.real?inline(b.x,edit):esc(b.x))+'</p>';
  }).join("");
  if(defs.length){
   html+='<section class="fnotes"'+(edit?' contenteditable="false"':' aria-label="Notas al pie"')+'><p class="lbl">Notas al pie</p><ol>'+defs.map(function(d){
    var id=esc(d.id);
    return edit?'<li data-id="'+id+'" contenteditable="true">'+inline(d.x,true)+'</li>':'<li id="fn-'+esc(n.id||"")+'-'+id+'"><span>'+inline(d.x)+'</span> <a class="fnback" href="#fnr-'+esc(n.id||"")+'-'+id+'" data-fn="fnr-'+esc(n.id||"")+'-'+id+'" aria-label="Volver al texto">'+BACK_ICON+'</a></li>';
   }).join("")+'</ol></section>';
  }
  return html;
 }finally{FNMAP=pm;FNNID=pn}
}
/* para el editor del panel: el mismo dibujo que ve el lector, con los bloques editables */
window.JRBody={html:function(t){return bodyHTML({real:true,id:"ed",cuerpo:t||""},false,true)}};

/* KaTeX se carga recién cuando hay una ecuación en pantalla */
var kxP=null,kxFail=false;
function loadKatex(){
 if(window.katex)return Promise.resolve(window.katex);
 if(kxP)return kxP;
 kxP=new Promise(function(res,rej){
  var l=document.createElement("link");l.rel="stylesheet";l.href="assets/vendor/katex.min.css";document.head.appendChild(l);
  var s=document.createElement("script");s.src="assets/vendor/katex.min.js";
  s.onload=function(){window.katex?res(window.katex):rej()};s.onerror=rej;document.head.appendChild(s);
 });
 kxP.catch(function(){kxFail=true});
 return kxP;
}
function renderMath(){
 if(kxFail)return;
 var els=document.querySelectorAll(".jr-math:not([data-ok])");if(!els.length)return;
 loadKatex().then(function(k){
  [].forEach.call(document.querySelectorAll(".jr-math:not([data-ok])"),function(el){
   try{el.innerHTML=k.renderToString(el.dataset.tex||"",{displayMode:!!el.dataset.display,throwOnError:false,strict:"ignore",trust:false,maxExpand:300,output:"htmlAndMathml"});el.dataset.ok="1"}
   catch(e){el.dataset.ok="err";el.classList.add("err")}
  });
 },function(){});
}
var mathT=0;
new MutationObserver(function(){clearTimeout(mathT);mathT=setTimeout(renderMath,60)}).observe(document.body,{childList:true,subtree:true});
window.JRRenderMath=renderMath;

/* nota al pie: el salto no cambia la dirección; resalta el destino un momento */
document.addEventListener("click",function(e){
 var a=e.target.closest&&e.target.closest("a[data-fn],a[data-eqgo]");if(!a||a.closest(".wys"))return;
 e.preventDefault();
 var t=document.getElementById(a.getAttribute("data-fn")||a.getAttribute("data-eqgo"));if(!t)return;
 t.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"center"});
 if(!t.hasAttribute("tabindex"))t.setAttribute("tabindex","-1");
 try{t.focus({preventScroll:true})}catch(x){}
 t.classList.add("hl");setTimeout(function(){t.classList.remove("hl")},2000);
});
/* Zoom: la página queda fija (no se agranda ni se mueve con el pellizco). Se puede agrandar el texto de un artículo
   pellizcando sobre él o con los botones A− / A+, y las imágenes se amplían tocándolas (con pellizco propio). */
var RS=1;try{RS=parseFloat(localStorage.getItem("jr-rs"))||1}catch(e){}
function setRS(v,keep){RS=Math.max(.85,Math.min(2.2,v));html.style.setProperty("--rs",RS.toFixed(3));if(!keep)try{localStorage.setItem("jr-rs",RS.toFixed(2))}catch(e){}}
setRS(RS,true);
document.addEventListener("click",function(e){
 var fo=e.target.closest&&e.target.closest("[data-fo]");if(fo){location.hash=fo.dataset.fo==="vos"?"feed":"feed?orden="+fo.dataset.fo;return}
 var b=e.target.closest&&e.target.closest("[data-zoom]");if(!b)return;
 setRS(RS+(+b.dataset.zoom)*.15);sr("Texto al "+Math.round(RS*100)+" %");
});
function dist(t){return Math.hypot(t[0].clientX-t[1].clientX,t[0].clientY-t[1].clientY)}
(function(){
 var d0=0,r0=1;
 document.addEventListener("touchstart",function(e){
  if(e.touches.length===2&&e.target.closest&&e.target.closest(".art .body,.art .dek,.art-title")){d0=dist(e.touches);r0=RS}else d0=0;
 },{passive:true});
 document.addEventListener("touchmove",function(e){
  if(e.touches.length!==2){return}
  if(e.cancelable)e.preventDefault();
  if(d0)setRS(r0*dist(e.touches)/d0,true);
 },{passive:false});
 document.addEventListener("touchend",function(e){if(d0&&e.touches.length<2){d0=0;try{localStorage.setItem("jr-rs",RS.toFixed(2))}catch(x){}}},{passive:true});
 /* Safari de iPhone ignora maximum-scale: se frenan sus eventos de pellizco de página */
 ["gesturestart","gesturechange","gestureend"].forEach(function(n){document.addEventListener(n,function(e){if(!(e.target.closest&&e.target.closest(".lb")))e.preventDefault()})});
})();
function openLightbox(img){
 var o=document.createElement("div");o.className="lb";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-label","Imagen ampliada");
 o.innerHTML='<button class="lb-x" type="button" aria-label="Cerrar">Cerrar</button><img src="'+esc(img.currentSrc||img.src)+'" alt="'+esc(img.alt||"")+'" draggable="false">';
 var prev=document.activeElement,im=o.querySelector("img"),sc=1,tx=0,ty=0,pts={},p0=0,s0=1,moved=false,last=0;
 function ap(){im.style.transform="translate("+tx+"px,"+ty+"px) scale("+sc+")"}
 function clamp(){if(sc<=1){tx=0;ty=0;return}var mx=im.offsetWidth*(sc-1)/2,my=im.offsetHeight*(sc-1)/2;tx=Math.max(-mx,Math.min(mx,tx));ty=Math.max(-my,Math.min(my,ty))}
 function close(){o.remove();document.removeEventListener("keydown",key,true);document.documentElement.classList.remove("lb-open");try{prev&&prev.focus&&prev.focus()}catch(x){}}
 function key(ev){if(ev.key==="Escape"){ev.preventDefault();close()}else if(ev.key==="Tab"){ev.preventDefault();o.querySelector(".lb-x").focus()}else if(ev.key==="+"||ev.key==="="){sc=Math.min(4,sc+.5);clamp();ap()}else if(ev.key==="-"){sc=Math.max(1,sc-.5);clamp();ap()}}
 o.addEventListener("pointerdown",function(ev){if(ev.target.closest(".lb-x"))return;pts[ev.pointerId]=[ev.clientX,ev.clientY];moved=false;if(Object.keys(pts).length===2){var k=Object.keys(pts);p0=Math.hypot(pts[k[0]][0]-pts[k[1]][0],pts[k[0]][1]-pts[k[1]][1]);s0=sc}try{o.setPointerCapture(ev.pointerId)}catch(x){}});
 o.addEventListener("pointermove",function(ev){
  var q=pts[ev.pointerId];if(!q)return;var k=Object.keys(pts);
  if(k.length===2){pts[ev.pointerId]=[ev.clientX,ev.clientY];var d=Math.hypot(pts[k[0]][0]-pts[k[1]][0],pts[k[0]][1]-pts[k[1]][1]);if(p0){sc=Math.max(1,Math.min(4,s0*d/p0));clamp();ap()}moved=true}
  else if(sc>1){tx+=ev.clientX-q[0];ty+=ev.clientY-q[1];pts[ev.pointerId]=[ev.clientX,ev.clientY];clamp();ap();moved=true}
  else if(Math.abs(ev.clientX-q[0])+Math.abs(ev.clientY-q[1])>8)moved=true;
 });
 function up(ev){delete pts[ev.pointerId]}
 o.addEventListener("pointerup",function(ev){
  up(ev);if(moved)return;
  if(ev.target.closest(".lb-x")){close();return}
  var now=Date.now();if(now-last<320){sc=sc>1?1:2.5;clamp();ap();last=0}else{last=now;setTimeout(function(){if(last&&Date.now()-last>=300&&sc<=1&&o.parentNode){last=0;close()}},330)}
 });
 o.addEventListener("pointercancel",up);
 o.addEventListener("wheel",function(ev){ev.preventDefault();sc=Math.max(1,Math.min(4,sc*(ev.deltaY<0?1.12:.9)));clamp();ap()},{passive:false});
 o.querySelector(".lb-x").addEventListener("click",close);
 document.addEventListener("keydown",key,true);
 document.body.appendChild(o);document.documentElement.classList.add("lb-open");o.querySelector(".lb-x").focus();
}
document.addEventListener("click",function(e){
 var im=e.target.closest&&e.target.closest(".body .fig img");if(!im||im.closest(".wys"))return;
 openLightbox(im);
});
document.addEventListener("keydown",function(e){
 if((e.key==="Enter"||e.key===" ")&&e.target.matches&&e.target.matches(".body .fig img")&&!e.target.closest(".wys")){e.preventDefault();openLightbox(e.target)}
});

/* los tuits avisan su alto real por mensaje: se ajusta el marco para que no queden cortados */
addEventListener("message",function(e){
 if(e.origin!=="https://platform.twitter.com")return;
 var d=e.data;try{if(typeof d==="string")d=JSON.parse(d)}catch(x){return}
 var m=d&&d["twttr.embed"];if(!m||m.method!=="twttr.private.resize"||!m.params||!m.params[0])return;
 var h=+m.params[0].height;if(!(h>50&&h<3000))return;
 $$(".tuit iframe").forEach(function(f){if(f.contentWindow===e.source)f.style.height=Math.ceil(h)+"px"});
});
/* vista previa para el panel del equipo: la misma maqueta que ve el lector */
window.JRPreview=function(n){var o=Object.assign({id:"vista-previa",tags:[],min:1,real:true},n);o.real=true;return '<div class="preview">'+articleHTML(o,0,null)+'</div>'};

/* ---------- Lectura: una nota por pantalla y pase al estilo feed ----------
   Al llegar al final de una nota aparece una bola con flecha. Si seguís deslizando hacia abajo, su aro se va llenando
   y cuando se completa pasa a la nota siguiente. Arriba hay lo mismo, hacia la nota anterior. */
var queue=[],cur=0,view="portada",streamMode="feed",busy=false,gen=0;
function related(id){var b=byId(id);return NOTES.filter(function(n){return n.id!==id}).map(function(n,i){return {n:n,i:i,s:n.tags.filter(function(t){return b.tags.indexOf(t)>-1}).length*2+(n.linea===b.linea?1:0)-(READ[n.id]?50:0)}}).sort(function(a,b){return b.s-a.s||a.i-b.i}).map(function(x){return x.n})}
var SHARE_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg>';
var BOOK_ICON='<svg class="bk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z"/></svg>';
var DEF_NAME="Leer más tarde";
var HEART_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20.5S3.5 15 3.5 9A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8.5 2c0 6-8.5 11.5-8.5 11.5z"/></svg>';
var SAVE_ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
function admBar(n){
 var ix=NOTES.map(function(x){return x.id}).indexOf(n.id),last=NOTES.length-1;
 return '<div class="adm-bar" role="group" aria-label="Herramientas del equipo"><span class="lbl">Equipo</span><a class="btn btn-line sm" href="#admin?editar='+encodeURIComponent(n.id)+'">Editar esta nota</a>'+
  '<button class="btn btn-line sm" type="button" data-amv="up" data-id="'+esc(n.id)+'"'+(ix<=0?" disabled":"")+'>Subir en el feed</button>'+
  '<button class="btn btn-line sm" type="button" data-amv="down" data-id="'+esc(n.id)+'"'+(ix<0||ix>=last?" disabled":"")+'>Bajar en el feed</button>'+
  '<button class="btn btn-line sm" type="button" data-amv="top" data-id="'+esc(n.id)+'"'+(ix<=0?" disabled":"")+'>Poner en portada</button></div>';
}
document.addEventListener("click",function(e){
 var b=e.target.closest&&e.target.closest("[data-amv]");if(!b||!JRX.admin||!JRX.adminReorder)return;
 var ids=NOTES.map(function(x){return x.id}),ix=ids.indexOf(b.dataset.id);if(ix<0)return;
 var it=ids.splice(ix,1)[0],k=b.dataset.amv;
 if(k==="up")ids.splice(Math.max(0,ix-1),0,it);else if(k==="down")ids.splice(ix+1,0,it);else ids.unshift(it);
 b.disabled=true;JRX.adminReorder(ids).then(function(){location.reload()},function(){b.disabled=false;b.textContent="No se pudo mover"});
});
/* "Denise Cabaud" → "Cabaud, D."; si ya viene "Apellido, Nombre" se respeta el apellido */
function apellidoN(a){
 var ini=function(x){return x.split(/[\s-]+/).filter(Boolean).map(function(w){return w.charAt(0).toUpperCase()+"."}).join(" ")};
 var c=a.indexOf(",");if(c>0)return a.slice(0,c).trim()+", "+ini(a.slice(c+1));
 var w=a.trim().split(/\s+/);if(w.length<2)return a.trim();
 var k=w.length-1;while(k>1&&/^(de|del|la|las|los|van|von|da|di|y)$/i.test(w[k-1])){k-=/^y$/i.test(w[k-1])?2:1}
 k=Math.max(1,k);
 return w.slice(k).join(" ")+", "+ini(w.slice(0,k).join(" "));
}
/* APA 7.ª: dentro de un número va como artículo de revista (año); suelta, como publicación en el sitio (fecha completa y título en cursiva) */
function citaHTML(n,vol,num){
 var d=n.pub?new Date(n.pub):null;if(d&&isNaN(d))d=null;
 var anio=d?String(d.getFullYear()):ph("[AÑO]");
 var fecha=vol?anio:anio+", "+(d?esc(d.toLocaleDateString("es-AR",{day:"numeric",month:"long"})):ph("[DÍA Y MES]"));
 var t=String(n.titulo).trim(),punto=/[.?!]$/.test(t)?" ":". ",rev="Junto";
 var obra=vol?esc(t)+punto+"<em>"+rev+", "+esc(vol)+"</em>("+esc(num)+"). ":"<em>"+esc(t)+"</em>"+punto+rev+". ";
 var autor=n.autor?(n.autor.charAt(0)==="["?ph("[APELLIDO, N.]"):esc(apellidoN(n.autor))):"Anónimo.";
 return autor+" ("+fecha+"). "+obra+(n.real?esc(shareUrl(n.id)):ph("[ENLACE]"));
}
function articleHTML(n,idx,prev){
 var chain="";
 if(idx>0){var sh=n.tags.filter(function(t){return prev.tags.indexOf(t)>-1})[0];chain='<div class="chain">'+(READ[n.id]&&!READ[prev.id]?"Ya leíste todo lo nuevo · Lo que sigue lo leíste antes":"Siguiente nota · "+(sh?"Porque leíste sobre "+esc(sh):"Más de "+n.linea.toLowerCase()))+'</div>'}
 var it=issueTag(n),f=fake(n);
 return chain+'<article class="art" data-id="'+n.id+'" aria-labelledby="t-'+n.id+'">'+
 '<p class="kicker"><span class="'+lineCls(n)+'">'+n.linea+'</span><span data-meter="'+n.nivel+'"></span><span class="lvname">'+LV[n.nivel]+'</span>'+rdaTag(n)+'</p>'+
 '<h1 class="art-title" id="t-'+n.id+'" tabindex="-1">'+esc(n.titulo)+'</h1>'+
 '<p class="byline">'+authorHTML(n,true)+' · '+fechaNota(n)+' · '+n.min+' min de lectura'+statLine(n)+(isNew(n)?' · <b class="badge">Nueva</b>':'')+(it?' · <a href="#numeros">'+it+'</a>':'')+'</p>'+
 '<div class="art-tools">'+(n.real?'<span class="shr"><button class="share" type="button" data-share="'+n.id+'" aria-expanded="false">'+SHARE_ICON+'<span>Compartir</span></button><span class="shr-menu" role="group" aria-label="Cómo compartir" hidden>'+redes(n)+'<button type="button" data-share-link="'+n.id+'">Más opciones</button><button type="button" data-share-pdf="'+n.id+'">PDF del artículo</button></span></span>':'')+saveBtn(n)+(JRX.enabled&&n.real?likeBtn(n):'')+'<span class="zoom" role="group" aria-label="Tamaño del texto"><button type="button" data-zoom="-1" aria-label="Achicar el texto">A<span aria-hidden="true">−</span></button><button type="button" data-zoom="1" aria-label="Agrandar el texto">A<span aria-hidden="true">+</span></button></span></div>'+
 (n.real&&JRX.admin?admBar(n):'')+
 (n.img&&/^https:\/\//.test(n.img)?'<figure class="fig cover-img"><img src="'+esc(n.img)+'" alt="" loading="eager"></figure>':'')+
 '<div class="dek"><p class="lbl">Resumen'+(n.real?'':' '+ph("[LOREM IPSUM]"))+'</p><p>'+esc(f.resumen)+'</p><ul class="tags" aria-label="Temas">'+n.tags.map(function(t){return '<li><a class="tagchip" href="#portada?tema='+encodeURIComponent(t)+'">'+esc(t)+'</a></li>'}).join("")+'</ul></div>'+
 '<div class="body">'+bodyHTML(n,false)+'</div>'+
 '<aside class="cite" aria-label="Cómo citar"><p class="lbl">Cómo citar</p><p id="c-'+n.id+'">'+citaHTML(n,(issueOf[n.id]||{}).vol,(issueOf[n.id]||{}).n)+'</p><button class="btn btn-line" type="button" data-copy="c-'+n.id+'">Copiar cita</button></aside></article>';
}
/* el texto de las notas se baja de a una (y la siguiente de antemano), no todas juntas al abrir el sitio */
function bodyReady(n){return !n||!n.real||n._b===1||!JRX.noteBodies}
function loadBodies(ids){
 var need=(ids||[]).map(byId).filter(function(n){return n&&!bodyReady(n)});
 if(!need.length)return Promise.resolve();
 return JRX.noteBodies(need.map(function(n){return n.id})).then(function(m){need.forEach(function(n){if(m[n.id]!==undefined){n.cuerpo=m[n.id];n._f=null;n._b=1}})},function(){});
}
function showArt(i,dir){
 if(i<0||i>=queue.length||busy)return;
 var s=$("#stream"),old=s.firstElementChild,g=gen;
 function swap(){
  if(g!==gen)return;
  cur=i;var n=byId(queue[i]);
  s.innerHTML=articleHTML(n,i,i?byId(queue[i-1]):null);hydrate(s);
  var art=s.querySelector(".art");if(dir&&!reduce.matches)art.classList.add(dir>0?"in-up":"in-down");
  window.scrollTo(0,0);resetPull();busy=false;updateNext();
  document.title=n.titulo+" · Junto";watchView(n.id);updateAdminBar();
  if(streamMode==="nota"&&!enNota(n.id)){try{history.replaceState(null,"",raiz()+"#nota-"+n.id)}catch(e){}}
  var h=$(".art-title",s);if(h&&dir)try{h.focus({preventScroll:true})}catch(e){}
  onScroll();
 }
 var go=function(){
  if(old&&dir&&!reduce.matches){busy=true;old.classList.add(dir>0?"out-up":"out-down");setTimeout(swap,280)}else swap();
  loadBodies([queue[i+1]]);
 };
 var n0=byId(queue[i]);
 if(bodyReady(n0))go();
 else{busy=true;loadBodies([queue[i]]).then(function(){busy=false;if(g!==gen)return;if(bodyReady(n0))go();else{toast("No se pudo cargar la nota. Probá de nuevo.");if(!s.firstElementChild)location.hash="#portada"}})}
}
function feedOrder(){
 var l=ordered(FEEDSORT==="vos"?"":FEEDSORT),ids=Object.keys(FAV);
 if(FEEDSORT==="vos"&&ids.length){
  var tags={},lines={},idx={};NOTES.forEach(function(n,i){idx[n.id]=i});
  ids.forEach(function(id){var n=byId(id);if(!n)return;n.tags.forEach(function(t){tags[t]=(tags[t]||0)+1});lines[n.linea]=(lines[n.linea]||0)+1});
  var sc=function(n){return n.tags.reduce(function(a,t){return a+(tags[t]||0)},0)*2+(lines[n.linea]||0)-(FAV[n.id]?100:0)};
  l.sort(function(a,b){return sc(b)-sc(a)||idx[a.id]-idx[b.id]});
 }
 /* primero lo que todavía no leíste; lo leído va al final */
 var un=l.filter(function(n){return !READ[n.id]}),rd=l.filter(function(n){return READ[n.id]});
 return un.concat(rd).map(function(n){return n.id});
}
function buildStream(id){
 gen++;streamMode=id?"nota":"feed";
 queue=id?[id].concat(related(id).map(function(n){return n.id})):feedOrder();
 var fn=$("#feed-note"),un=NOTES.filter(function(n){return !READ[n.id]}).length;
 fn.hidden=streamMode!=="feed";
 fn.textContent=un?(un===1?"Hay 1 nota que todavía no leíste.":"Hay "+un+" notas que todavía no leíste.")+" Van primero."+(FEEDSORT==="vos"&&Object.keys(FAV).length?" Ordenadas según lo que guardaste.":""):"Estás al día: lo que sigue ya lo leíste.";
 var fs=$("#feed-sort");fs.hidden=streamMode!=="feed";$$("[data-fo]",fs).forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.fo===FEEDSORT))});
 busy=false;$("#stream").innerHTML="";showArt(0,0);
}
function updateNext(){
 var last=cur>=queue.length-1,nid=queue[cur+1],pid=queue[cur-1];
 $("#fin").hidden=!last;
 if(last){var al=NOTES.every(function(n){return READ[n.id]||n.id===queue[cur]});$("#h-fin").textContent=al?"Estás al día.":"Llegaste al final.";$("#fin-p").textContent=al?"Leíste todo lo publicado. Cuando salga una nota nueva, va a aparecer primero.":"Si tenés algo para decir, el próximo número se arma con piezas como la tuya."}
 var pn=$("#pull-next"),pp=$("#pull-prev");
 pn.hidden=last;pp.hidden=cur===0;
 if(nid)$(".pull-t",pn).textContent=byId(nid).titulo;
 if(pid)$(".pull-t",pp).textContent=byId(pid).titulo;
 var up=queue.slice(cur+1,cur+5);
 $("#rail-list").innerHTML=up.map(function(id){var n=byId(id);return '<li><a href="#nota-'+id+'" data-goto="'+id+'"><span class="rl">'+n.linea+' · '+LV[n.nivel]+'</span><span class="rt">'+esc(n.titulo)+'</span></a></li>'}).join("");
 var go=$("#rail-go");if(!nid){go.href="#enviar";go.firstChild.textContent="Enviar mi pieza "}else{go.href="#nota-"+nid;go.firstChild.textContent="Siguiente nota "}
}
function goTo(id){var i=queue.indexOf(id);if(i<0)return false;showArt(i,i>cur?1:-1);return true}
document.addEventListener("click",function(e){
 var g=e.target.closest("[data-goto]");if(g&&view==="nota"){if(goTo(g.dataset.goto))e.preventDefault()}
 if(e.target.closest("#rail-go")&&view==="nota"){var nid=queue[cur+1];if(nid){e.preventDefault();showArt(cur+1,1)}}
});

/* bola de pase: aro que se llena al deslizar más allá del final (o del principio) de la nota */
var P={d:0,p:0,t0:0,base:null,raf:0,timer:0};
function ringEl(d){if(view==="portada")return d>0?$("#home-pull"):null;return $(d>0?"#pull-next":"#pull-prev")}
function setRing(d,p){var el=ringEl(d);if(!el)return;el.style.setProperty("--p",p.toFixed(3));el.classList.toggle("on",p>0)}
function edge(d){if(view==="portada")return d>0&&innerHeight+scrollY>=document.documentElement.scrollHeight-3;return d>0?(innerHeight+scrollY>=document.documentElement.scrollHeight-3&&cur<queue.length-1):(scrollY<=1&&cur>0)}
function resetPull(){cancelAnimationFrame(P.raf);clearTimeout(P.timer);P.p=0;P.d=0;P.t0=0;P.base=null;setRing(1,0);setRing(-1,0)}
function decay(){
 cancelAnimationFrame(P.raf);
 (function step(){if(P.p<=0.001){P.p=0;setRing(P.d||1,0);setRing(-P.d||-1,0);return}P.p=Math.max(0,P.p-.045);setRing(P.d,P.p);P.raf=requestAnimationFrame(step)})();
}
function commit(d){
 if(busy)return;P.p=1;setRing(d,1);
 var go=function(){if(view==="portada"){P.p=0;setRing(1,0);location.hash="feed"}else showArt(cur+d,d)};
 reduce.matches?go():setTimeout(go,160);
}
function push(d,amount){
 if(busy)return;
 if(P.d!==d){P.d=d;P.p=0;setRing(-d,0)}
 P.p=Math.min(1,P.p+amount);setRing(d,P.p);
 if(P.p>=1)commit(d);
}
addEventListener("wheel",function(e){
 if((view!=="nota"&&view!=="portada")||busy||e.ctrlKey)return;
 var d=e.deltaY>0?1:-1;
 if(!edge(d)){if(P.p>0){P.t0=0;decay()}return}
 var now=performance.now();
 if(!P.t0||P.d!==d){P.t0=now;if(P.d!==d){P.d=d;P.p=0;setRing(-d,0)}}
 if(now-P.t0<280)return;
 var dy=Math.abs(e.deltaY)*(e.deltaMode===1?16:1);
 push(d,Math.min(dy,60)/420);
 clearTimeout(P.timer);P.timer=setTimeout(function(){P.t0=0;if(P.p<1)decay()},320);
},{passive:true});
var ty=0;
addEventListener("touchstart",function(e){if(view!=="nota"&&view!=="portada")return;ty=e.touches[0].clientY;P.base=null;P.d=0},{passive:true});
addEventListener("touchmove",function(e){
 if((view!=="nota"&&view!=="portada")||busy||e.touches.length>1)return;
 var y=e.touches[0].clientY,d=ty-y>0?1:-1;
 if(!edge(d)){P.base=null;return}
 if(P.base===null)P.base=y;
 var amount=((P.base-y)*d)/120;
 if(amount<=0){P.base=y;return}
 if(e.cancelable)e.preventDefault();
 if(P.d!==d){P.d=d;setRing(-d,0)}
 P.p=Math.min(1,amount);setRing(d,P.p);
},{passive:false});
function touchEnd(){if((view!=="nota"&&view!=="portada")||busy)return;if(P.p>=.98)commit(P.d);else if(P.p>0)decay();P.base=null}
addEventListener("touchend",touchEnd,{passive:true});addEventListener("touchcancel",touchEnd,{passive:true});
/* con el botón (o con Enter) el aro se llena solo */
document.addEventListener("click",function(e){
 var b=e.target.closest(".ball");if(!b||busy)return;
 var d=+b.dataset.dir;P.d=d;
 if(reduce.matches){commit(d);return}
 var t0=performance.now();
 (function step(t){var k=Math.min(1,(t-t0)/650);P.p=k;setRing(d,k);if(k<1)P.raf=requestAnimationFrame(step);else commit(d)})(t0);
});

/* el enlace que se comparte es la dirección propia de la nota (con vista previa); si todavía no existe, 404.html lleva igual a la nota */
function shareUrl(id){return location.origin+raiz()+"n/"+encodeURIComponent(id)+"/"}
/* Marca RDA: al tocar (o con Enter/espacio) se abre o cierra la explicación; tocar afuera o Esc la cierra */
function rdaClose(except){document.querySelectorAll("[data-rda].open").forEach(function(x){if(x!==except){x.classList.remove("open");x.setAttribute("aria-expanded","false")}})}
document.addEventListener("click",function(e){var r=e.target.closest("[data-rda]");rdaClose(r);if(!r)return;var o=!r.classList.contains("open");r.classList.toggle("open",o);r.setAttribute("aria-expanded",o?"true":"false")});
document.addEventListener("keydown",function(e){var r=e.target.closest&&e.target.closest("[data-rda]");if(r&&(e.key==="Enter"||e.key===" ")){e.preventDefault();r.click()}else if(e.key==="Escape")rdaClose(null)});
var INVITA="Te invito a leer esta nota en Junto";
/* LinkedIn: la publicación lleva los datos de la nota, su enlace (primero, para que arme la vista previa) y el del sitio */
function textoLI(n){return INVITA+":\n«"+n.titulo+"», de "+(n.autor||"autoría anónima")+".\n"+shareUrl(n.id)+"\n\nConocé la revista: https://www.juntoucema.com.ar"}
function redes(n){
 var url=shareUrl(n.id),movil=html.dataset.input==="touch";
 /* en computadora LinkedIn acepta el texto ya escrito; en el teléfono solo el enlace, así que el texto va copiado */
 var li=movil?"https://www.linkedin.com/sharing/share-offsite/?url="+encodeURIComponent(url):"https://www.linkedin.com/feed/?shareActive=true&text="+encodeURIComponent(textoLI(n));
 return '<a href="'+esc("https://wa.me/?text="+encodeURIComponent(INVITA+": "+url))+'" target="_blank" rel="noopener noreferrer">WhatsApp</a>'+
  '<a href="'+esc(li)+'" target="_blank" rel="noopener noreferrer" data-share-li="'+n.id+'">LinkedIn</a>';
}
function shareClose(except){$$(".shr-menu").forEach(function(m){if(m!==except&&!m.hidden){m.hidden=true;m.previousElementSibling.setAttribute("aria-expanded","false")}})}
document.addEventListener("keydown",function(e){if(e.key!=="Escape")return;var o=$$(".shr-menu").filter(function(m){return !m.hidden})[0];if(o){shareClose();o.previousElementSibling.focus()}});
document.addEventListener("click",function(e){
 var t=e.target.closest("[data-share]"),m=t&&t.nextElementSibling;shareClose(m);
 if(t){m.hidden=!m.hidden;t.setAttribute("aria-expanded",String(!m.hidden));return}
 var li=e.target.closest("[data-share-li]");if(li){var ln=byId(li.dataset.shareLi);if(ln&&navigator.clipboard)navigator.clipboard.writeText(textoLI(ln)).then(function(){toast("Texto y enlaces copiados: si no aparecen en LinkedIn, pegalos.")},function(){});return}
 var pdf=e.target.closest("[data-share-pdf]");if(pdf){var pn=byId(pdf.dataset.sharePdf);if(pn)articlePDF(pn);return}
 var b=e.target.closest("[data-share-link]");if(!b)return;
 var n=byId(b.dataset.shareLink);if(!n)return;
 var main=b.closest(".shr").querySelector("[data-share]"),url=shareUrl(n.id),lbl=main.lastChild;
 function copiado(){lbl.textContent="Enlace copiado";sr("Enlace copiado");setTimeout(function(){lbl.textContent="Compartir"},2200)}
 function copiar(){(navigator.clipboard?navigator.clipboard.writeText(url):Promise.reject()).then(copiado,function(){window.prompt("Copiá el enlace:",url)})}
 if(navigator.share){navigator.share({title:n.titulo,url:url}).catch(function(err){if(err&&err.name!=="AbortError")copiar()})}else copiar();
});

/* ---------- PDF de una nota: hoja de datos (al modo de los repositorios académicos) y el artículo ----------
   Se arma en #doc, que solo se ve al imprimir; "Guardar como PDF" lo hace el navegador. */
function docOff(){html.classList.remove("doc-print");var d=$("#doc");if(d)d.parentNode.removeChild(d)}
window.addEventListener("hashchange",docOff);
function docHTML(n){
 var i=issueOf[n.id],d=n.pub?new Date(n.pub):null,f=fake(n),url=esc(shareUrl(n.id));
 var fecha=d&&!isNaN(d)?esc(d.toLocaleDateString("es-AR",{day:"numeric",month:"long",year:"numeric"})):ph("[FECHA]");
 var fuente="Junto"+(i?", Vol. "+esc(i.vol)+", N.º "+esc(i.n):"")+", "+fecha;
 var body=bodyHTML({id:"doc-"+n.id,real:true,cuerpo:n.cuerpo},true);
 return '<section class="d-cover"><img class="d-logo" src="assets/img/circulo-tinta.webp" width="700" height="294" alt="Junto · Círculo de Ciencias Políticas · UCEMA">'+
  '<div class="d-data"><p class="d-title">'+esc(n.titulo)+'</p><p>Autoría: '+(n.autor?esc(n.autor):"Anónimo")+'</p><p>Fuente: <em>Junto</em>'+fuente.slice(5)+'</p><p class="d-rev">Revisión: '+meter(n.nivel)+' '+LV[n.nivel]+(n.rda?' · RDA':'')+'</p><p>Dirección estable: <a href="'+url+'">'+url+'</a></p></div>'+
  '<p class="d-about">Junto es la revista estudiantil del Círculo de Ciencias Políticas UCEMA, asociación de extensión y opinión de alumnos de la Universidad del CEMA creada en los términos del artículo 45° de su Estatuto Académico. Las posturas aquí expresadas pertenecen a quienes firman y no reflejan necesariamente las de la Comisión Directiva del Círculo, la revista o la Universidad del CEMA.</p>'+
  '<p class="d-about">El uso de este documento implica la aceptación de los términos y condiciones, disponibles en <a href="https://www.juntoucema.com.ar">https://www.juntoucema.com.ar</a>. Publicado bajo licencia <a href="https://creativecommons.org/licenses/by-nc-nd/4.0/deed.es">CC BY-NC-ND 4.0</a>.</p>'+
  '</section>'+
  '<section class="sheet d-art"><header class="b-head"><h1 class="b-title">'+esc(n.titulo)+'</h1><p class="b-by">'+(n.autor?esc(n.autor):"Anónimo")+'</p></header>'+
  (f.resumen?'<div class="d-abs"><h2>Resumen</h2><p>'+esc(f.resumen)+'</p>'+(n.tags&&n.tags.length?'<p class="d-kw"><em>Palabras clave:</em> '+n.tags.map(esc).join(", ")+'</p>':'')+'</div>':'')+
  '<div class="b-body">'+body+'</div></section>';
}
function docPage(){
 var ahora=new Date().toLocaleString("es-AR",{timeZone:"UTC",weekday:"short",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).replace(/["\\]/g,"");
 var pie='@bottom-center{content:"Este contenido se descargó de www.juntoucema.com.ar el '+ahora+' UTC\\A Su uso está sujeto a los términos y condiciones disponibles en https://www.juntoucema.com.ar";white-space:pre;text-align:center;font:8pt/1.35 "Times New Roman",Times,serif;color:#2a1f17}@bottom-left{content:none}@bottom-right{content:none}';
 var num='counter-increment:art;@top-right{content:counter(art);font:10pt Georgia,serif;color:#2a1f17}',css="";
 ["","left","right"].forEach(function(l){var p=l?":"+l:"";css+="@page doc"+p+"{"+num+pie+"}@page portada"+p+"{"+pie+"}"});
 var st=document.createElement("style");st.textContent=css;return st;
}
function articlePDF(n){
 toast("Preparando el PDF…");
 loadBodies([n.id]).then(function(){
  if(!bodyReady(n)){toast("No se pudo bajar el texto de la nota. Probá de nuevo.");return}
  docOff();
  /* se arma fuera de la página para que videos y tuits no lleguen a cargarse: en papel quedan como enlace */
  var t=document.createElement("template");t.innerHTML=docHTML(n);
  [].forEach.call(t.content.querySelectorAll(".video,.tuit"),function(v){
   var tw=v.querySelector(".tuit-a"),u=tw?tw.getAttribute("href"):v.querySelector("iframe").getAttribute("src"),q=document.createElement("p");
   u=u.replace("https://www.youtube-nocookie.com/embed/","https://youtu.be/").replace("https://player.vimeo.com/video/","https://vimeo.com/");
   q.className="d-link";q.textContent=(tw?"Publicación de X: ":"Video: ")+u;v.parentNode.replaceChild(q,v);
  });
  /* notas al pie y referencias a ecuaciones: enlaces dentro del propio documento (con <base>, "#…" solo saldría a la web) */
  var aqui=location.href.split("#")[0];
  [].forEach.call(t.content.querySelectorAll('a[href^="#"]'),function(a){a.setAttribute("href",aqui+a.getAttribute("href"))});
  /* la bibliografía va sin justificar, para que las direcciones largas no abran huecos */
  var enRefs=false;[].forEach.call(t.content.querySelectorAll(".b-body>*"),function(el){if(/^H\d$/.test(el.tagName))enRefs=/referencias|bibliograf/i.test(el.textContent);else if(enRefs&&el.tagName!=="SECTION")el.classList.add("d-ref")});
  var box=document.createElement("div");box.id="doc";box.appendChild(docPage());box.appendChild(t.content);document.body.appendChild(box);
  hydrate(box);html.classList.add("doc-print");
  var waits=[].map.call(box.querySelectorAll("img"),function(im){return im.complete?null:new Promise(function(r){im.onload=im.onerror=r})});
  if(box.querySelector(".jr-math"))waits.push(loadKatex().then(renderMath,function(){}));
  if(document.fonts&&document.fonts.ready)waits.push(document.fonts.ready);
  Promise.race([Promise.all(waits),new Promise(function(r){setTimeout(r,8000)})]).then(function(){
   var el=$("#toast");if(el)el.classList.remove("on");
   setTimeout(function(){window.print()},150);
  });
 });
}
function paintSave(id){
 var on=Lib.has(id);
 $$('[data-save="'+id+'"]').forEach(function(b){b.setAttribute("aria-pressed",String(on));var l=$(".sl",b);if(l)l.textContent=on?"Guardada":"Guardar"});
}
function paintLikes(){$$("[data-like]").forEach(function(b){var id=b.dataset.like,n=byId(id);b.setAttribute("aria-pressed",String(!!LIKED[id]));var c=$(".cnt",b);if(c&&n){var k=sv(n,"likes");c.textContent=k>0?k:""}})}
var toastT=0;
function toast(msg,label,fn){
 var t=$("#toast");if(!t){t=document.createElement("div");t.id="toast";t.setAttribute("role","status");document.body.appendChild(t)}
 t.innerHTML='<span></span>'+(label?'<button type="button">'+esc(label)+'</button>':'');$("span",t).textContent=msg;
 if(label)$("button",t).addEventListener("click",function(){t.classList.remove("on");fn&&fn()});
 t.classList.add("on");clearTimeout(toastT);toastT=setTimeout(function(){t.classList.remove("on")},label?6500:3500);
}
function openSheet(id){
 closeSheet();
 var o=document.createElement("div"),prev=document.activeElement;o.className="sheet-o";o.id="sheet";
 function draw(){
  var cur=Lib.data.map[id],opt=function(fid,name){return '<li><button type="button" class="fopt" data-f="'+esc(fid)+'" aria-pressed="'+(cur===fid)+'">'+(fid===""?BOOK_ICON:"")+esc(name)+'</button></li>'};
  o.innerHTML='<div class="sheet-b" role="dialog" aria-modal="true" aria-labelledby="sh-h"><p class="lbl" id="sh-h">Guardar en</p><ul class="fl">'+opt("",DEF_NAME)+Lib.data.folders.map(function(f){return opt(f.id,f.nombre)}).join("")+'</ul>'+
   (Lib.canFolders()?'<form class="fnew" novalidate><label class="vh" for="fn-in">Nueva carpeta</label><input id="fn-in" maxlength="40" placeholder="Nueva carpeta" autocomplete="off"><button class="btn btn-line sm" type="submit">Crear</button></form>':'')+
   '<div class="sheet-act"><button class="btn btn-line sm" type="button" data-rm>Quitar de guardadas</button><button class="btn btn-dark sm" type="button" data-close>Listo</button></div></div>';
  var f=$(".fopt[aria-pressed=true]",o)||$(".fopt",o);if(f)f.focus();
 }
 function key(ev){if(ev.key==="Escape"){ev.preventDefault();closeSheet()}}
 o.addEventListener("click",function(ev){
  var t=ev.target;
  if(t===o||t.closest("[data-close]")){closeSheet();return}
  var fo=t.closest(".fopt");
  if(fo){var fid=fo.dataset.f;Lib.set(id,fid).then(function(){try{localStorage.setItem("jr-lastfolder",fid)}catch(e){}paintSave(id);draw();sr("Guardada en "+(fid?Lib.folder(fid).nombre:DEF_NAME))},function(){sr("No se pudo guardar. Probá de nuevo.")});return}
  if(t.closest("[data-rm]")){Lib.remove(id).then(function(){paintSave(id);closeSheet();sr("Quitada de guardadas")},function(){sr("No se pudo quitar. Probá de nuevo.")})}
 });
 o.addEventListener("submit",function(ev){
  ev.preventDefault();var inp=$("#fn-in",o);
  Lib.addFolder(inp.value).then(function(f){return Lib.set(id,f.id).then(function(){try{localStorage.setItem("jr-lastfolder",f.id)}catch(e){}paintSave(id);draw();sr("Carpeta creada")})},function(){inp.focus()});
 });
 o._key=key;document.addEventListener("keydown",key);o._prev=prev;
 document.body.appendChild(o);draw();
}
function closeSheet(){
 var o=$("#sheet");if(!o)return;document.removeEventListener("keydown",o._key);o.remove();
 try{o._prev&&o._prev.focus&&o._prev.focus()}catch(e){}
 if(view==="cuenta")renderGuardadas();
}
document.addEventListener("click",function(e){
 var b=e.target.closest("[data-save]");if(!b)return;
 e.preventDefault();
 var id=b.dataset.save;
 if(Lib.has(id)){openSheet(id);return}
 var f=lastFolder();
 Lib.set(id,f).then(function(){
  paintSave(id);sr("Nota guardada");
  var fo=f&&Lib.folder(f);
  toast("Guardada en «"+(fo?fo.nombre:DEF_NAME)+"».",Lib.canFolders()?"Carpeta":"",function(){openSheet(id)});
  if(view==="cuenta")renderGuardadas();
 },function(){sr("No se pudo guardar. Probá de nuevo.")});
});
document.addEventListener("click",function(e){
 var b=e.target.closest("[data-like]");if(!b)return;
 var id=b.dataset.like,n=byId(id);if(!n)return;
 if(!JRX.user){try{localStorage.setItem("jr-next","nota-"+id)}catch(x){}location.hash="ingresar";return}
 var on=!LIKED[id];
 function apply(v){if(v)LIKED[id]=1;else delete LIKED[id];STATS[id]=STATS[id]||{lectores:0,likes:0};STATS[id].likes=Math.max(0,STATS[id].likes+(v?1:-1));paintLikes()}
 apply(on);sr(on?"Te gustó esta nota":"Quitaste tu me gusta");
 JRX.setLike(id,on).catch(function(){apply(!on);sr("No se pudo guardar tu me gusta. Probá de nuevo.")});
});

/* ---------- Guardadas (vista propia, con carpetas) ---------- */
var GF="all";
function renderGuardadas(){
 var ids=Object.keys(Lib.data.map),items=NOTES.filter(function(n){return Lib.has(n.id)});
 var inF=function(n,f){return f==="all"||Lib.data.map[n.id]===f};
 if(GF!=="all"&&GF!==""&&!Lib.folder(GF))GF="all";
 $("#g-lead").textContent=JRX.enabled?(JRX.user?"Guardadas en tu cuenta: las ves desde cualquier aparato.":"Se guardan en este aparato. Si ingresás, pasan a tu cuenta y las ves en todos."):"Se guardan en este aparato.";
 var ch='<button class="chip" type="button" data-gf="all" aria-pressed="'+(GF==="all")+'">Todas '+items.length+'</button>';
 ch+='<button class="chip" type="button" data-gf="" aria-pressed="'+(GF==="")+'">'+BOOK_ICON+DEF_NAME+' '+items.filter(function(n){return !Lib.data.map[n.id]}).length+'</button>';
 Lib.data.folders.forEach(function(f){ch+='<button class="chip" type="button" data-gf="'+esc(f.id)+'" aria-pressed="'+(GF===f.id)+'">'+esc(f.nombre)+' '+items.filter(function(n){return Lib.data.map[n.id]===f.id}).length+'</button>'});
 if(Lib.canFolders())ch+='<button class="chip add" type="button" data-gnew>+ Nueva carpeta</button>';
 $("#g-folders").innerHTML=ch;
 var cf=GF!=="all"&&GF!==""?Lib.folder(GF):null;
 $("#g-tools").innerHTML=cf?'<button class="btn btn-line sm" type="button" data-gren>Renombrar «'+esc(cf.nombre)+'»</button><button class="btn btn-line sm" type="button" data-gdel>Eliminar carpeta</button>':'';
 var shown=items.filter(function(n){return GF==="all"?true:(GF===""?!Lib.data.map[n.id]:Lib.data.map[n.id]===GF)}),h="";
 shown.forEach(function(n,i){h+=rowHTML(n,i)});
 var l=$("#g-list");l.innerHTML=h;hydrate(l);
 $("#g-empty").hidden=shown.length>0;
 $("#g-empty-t").textContent=items.length?"No hay notas en esta carpeta.":"Todavía no guardaste ninguna. Tocá el marcador al leer una nota.";
}
document.addEventListener("click",function(e){
 if(view!=="cuenta")return;
 var t=e.target.closest("[data-gf],[data-gnew],[data-gren],[data-gdel]");if(!t)return;
 if(t.hasAttribute("data-gf")){GF=t.dataset.gf;renderGuardadas();return}
 if(t.hasAttribute("data-gnew")){var nm=window.prompt("Nombre de la carpeta:");if(nm)Lib.addFolder(nm).then(function(f){GF=f.id;renderGuardadas()},function(){sr("No se pudo crear la carpeta.")});return}
 if(t.hasAttribute("data-gren")){var f=Lib.folder(GF);if(!f)return;var n2=window.prompt("Nuevo nombre:",f.nombre);if(n2)Lib.renameFolder(GF,n2).then(renderGuardadas,function(){sr("No se pudo renombrar.")});return}
 if(t.hasAttribute("data-gdel")){var f2=Lib.folder(GF);if(f2&&window.confirm("¿Eliminar la carpeta «"+f2.nombre+"»? Las notas siguen guardadas, sin carpeta."))Lib.delFolder(GF).then(function(){GF="all";renderGuardadas()},function(){sr("No se pudo eliminar.")})}
});

/* ---------- Cuenta: pestañas (Guardadas / Novedades / Panel del equipo) y edición del usuario ---------- */
var CT="guardadas";
function acctTab(t){
 CT=t;
 $$("#acct-tabs [data-ct]").forEach(function(b){b.setAttribute("aria-pressed",String(b.dataset.ct===t))});
 $("#ct-guardadas").hidden=t!=="guardadas";
 $("#ct-novedades").hidden=t!=="novedades";
 $("#team-sec").hidden=t!=="equipo"||!(JRX.enabled&&JRX.admin);
 if(t==="novedades")renderNovedades();
}
document.addEventListener("click",function(e){
 if(view!=="cuenta")return;
 var t=e.target.closest("[data-ct]");if(t){acctTab(t.dataset.ct);return}
 var u=e.target.closest("#u-edit");if(u){var us=$("#user-sec");us.hidden=!us.hidden;u.setAttribute("aria-expanded",String(!us.hidden));if(!us.hidden)$("#u-name").focus()}
});

/* ---------- Novedades por mail (con cuenta) ---------- */
function novPaint(st,aviso){
 var p=$("#nov-estado"),mail=(JRX.user&&JRX.user.email)||"";
 p.textContent=aviso||(st==="activa"?"Estás suscripto. Las novedades de Junto llegan a "+mail+".":"No estás suscripto. Te avisamos a "+mail+" cuando sale un número nuevo.");
 $("#nov-ok").hidden=$("#nov-on").hidden=st!=="no"&&st!=="pendiente";
 $("#nov-off").hidden=st!=="activa";$("#nov-check").checked=false;
}
function renderNovedades(){
 if(!JRX.user)return;
 novPaint("","Consultando…");
 JRX.mySub().then(function(st){novPaint(st||"no")},function(){novPaint("","No pudimos consultar tu suscripción ahora. Probá de nuevo en un rato.")});
}
function novSet(on){
 var b=$(on?"#nov-on":"#nov-off");b.disabled=true;
 JRX.setMySub(on).then(function(st){novPaint(st)},function(){$("#nov-estado").textContent="No pudimos guardar el cambio. Probá de nuevo en un rato."}).then(function(){b.disabled=false});
}
$("#nov-on").addEventListener("click",function(){
 if(!$("#nov-check").checked){$("#nov-estado").textContent="Marcá la casilla para suscribirte.";$("#nov-check").focus();return}
 novSet(true);
});
$("#nov-off").addEventListener("click",function(){novSet(false)});

/* ---------- Nombre de usuario (en la cuenta) ---------- */
function renderUser(){
 JRX.myProfile().then(function(p){
  $("#u-cur").textContent=p?"@"+p.username+" · ":"Sin nombre de usuario · ";
  $("#u-name").value=p?p.username:"";$("#u-btn").textContent=p?"Cambiar nombre":"Guardar nombre";
  $("#u-edit").textContent=p?"Cambiar usuario":"Elegir usuario";
 });
}
$("#user-form").addEventListener("submit",function(e){
 e.preventDefault();var inp=$("#u-name"),err=$("#e-uname"),v=inp.value.trim().replace(/^@/,"");
 function bad(m){err.textContent=m;err.hidden=false;inp.setAttribute("aria-invalid","true");inp.focus()}
 if(!/^[A-Za-z0-9_]{3,20}$/.test(v)){bad("Usá de 3 a 20 letras, números o guion bajo, sin espacios.");return}
 err.hidden=true;inp.removeAttribute("aria-invalid");var btn=$("#u-btn");btn.disabled=true;
 JRX.setUsername(v).then(function(){renderUser();sr("Nombre de usuario guardado");toast("Listo: sos @"+v+".")},function(x){bad(x&&x.message==="en_uso"?"Ese nombre ya está en uso. Probá otro.":"No se pudo guardar. Probá de nuevo.")}).then(function(){btn.disabled=false});
});
/* ingreso */
var LOGIN_EMAIL="";
$("#code-form").addEventListener("submit",function(e){
 e.preventDefault();var inp=$("#l-code"),err=$("#e-code"),c=inp.value.replace(/\s/g,"");
 if(!/^\d{6,10}$/.test(c)){err.textContent="Escribí el código de números que llegó al mail.";err.hidden=false;inp.setAttribute("aria-invalid","true");inp.focus();return}
 err.hidden=true;inp.removeAttribute("aria-invalid");var b=$("#code-btn");b.disabled=true;b.textContent="Entrando…";
 JRX.verifyCode(LOGIN_EMAIL,c).then(function(){inp.value=""},function(){err.textContent="Ese código no sirve o ya venció. Pedí uno nuevo.";err.hidden=false;inp.setAttribute("aria-invalid","true");inp.focus()}).then(function(){b.disabled=false;b.textContent="Entrar"});
});
$("#code-again").addEventListener("click",function(){$("#login-ok").hidden=true;$("#login-form").hidden=false;$("#login-btn").disabled=false;$("#login-btn").textContent="Mandarme el enlace";$("#l-email").focus()});
$("#login-form").addEventListener("submit",function(e){
 e.preventDefault();var em=$("#l-email").value.trim(),err=$("#e-lemail"),top=$("#login-err");top.hidden=true;
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){err.hidden=false;$("#l-email").setAttribute("aria-invalid","true");$("#l-email").focus();return}
 err.hidden=true;$("#l-email").removeAttribute("aria-invalid");
 var btn=$("#login-btn");btn.disabled=true;btn.textContent="Enviando…";
 LOGIN_EMAIL=em;JRX.signIn(em).then(function(){$("#login-form").hidden=true;$("#login-mail").textContent=em;$("#login-ok").hidden=false;$("#h-login-ok").focus()}).catch(function(){top.textContent="No pudimos mandar el enlace. Revisá el mail y probá de nuevo.";top.hidden=false}).then(function(){btn.disabled=false;btn.textContent="Mandarme el enlace"});
});
$("#logout").addEventListener("click",function(){JRX.signOut().then(function(){location.hash="portada"})});

/* progreso de lectura de la nota actual: barra gruesa arriba; se pone verde al llegar al final (nota leída) */
var prog=$("#progress"),progBox=$("#progress-box"),tick=false;
function markRead(id){
 if(!id||READ[id])return;
 READ[id]=Date.now();try{localStorage.setItem("jr-read",JSON.stringify(READ))}catch(e){}
 if(JRX.enabled&&JRX.user)JRX.recordRead(id,true);
}
var viewT=0;
function watchView(id){
 clearTimeout(viewT);if(!id||PV)return;
 viewT=setTimeout(function(){
  if(JRX.enabled&&!DEMO&&byId(id)&&byId(id).real&&!VIEWED[id]){VIEWED[id]=1;JRX.recordView(id);if(JRX.user)JRX.recordRead(id,false)}
  if(document.documentElement.scrollHeight-innerHeight<=60)markRead(id);   /* nota corta: sin scroll, cuenta por el tiempo */
 },4000);
}
function onScroll(){
 if(tick)return;tick=true;
 requestAnimationFrame(function(){
  tick=false;
  if(view!=="nota"){prog.style.transform="scaleX(0)";return}
  var tot=Math.max(document.documentElement.scrollHeight-innerHeight,1),r=Math.max(0,Math.min(1,scrollY/tot));
  prog.style.transform="scaleX("+r+")";
  var done=tot>60&&r>=.85;progBox.classList.toggle("done",done);
  if(done)markRead(queue[cur]);
 });
}
addEventListener("scroll",onScroll,{passive:true});

/* copiar cita y número de seguimiento */
document.addEventListener("click",function(e){
 var b=e.target.closest("[data-copy]");if(!b)return;
 var el=document.getElementById(b.dataset.copy),txt=el.textContent.trim();
 function back(t){b.textContent=t;setTimeout(function(){b.textContent="Copiar cita"},1900)}
 function fail(){var r=document.createRange();r.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(r);sr("Cita seleccionada. Copiala con el menú del navegador.");back("Cita seleccionada")}
 function ok(){sr("Cita copiada");back("Copiada")}
 function liso(){copyText(txt,ok,fail)}
 /* con formato, para que la cursiva llegue al procesador de texto; si el navegador no deja, va el texto liso */
 if(window.ClipboardItem&&navigator.clipboard&&navigator.clipboard.write){
  try{navigator.clipboard.write([new ClipboardItem({"text/html":new Blob([el.innerHTML],{type:"text/html"}),"text/plain":new Blob([txt],{type:"text/plain"})})]).then(ok,liso)}catch(x){liso()}
 }else liso();
});

/* ---------- Lienzo: la página entera es una pila de bandas que el equipo ordena a su gusto ----------
   Se guarda en site_settings ("layout:<página>") como {v:3,bands:[…]}. Hay dos clases de banda:
   · "lienzo": elementos libres (notas, imágenes, textos, listas, adornos, formas) con medidas en unidades del ancho (100 = todo el ancho);
   · "nat": una parte propia de la página (tapa, secciones automáticas, índice, convocatoria, suscripción, o todo el contenido), que se
     puede subir, bajar u ocultar y, en el caso del índice, configurar (campos, filtros y reglas).
   Los formatos anteriores ({items}, arreglo de bloques) se convierten solos. */
var LAYOUTS={},XNOTES=null;
function bnote(id){return (XNOTES&&XNOTES.filter(function(n){return n.id===id})[0])||byId(id)}
function okUrl(u){return /^https:\/\/[^\s"'<>]+$/.test(u||"")}
function okLink(u){return /^(https:\/\/[^\s"'<>]+|#[\w\/?=&%.-]+)$/.test(u||"")}
function num(v,lo,hi){v=parseFloat(v);return isNaN(v)?null:Math.min(hi,Math.max(lo,v))}
var CV_COLS=["papel","papel2","salvia","musgo","nogal","cuero","lacre","ocre","mar"];
/* texto con formato: [b]negrita[/b], [i]bastardilla[/i] y [c=lacre]color[/c]; todo lo demás se escapa */
function fmtRich(t){
 var open=[],h=esc(t==null?"":t).replace(/\[(\/)?(b|i|c)(?:=([a-z0-9]+))?\]/g,function(m,end,k,col){
  if(end){if(open[open.length-1]!==k)return "";open.pop();return k==="c"?"</span>":"</"+k+">"}
  if(k==="c"){if(CV_COLS.indexOf(col)<0)return "";open.push(k);return '<span data-c="'+col+'" style="color:var(--'+col+')">'}
  open.push(k);return "<"+k+">";
 });
 while(open.length){var k=open.pop();h+=k==="c"?"</span>":"</"+k+">"}
 return h.replace(/\n/g,"<br>");
}
function plain(t){return String(t==null?"":t).replace(/\[\/?(?:b|i|c)(?:=[a-z0-9]+)?\]/g,"")}
function cvCol(c){return CV_COLS.indexOf(c)>=0?"var(--"+c+")":""}
function cvStr(s,n){return String(s==null?"":s).slice(0,n)}
function cvId(){return Math.random().toString(36).slice(2,8)}
function cvBool(v,d){return v===undefined||v===null?d:!!v}
function cvList(a,m){return (Array.isArray(a)?a:String(a||"").split(",")).map(function(x){return cvStr(x,60).trim()}).filter(Boolean).slice(0,m)}
/* formas dibujadas en SVG (se estiran con la caja; el borde conserva su grosor) */
var SHAPES={tri:"M50 1L99 99H1Z",rombo:"M50 1L99 50L50 99L1 50Z",penta:"M50 1L99 38L80 99H20L1 38Z",hexa:"M25 1H75L99 50L75 99H25L1 50Z",
 estrella:"M50 1L61.5 36H99L68.5 58L80 94L50 72L20 94L31.5 58L1 36H38.5Z",semi:"M1 99A49 98 0 0 1 99 99Z",cuarto:"M1 99V1A98 98 0 0 1 99 99Z",
 arco:"M1 99A49 98 0 0 1 99 99H75A25 50 0 0 0 25 99Z",flecha:"M1 32H60V6L99 50L60 94V68H1Z",cruz:"M34 1H66V34H99V66H66V99H34V66H1V34H34Z",globo:"M1 1H99V74H45L18 99V74H1Z",banderin:"M1 1H99V99L50 74L1 99Z"};
var DV_VIS=/^(lista|tarjetas|kpi|barras|columnas|torta|dona|linea|tabla)$/;
var DV_FIELDS=["num","linea","sello","nivel","resumen","autor","min","fecha","estado","imagen"];
function cvItem(r){
 if(!r||typeof r!=="object")return null;
 var k=r.k==="texto"?"txt":r.k;
 if(["nota","img","txt","lista","deco","forma","datos","seg"].indexOf(k)<0)return null;
 var it={id:/^[a-z0-9]{3,10}$/.test(r.id||"")?r.id:cvId(),k:k,
  x:num(r.x,-60,160)||0,y:num(r.y,-5,4000)||0,w:num(r.w,2,200)||30,h:num(r.h,0.3,400)||20,r:num(r.r,-180,180)||0,o:num(r.o,0.1,1)||1,
  fs:num(r.fs,1.5,16)||(k==="txt"?4.5:3.4),fg:CV_COLS.indexOf(r.fg)>=0?r.fg:"",bg:CV_COLS.indexOf(r.bg)>=0?r.bg:""};
 if(k==="nota"){
  it.nid=cvStr(r.nid,80);it.m=/^(fondo|arriba|texto)$/.test(r.m)?r.m:"arriba";it.dek=!!r.dek;
  it.fm=/^(rect|circ|arco)$/.test(r.fm)?r.fm:"rect";it.bd=cvBool(r.bd,true);it.etq=cvStr(r.etq,40);
  it.sk=cvBool(r.sk,true);it.ss=cvBool(r.ss,false);it.sa=cvBool(r.sa,false);it.sm=cvBool(r.sm,false);it.al=/^(left|center|right)$/.test(r.al)?r.al:"left";
 }
 else if(k==="img"){it.url=okUrl(r.url)?r.url:"";it.alt=cvStr(r.alt,160);it.fit=r.fit==="contain"?"contain":"cover";it.fx=num(r.fx,0,100);if(it.fx==null)it.fx=50;it.fy=num(r.fy,0,100);if(it.fy==null)it.fy=50;it.zm=num(r.zm,1,3)||1;it.link=okLink(r.link)?r.link:"";it.fm=/^(rect|circ|arco)$/.test(r.fm)?r.fm:"rect"}
 else if(k==="txt"){it.tx=cvStr(r.tx!=null?r.tx:r.t,2000);it.fw=r.fw==="400"?"400":"700";it.al=/^(left|center|right)$/.test(r.al)?r.al:"left";it.ff=/^(display|text|ui)$/.test(r.ff)?r.ff:"display";it.link=okLink(r.link)?r.link:""}
 else if(k==="lista"){it.t=cvStr(r.t,240);it.ids=Array.isArray(r.ids)?r.ids.slice(0,30).map(function(x){return cvStr(x,80)}):[]}
 else if(k==="datos"){
  it.v=DV_VIS.test(r.v)?r.v:"lista";it.pal=r.pal==="varios"||CV_COLS.indexOf(r.pal)>=0?r.pal:"";it.lb=/^(pct|ambos|no)$/.test(r.lb)?r.lb:"";it.srt=r.srt==="nombre"?"nombre":"";it.ff=/^(display|text|ui)$/.test(r.ff)?r.ff:"";it.t=cvStr(r.t,240);it.sl=cvBool(r.sl,true);
  it.tags=cvList(r.tags,15);it.autores=cvList(r.autores,15);it.lin=/^(Periodismo|Académico)$/.test(r.lin)?r.lin:"";it.niv=Math.round(num(r.niv,0,3)||0);it.dur=Math.round(num(r.dur,0,200)||0);it.nread=!!r.nread;it.pd=Math.round(num(r.pd,0,3650)||0);it.d1=cvDate(r.d1);it.d2=cvDate(r.d2);
  it.skip=Math.round(num(r.skip,0,100)||0);it.max=Math.round(num(r.max,0,100)||0);it.ord=/^(nuevas|leidas|queridas)$/.test(r.ord)?r.ord:"";
  it.rf=Array.isArray(r.rf)?r.rf.filter(function(x){return DV_FIELDS.indexOf(x)>=0}):["num","linea","sello","autor","min"];
  it.m=/^(notas|autores|minutos|promedio|lectores|likes)$/.test(r.m)?r.m:"notas";it.por=/^(linea|autor|sello|tema|mes|anio)$/.test(r.por)?r.por:"linea";it.top=Math.round(num(r.top,2,20)||6);
 }
 else if(k==="seg"){it.t=cvStr(r.t,240);it.por=/^(linea|autor|sello|tema)$/.test(r.por)?r.por:"linea";it.st=r.st==="lista"?"lista":"chips"}
 else if(k==="deco"){it.nm=/^[a-z0-9-]{3,40}$/.test(r.nm||r.nombre||"")?(r.nm||r.nombre):"arcos-marca"}
 else if(k==="forma"){it.sh=r.sh==="circ"||SHAPES[r.sh]?r.sh:"rect";it.bd=CV_COLS.indexOf(r.bd)>=0?r.bd:""}
 var yr=num(r.yr,-3,4);if(yr!=null)it.yr=yr;
 return it;
}
/* la grilla de bloques anterior (arreglo) pasa al lienzo apilando bloques de izquierda a derecha */
function cvFromLegacy(arr){
 var items=[],x=0,y=2,rowH=0;
 arr.forEach(function(b){
  if(!b||typeof b!=="object")return;
  var w=Math.round((num(b.cols,1,12)||(Math.min(4,Math.max(1,+b.tam||2))*3))*100/12*10)/10-2,h,it;
  if(b.k==="sep"){it={k:"forma",w:100,h:.4,bg:"nogal"};w=96}
  else if(b.k==="nota"){it={k:"nota",nid:b.id,m:b.ipos==="fondo"?"fondo":(b.ipos==="sin"?"texto":"arriba"),dek:!!b.resumen};h=w*.8}
  else if(b.k==="img"){it={k:"img",url:b.url,alt:b.pie,link:b.link};h=w*.6}
  else if(b.k==="texto"){it={k:"txt",tx:[b.t,b.x].filter(Boolean).join("\n"),link:b.link};h=14}
  else if(b.k==="lista"){it={k:"lista",t:b.t,ids:b.ids};h=12+(b.ids||[]).length*8}
  else if(b.k==="deco"){it={k:"deco",nm:b.nombre};w=Math.min(w,24);h=w}
  else return;
  if(it.k==="forma"){h=it.h}
  if(x>0&&x+w>100.5){x=0;y+=rowH+3;rowH=0}
  it.x=x;it.y=y;it.w=w;it.h=h;items.push(it);x+=w+2;rowH=Math.max(rowH,h);
 });
 return items;
}
/* partes propias de cada página que se pueden mover como bandas */
var NAT={portada:{tapa:"Nota de tapa",indice:"Índice",convoca:"Convocatoria",suscribe:"Suscripción"}};
var NAT_SEL={tapa:".hero",indice:".index",convoca:".call",suscribe:".subscribe"};
var NATP={numeros:["enc","lista"],nosotros:["enc"],enviar:["contenido"],numero:["contenido"]};
function pgBase(pg){return /^numero-/.test(pg)?"numero":pg}
function natKeys(pg){
 if(pg==="portada")return ["tapa","indice","convoca","suscribe"];
 var b=pgBase(pg),keys=(NATP[b]||["contenido"]).slice();
 if(b==="nosotros"){var s=cvSection("nosotros"),n=s?s.querySelectorAll(".proc-sec").length:3;for(var i=1;i<=n;i++)keys.push("s"+i)}
 return keys;
}
function natLabel(pg,n){
 if(NAT[pg]&&NAT[pg][n])return NAT[pg][n];
 if(n==="enc")return "Encabezado";if(n==="lista")return "Listado de números";
 var m=/^s(\d+)$/.exec(n);if(m){var s=cvSection(pg),h=s&&s.querySelectorAll(".proc-sec")[+m[1]-1],h2=h&&h.querySelector("h2");return "Sección: "+(h2?h2.textContent:m[1])}
 return "Contenido de la página";
}
var IDX_FIELDS=[["linea","Línea"],["sello","Sello (barras)"],["nivel","Nombre del sello"],["titulo","Título"],["resumen","Resumen"],["autor","Autoría"],["min","Minutos de lectura"],["fecha","Fecha de publicación"],["estado","Nueva / Leída"]];
var IDX_FLAGS=[["num","Número"],["imagen","Imagen"],["guardar","Botón guardar"]];
var IDX_FILT=[["tabs","Pestañas por línea"],["autor","Filtro por autoría"],["orden","Orden"],["fecha","Filtro por fecha"],["vista","Cambiar vista"],["mas","Enlace «Leer las últimas notas»"]];
function idxNorm(o){
 o=o&&typeof o==="object"?o:{};
 var ids=IDX_FIELDS.map(function(f){return f[0]}),fl=IDX_FLAGS.map(function(f){return f[0]}),rf=[];
 (Array.isArray(o.rf)?o.rf:ids.concat(fl)).forEach(function(x){if((ids.indexOf(x)>=0||fl.indexOf(x)>=0)&&rf.indexOf(x)<0)rf.push(x)});
 if(rf.indexOf("titulo")<0)rf.unshift("titulo");
 if(!Array.isArray(o.rf)){rf=["num","linea","sello","nivel","titulo","resumen","autor","min","estado","imagen","guardar"]}
 var f={};IDX_FILT.forEach(function(x){f[x[0]]=cvBool(o.fl&&o.fl[x[0]],true)});
 return {t:cvStr(o.t,180),cc:CV_COLS.indexOf(o.cc)>=0?o.cc:"",rf:rf,fl:f,lin:/^(Periodismo|Académico)$/.test(o.lin)?o.lin:"",niv:Math.round(num(o.niv,0,3)||0),dur:Math.round(num(o.dur,0,200)||0),nread:!!o.nread,pd:Math.round(num(o.pd,0,3650)||0),d1:cvDate(o.d1),d2:cvDate(o.d2),max:Math.round(num(o.max,0,200)||0),
  ord:/^(nuevas|leidas|queridas)$/.test(o.ord)?o.ord:"",vista:/^(lista|descripciones|mosaico)$/.test(o.vista)?o.vista:""};
}
function cvCw(v){v=Math.round(+v);return v>=2&&v<=12?v:12}
/* fila de etiquetas: cada una lleva a la columna de notas que cumplen su condición */
function cvChips(a){return (Array.isArray(a)?a:[]).slice(0,20).map(function(c){c=c||{};return {l:cvStr(c.l,120),by:/^(tema|autor|linea|sello)$/.test(c.by)?c.by:"tema",v:cvStr(c.v,120)}})}
function chipHref(c){return "#filtro?"+c.by+"="+encodeURIComponent(c.v)+"&t="+encodeURIComponent(plain(c.l||c.v))}
function renderFiltro(q){
 var list=function(v){return String(v||"").split(",").map(function(x){return x.trim()}).filter(Boolean)};
 var l=secNotes({tags:list(q.tema),autores:list(q.autor),lin:/^(Periodismo|Académico)$/.test(q.linea)?q.linea:"",niv:Math.round(num(q.sello,0,3)||0)});
 var t=String(q.t||"Notas").slice(0,120),h="";l.forEach(function(n,i){h+=rowHTML(n,i)});
 $("#fi-name").textContent=t;$("#fi-count").textContent=l.length?l.length+(l.length===1?" nota":" notas"):"Todavía no hay notas con esta etiqueta.";
 $("#fi-list").innerHTML=h;hydrate($("#fi-list"));return t;
}
function cvBand(r,pg){
 var b0=cvBand0(r,pg);if(b0){b0.cw=cvCw(r&&r.cw);if(r&&/^(center|bottom)$/.test(r.vj))b0.vj=r.vj;if(b0.k!=="lienzo"&&r&&CV_COLS.indexOf(r.fg)>=0)b0.fg=r.fg;if(r&&r.under)b0.under=true;if(b0.k!=="lienzo"&&r&&CV_COLS.indexOf(r.tono)>=0)b0.tono=r.tono;if(b0.k==="sec"&&CV_COLS.indexOf(r.cc)>=0)b0.cc=r.cc;if(b0.k!=="lienzo"&&r){if(/^(0|l)$/.test(r.air))b0.air=r.air;if(/^(si|no)$/.test(r.ln))b0.ln=r.ln}var f=r&&r.free;
  if(b0.k!=="lienzo"&&f&&typeof f==="object")b0.free={x:num(f.x,-20,100)||0,y:num(f.y,-5,4000)||0,w:num(f.w,12,100)||40}}return b0;
}
function cvBand0(r,pg){
 if(!r||typeof r!=="object")return null;
 var id=/^[a-z0-9]{3,10}$/.test(r.id||"")?r.id:cvId();
 if(r.k==="nat"){
  var n=cvStr(r.n,20);if(natKeys(pg).indexOf(n)<0)return null;
  var b={id:id,k:"nat",n:n,hide:!!r.hide,full:!!r.full},q=r.o&&typeof r.o==="object"?r.o:{};
  if(Array.isArray(r.ov)&&r.ov.length)b.ov=r.ov.map(cvItem).filter(Boolean);
  if(n==="enc")b.o={t:cvStr(q.t,240),x:cvStr(q.x,900)};
  if(r.tx&&typeof r.tx==="object"){b.tx={};Object.keys(r.tx).slice(0,60).forEach(function(k){if(/^\d{1,3}$/.test(k))b.tx[k]=cvStr(r.tx[k],900)})}
  if(Array.isArray(r.hd))b.hd=r.hd.filter(function(x){return Number.isInteger(x)&&x>=0&&x<200}).slice(0,100);
  if(r.sz&&typeof r.sz==="object"){b.sz={};Object.keys(r.sz).slice(0,60).forEach(function(k){var z=num(r.sz[k],.5,2);if(/^\d{1,3}$/.test(k)&&z&&z!==1)b.sz[k]=z})}
  if(r.mv&&typeof r.mv==="object"){b.mv={};Object.keys(r.mv).slice(0,60).forEach(function(k){var m=r.mv[k];if(/^\d{1,3}$/.test(k)&&m&&typeof m==="object"){var mx=num(m.x,-100,100)||0,my=num(m.y,-100,100)||0;if(mx||my)b.mv[k]={x:Math.round(mx*100)/100,y:Math.round(my*100)/100}}})}
  if(n==="indice")b.o=idxNorm(r.o);
  else if(n==="tapa")b.o={nid:cvStr(q.nid,80)};
  else if(n==="convoca")b.o={k:cvStr(q.k,180),t:cvStr(q.t,240),x:cvStr(q.x,600),l:cvStr(q.l,180),s:cvStr(q.s,400)};
  else if(n==="suscribe")b.o={t:cvStr(q.t,240),p:cvStr(q.p,600)};
  return b;
 }
 if(r.k==="sec"){
  var list=function(a,m){return (Array.isArray(a)?a:String(a||"").split(",")).map(function(x){return cvStr(x,60).trim()}).filter(Boolean).slice(0,m)};
  return {id:id,k:"sec",t:cvStr(r.t,240),e:/^(mosaico|grilla|desc|lista|carrusel|destacada|portada|texto|etiquetas)$/.test(r.e)?r.e:"mosaico",va:/^(center|bottom|free)$/.test(r.va)?r.va:"",th:r.th&&typeof r.th==="object"?{x:num(r.th.x,-100,100)||0,y:num(r.th.y,-60,200)||0}:{x:0,y:0},chips:cvChips(r.chips),modo:r.modo==="manual"?"manual":"auto",ids:list(r.ids,40),
   tags:list(r.tags,15),autores:list(r.autores,15),lin:/^(Periodismo|Académico)$/.test(r.lin)?r.lin:"",niv:Math.round(num(r.niv,0,3)||0),dur:Math.round(num(r.dur,0,200)||0),nread:!!r.nread,
   skip:Math.round(num(r.skip,0,100)||0),max:Math.round(num(r.max,0,100)||0),ord:/^(nuevas|leidas|queridas)$/.test(r.ord)?r.ord:"",c:Math.round(num(r.c,0,4)||0),tam:/^(s|m|l)$/.test(r.tam)?r.tam:"m",
   img:cvBool(r.img,true),dek:r.dek===undefined?null:!!r.dek,tp:/^(left|right|bottom)$/.test(r.tp)?r.tp:"",ta:/^(left|center|right)$/.test(r.ta)?r.ta:"",fz:/^(s|l|xl)$/.test(r.fz)?r.fz:"",fn:/^(s|l|xl)$/.test(r.fn)?r.fn:"",al:r.al==="center"?"center":"",nav:/^(puntos|flechas)$/.test(r.nav)?r.nav:"",fe:!!r.fe,
   pd:Math.round(num(r.pd,0,3650)||0),d1:cvDate(r.d1),d2:cvDate(r.d2),x:cvStr(r.x,1500),hide:!!r.hide,ov:Array.isArray(r.ov)&&r.ov.length?r.ov.map(cvItem).filter(Boolean):undefined};
 }
 if(r.k==="lienzo")return {id:id,k:"lienzo",h:num(r.h,5,600)||40,bg:CV_COLS.indexOf(r.bg)>=0?r.bg:"",full:!!r.full,items:(Array.isArray(r.items)?r.items:[]).map(cvItem).filter(Boolean)};
 return null;
}
/* secciones automáticas por defecto (o las guardadas en la versión anterior de la portada) */
function defaultSecs(){
 if(LAY&&Array.isArray(LAY.sec)&&LAY.sec.length)return LAY.sec.map(function(s){return {k:"sec",t:s.t,e:s.e,tp:s.tp,ta:s.ta,fz:s.fz,fn:s.fn,al:s.al,nav:s.nav,fe:s.fe,modo:"manual",ids:s.ids||[],c:s.c,tam:s.tam,img:s.img,dek:s.dek,x:s.x}});
 return [{k:"sec",t:"Destacadas",e:"mosaico",skip:1,max:4},{k:"sec",t:"Para seguir leyendo",e:"desc",skip:5}];
}
function authorList(){var a=[];NOTES.forEach(function(n){if(n.autor&&!/^\[/.test(n.autor)&&a.indexOf(n.autor)<0)a.push(n.autor)});return a}
function tagList(){var a=[];NOTES.forEach(function(n){(n.tags||[]).forEach(function(x){if(a.indexOf(x)<0)a.push(x)})});return a}
function lc(s){return String(s==null?"":s).toLowerCase()}
function secNotes(b){
 var l;
 if(b.modo==="manual")return (b.ids||[]).map(byId).filter(Boolean);
 l=ordered(b.ord);
 var tg=(b.tags||[]).map(lc),au=(b.autores||[]).map(lc);
 if(tg.length)l=l.filter(function(n){return tg.some(function(k){return (n.tags||[]).some(function(t){return lc(t).indexOf(k)>=0})||lc(n.titulo).indexOf(k)>=0})});
 if(au.length)l=l.filter(function(n){return n.autor&&au.indexOf(lc(n.autor))>=0});
 if(b.lin)l=l.filter(function(n){return n.linea===b.lin});
 if(b.niv)l=l.filter(function(n){return n.nivel>=b.niv});
 if(b.dur)l=l.filter(function(n){return n.min<=b.dur});
 if(b.pd||b.d1||b.d2)l=l.filter(function(n){return dateOk(n,b.pd,b.d1,b.d2)});
 if(b.nread)l=l.filter(function(n){return !READ[n.id]});
 if(b.skip)l=l.slice(b.skip);
 if(b.max)l=l.slice(0,b.max);
 return l;
}
function cvNorm(raw,pg){
 pg=pg||"portada";
 var o=raw;if(typeof o==="string"){try{o=JSON.parse(o)}catch(e){o=null}}
 var bands=[];
 if(o&&!Array.isArray(o)&&Array.isArray(o.bands)){
  o.bands.forEach(function(r){
   if(r&&r.k==="nat"&&r.n==="contenido"&&natKeys(pg).indexOf("contenido")<0)natKeys(pg).forEach(function(n){var x3=cvBand({k:"nat",n:n,hide:r.hide},pg);if(x3)bands.push(x3)});
   else if(r&&r.k==="nat"&&r.n==="secs"&&pg==="portada")defaultSecs().forEach(function(s){s.hide=!!r.hide;var x=cvBand(s,pg);if(x)bands.push(x)});
   else{var x2=cvBand(r,pg);if(x2)bands.push(x2)}
  });
 }
 else{
  var items=Array.isArray(o)?cvFromLegacy(o):(o&&Array.isArray(o.items)?o.items:[]);
  var auto=!(o&&!Array.isArray(o)&&o.auto===false);
  natKeys(pg).forEach(function(n){
   if(n==="indice"&&items.length){bands.push({k:"lienzo",items:items});items=[]}
   if(n==="indice"&&pg==="portada")defaultSecs().forEach(function(s){s.hide=!auto;bands.push(s)});
   bands.push({k:"nat",n:n});
  });
  if(items.length)bands.unshift({k:"lienzo",items:items});
  bands=bands.map(function(b){return cvBand(b,pg)}).filter(Boolean);
 }
 /* las bandas propias que el equipo quitó (rm) no se vuelven a agregar solas: quedan en la biblioteca para reponerlas */
 var rm=(o&&!Array.isArray(o)&&Array.isArray(o.rm)?o.rm:[]).filter(function(k,i,a){return natKeys(pg).indexOf(k)>=0&&a.indexOf(k)===i&&!bands.some(function(b){return b.k==="nat"&&b.n===k})});
 natKeys(pg).forEach(function(n){if(rm.indexOf(n)<0&&!bands.some(function(b){return b.k==="nat"&&b.n===n}))bands.push(cvBand({k:"nat",n:n},pg))});
 var stk=o&&!Array.isArray(o)&&Array.isArray(o.stk)?o.stk.slice(0,80).map(cvItem).filter(Boolean):[];
 return {v:3,bands:bands,rm:rm,stk:stk};
}
function cvNat(pg,n){var c=cvNorm(LAYOUTS[pg],pg);return c.bands.filter(function(b){return b.k==="nat"&&b.n===n})[0]||null}
function cvHeight(band,extra){var m=0;(band.items||[]).forEach(function(i){var c=Math.abs(Math.sin(i.r*Math.PI/180)),s=Math.abs(Math.cos(i.r*Math.PI/180)),bh=i.w*c+i.h*s,cy=i.y+i.h/2;m=Math.max(m,cy+bh/2)});return Math.max(band.h||10,Math.ceil(m+(extra||0)))}
function cvStyle(it){
 var s=["--x:"+it.x,"--y:"+it.y,"--w:"+it.w,"--h:"+it.h,"--r:"+it.r+"deg","--fs:"+it.fs];
 if(it.o<1)s.push("opacity:"+it.o);
 if(it.yr!=null)s.push("--yr:"+it.yr);
 var fg=cvCol(it.fg),bg=cvCol(it.bg),svg=it.k==="forma"&&SHAPES[it.sh];if(fg)s.push("color:"+fg);
 if(svg){s.push("background:none","--sf:"+(bg||"var(--salvia)"));if(it.bd)s.push("--sk:"+cvCol(it.bd))}
 else if(bg)s.push("background:"+bg);
 if(it.k==="forma"&&!svg&&it.bd)s.push("border:.35cqw solid "+cvCol(it.bd));
 return s.join(";");
}
/* ---- visuales de datos (estilo tablero): se filtran solos y responden a los segmentadores ---- */
var DVREG={},SL={linea:"",autor:"",tema:"",sello:""};
function dvDim(n,por){
 if(por==="linea")return [n.linea];if(por==="autor")return [n.autor||"Anónimo"];if(por==="sello")return [LV[n.nivel]];
 if(por==="tema")return (n.tags||[]).length?n.tags:["Sin tema"];
 return [n.pub?String(n.pub).slice(0,por==="anio"?4:7):"Sin fecha"];
}
function dvNotes(it){
 var l=secNotes({tags:it.tags,autores:it.autores,lin:it.lin,niv:it.niv,dur:it.dur,pd:it.pd,d1:it.d1,d2:it.d2,nread:it.nread,ord:it.ord,skip:0,max:0});
 if(it.sl!==false)["linea","autor","tema","sello"].forEach(function(d){if(SL[d])l=l.filter(function(n){return dvDim(n,d).indexOf(SL[d])>=0})});
 if(it.skip)l=l.slice(it.skip);
 if(it.max)l=l.slice(0,it.max);
 return l;
}
function dvMetric(l,m){
 if(m==="promedio")return l.length?Math.round(dvMetric(l,"minutos")/l.length):0;
 if(m==="autores"){var a={};l.forEach(function(n){a[n.autor||"Anónimo"]=1});return Object.keys(a).length}
 if(m==="minutos")return l.reduce(function(s,n){return s+(+n.min||0)},0);
 if(m==="lectores"||m==="likes")return l.reduce(function(s,n){return s+sv(n,m)},0);
 return l.length;
}
var DV_MET={promedio:"Minutos por nota (promedio)",notas:"Notas",autores:"Autores",minutos:"Minutos de lectura",lectores:"Lectores",likes:"Me gusta"};
function dvHTML(it,edit){
 var l=dvNotes(it),h=it.t?'<span class="dv-h" data-rt="t">'+fmtRich(it.t)+'</span>':'';
 if(it.v==="kpi")return h+'<span class="dv-kpi"'+(CV_COLS.indexOf(it.pal)>=0?' style="color:var(--'+it.pal+')"':'')+'>'+dvMetric(l,it.m).toLocaleString("es-AR")+'</span><span class="dv-kl">'+DV_MET[it.m]+'</span>';
 if(/^(barras|columnas|torta|dona|linea|tabla)$/.test(it.v))return h+dvChart(it,l);
 if(!l.length)return h+'<span class="dv-vacio">Ninguna nota cumple estos filtros.</span>';
 var has=function(k){return it.rf.indexOf(k)>=0};
 if(it.v==="tarjetas")return h+'<span class="dv-grid">'+l.map(function(n){return '<a class="dv-c" href="#nota-'+esc(n.id)+'">'+(has("imagen")&&okUrl(n.img)?'<img src="'+esc(n.img)+'" alt="" loading="lazy" draggable="false">':'')+'<span class="dv-b">'+dvTop(n,has)+'<span class="dv-t">'+esc(n.titulo)+'</span>'+(has("resumen")&&n.resumen?'<span class="dv-s">'+esc(clip(n.resumen,110))+'</span>':'')+dvMeta(n,has)+'</span></a>'}).join("")+'</span>';
 return h+'<span class="dv-list">'+l.map(function(n,i){return '<a class="dv-r" href="#nota-'+esc(n.id)+'">'+(has("num")?'<span class="dv-n">'+String(i+1).padStart(2,"0")+'</span>':'')+'<span class="dv-b">'+dvTop(n,has)+'<span class="dv-t">'+esc(n.titulo)+'</span>'+(has("resumen")&&n.resumen?'<span class="dv-s">'+esc(clip(n.resumen,140))+'</span>':'')+dvMeta(n,has)+'</span>'+(has("imagen")&&okUrl(n.img)?'<img class="dv-i" src="'+esc(n.img)+'" alt="" loading="lazy" draggable="false">':'')+'</a>'}).join("")+'</span>';
}
/* gráficos: cada categoría lleva nombre y valor al lado del color (el color solo no alcanza para distinguirlas) */
var DV_SERIES=["musgo","lacre","ocre","mar","cuero","salvia","nogal"];
function dvColor(it,i){return "var(--"+(it.pal==="varios"||(!it.pal&&(it.v==="torta"||it.v==="dona"))?DV_SERIES[i%DV_SERIES.length]:(it.pal||"musgo"))+")"}
function dvData(it,l){
 var g={},tiempo=it.por==="mes"||it.por==="anio";
 l.forEach(function(n){dvDim(n,it.por).forEach(function(k){(g[k]=g[k]||[]).push(n)})});
 var d=Object.keys(g).map(function(k){return {k:k,v:dvMetric(g[k],it.m)}});
 d.sort(function(a,b){return it.srt==="nombre"||tiempo||it.v==="linea"?(a.k<b.k?-1:1):(b.v-a.v||(a.k<b.k?-1:1))});
 d=tiempo||it.v==="linea"?d.slice(-it.top):d.slice(0,it.top);
 if((it.v==="torta"||it.v==="dona")&&d.length>7){var rest=d.slice(6).reduce(function(s,x){return s+x.v},0);d=d.slice(0,6).concat([{k:"Otras",v:rest}])}
 return d;
}
function dvChart(it,l){
 var d=dvData(it,l);
 if(!d.length)return '<span class="dv-vacio">Sin datos con estos filtros.</span>';
 var tot=d.reduce(function(s,x){return s+x.v},0)||1,mx=Math.max.apply(null,d.map(function(x){return x.v}).concat([1]));
 var num_=function(x){return x.toLocaleString("es-AR")},pct=function(x){return Math.round(x/tot*100)+"%"};
 var lab=function(x){return it.lb==="no"?"":it.lb==="pct"?pct(x):it.lb==="ambos"?num_(x)+" · "+pct(x):num_(x)};
 var tip=function(x){return ' title="'+esc(x.k+": "+num_(x.v)+" ("+pct(x.v)+")")+'"'};
 var tabla=function(cls){return '<table class="'+cls+'"><thead class="vh"><tr><th>Categoría</th><th>'+DV_MET[it.m]+'</th></tr></thead><tbody>'+d.map(function(x,i){return '<tr><th scope="row"><i style="background:'+dvColor(it,i)+'"></i>'+esc(x.k)+'</th><td>'+lab(x.v)+'</td></tr>'}).join("")+'</tbody></table>'};
 if(it.v==="tabla")return tabla("dv-tabla");
 if(it.v==="barras")return '<span class="dv-bars">'+d.map(function(x,i){return '<span class="dv-bar"'+tip(x)+'><span class="dv-bk">'+esc(x.k)+'</span><span class="dv-bt"><span class="dv-bf" style="width:'+Math.round(x.v/mx*100)+'%;background:'+dvColor(it,i)+'"></span></span><span class="dv-bv">'+lab(x.v)+'</span></span>'}).join("")+'</span>';
 if(it.v==="columnas")return '<span class="dv-cols">'+d.map(function(x,i){return '<span class="dv-col"'+tip(x)+'><span class="dv-bv">'+lab(x.v)+'</span><span class="dv-cf" style="height:'+Math.max(1,Math.round(x.v/mx*100))+'%;background:'+dvColor(it,i)+'"></span><span class="dv-bk">'+esc(x.k)+'</span></span>'}).join("")+'</span>';
 if(it.v==="linea"){
  var X=function(i){return d.length<2?50:4+i*92/(d.length-1)},Y=function(v){return 46-v/mx*40};
  return '<span class="dv-line"><svg viewBox="0 0 100 50" preserveAspectRatio="none" aria-hidden="true"><path d="M0 46H100" class="dv-axis"/><polyline points="'+d.map(function(x,i){return X(i)+","+Y(x.v)}).join(" ")+'" style="stroke:'+dvColor(it,0)+'"/></svg>'+d.map(function(x,i){return '<span class="dv-pt" style="left:'+X(i)+'%;top:'+(Y(x.v)*2)+'%;background:'+dvColor(it,0)+'"'+tip(x)+'>'+(it.lb!=="no"?'<b>'+lab(x.v)+'</b>':'')+'</span>'}).join("")+'</span><span class="dv-axis-l">'+d.map(function(x,i){return '<span style="left:'+X(i)+'%">'+esc(x.k)+'</span>'}).join("")+'</span>'+'<span class="vh">'+d.map(function(x){return esc(x.k)+": "+x.v}).join(", ")+'</span>';
 }
 var acc=0,seg_=d.map(function(x,i){var p=x.v/tot*100,c='<circle r="'+(it.v==="dona"?38:25)+'" cx="50" cy="50" pathLength="100" stroke-width="'+(it.v==="dona"?22:50)+'" stroke-dasharray="'+Math.max(0,p-(d.length>1?.6:0))+' 100" stroke-dashoffset="'+(-acc)+'" style="stroke:'+dvColor(it,i)+'"><title>'+esc(x.k+": "+num_(x.v)+" ("+pct(x.v)+")")+'</title></circle>';acc+=p;return c}).join("");
 return '<span class="dv-pie"><svg viewBox="0 0 100 100" aria-hidden="true"><g transform="rotate(-90 50 50)">'+seg_+'</g></svg>'+tabla("dv-leg")+'</span>';
}
function dvTop(n,has){var p=[];if(has("linea"))p.push('<span class="'+lineCls(n)+'">'+n.linea+'</span>');if(has("sello"))p.push('<span data-meter="'+n.nivel+'"></span>');if(has("nivel"))p.push('<span class="lvname">'+LV[n.nivel]+'</span>');return p.length?'<span class="dv-k">'+p.join("")+'</span>':''}
function dvMeta(n,has){var p=[];if(has("autor"))p.push(authorHTML(n,false));if(has("min"))p.push(n.min+" min");if(has("fecha")&&n.pub)p.push(fechaCorta(n));if(has("estado")){var f=flagHTML(n);if(f)p.push(f)}return p.length?'<span class="dv-m">'+p.join(" · ")+'</span>':''}
function segVals(por){var a={};NOTES.forEach(function(n){dvDim(n,por).forEach(function(k){a[k]=(a[k]||0)+1})});return Object.keys(a).sort(function(x,y){return a[y]-a[x]||(x<y?-1:1)}).slice(0,24).map(function(k){return [k,a[k]]})}
var SEG_NAME={linea:"Línea",autor:"Autoría",tema:"Tema",sello:"Sello"};
function segHTML(it,edit){
 var cur=SL[it.por];
 return '<span class="dv-h" data-rt="t">'+(it.t?fmtRich(it.t):SEG_NAME[it.por])+'</span><span class="sg sg-'+it.st+'" role="group" aria-label="'+esc(SEG_NAME[it.por])+'">'+
  '<button type="button" class="sg-b" data-sl="'+it.por+'" data-v="" aria-pressed="'+(!cur)+'">Todos</button>'+
  segVals(it.por).map(function(v){return '<button type="button" class="sg-b" data-sl="'+it.por+'" data-v="'+esc(v[0])+'" aria-pressed="'+(cur===v[0])+'">'+esc(v[0])+' <i>'+v[1]+'</i></button>'}).join("")+'</span>';
}
function dvRefresh(){
 [].forEach.call(document.querySelectorAll(".ci-datos[data-id],.ci-seg[data-id]"),function(el){
  var it=DVREG[el.dataset.id];if(!it)return;var inn=el.querySelector(".dv-in");if(!inn)return;
  inn.innerHTML=it.k==="seg"?segHTML(it,false):dvHTML(it,false);hydrate(inn);
 });
}
document.addEventListener("click",function(e){
 var b=e.target.closest&&e.target.closest("[data-sl]");if(!b||document.body.classList.contains("editando"))return;
 var d=b.dataset.sl,v=b.dataset.v;SL[d]=(SL[d]===v?"":v);dvRefresh();
});
function cvItemHTML(it,edit){
 var inner="",cls="ci ci-"+it.k+(it.k==="datos"?" dv-"+it.v+(it.ff?" cf-"+it.ff:""):"")+(it.k==="nota"?" cn-"+it.m+" fm-"+it.fm+(it.bd?"":" nb"):"")+(it.k==="img"?" fm-"+it.fm:"")+(it.k==="txt"?" cf-"+it.ff:"")+(it.fg||it.bg?" tint":"");
 var wrap=function(h,href,label){return href&&!edit?'<a class="ci-in" href="'+esc(href)+'"'+(label?' aria-label="'+esc(label)+'"':'')+'>'+h+'</a>':'<span class="ci-in">'+h+'</span>'};
 var vac=function(t){return '<div class="'+cls+'" data-id="'+it.id+'" style="'+cvStyle(it)+'"><span class="ci-in ci-vacia">'+t+'</span></div>'};
 if(it.k==="nota"){
  var n=bnote(it.nid);
  if(!n)return edit?vac("Elegí una nota"):"";
  var img=it.m!=="texto"&&okUrl(n.img)?'<img class="cn-img" src="'+esc(n.img)+'" alt="" loading="lazy" draggable="false">':"";
  var meta=[];if(it.sa)meta.push(authorHTML(n,false));if(it.sm)meta.push(n.min+' min');
  inner=wrap(img+'<span class="cn-t" style="text-align:'+it.al+'">'+((it.sk||it.ss)&&(it.etq||it.sk||it.ss)?'<span class="cn-k">'+(it.sk?esc(it.etq||n.linea):'')+(it.ss?'<span data-meter="'+n.nivel+'"></span>':'')+'</span>':'')+'<span class="cn-h">'+esc(n.titulo)+'</span>'+(it.dek&&n.resumen?'<span class="cn-d">'+esc(clip(n.resumen,160))+'</span>':'')+(meta.length?'<span class="cn-m">'+meta.join(" · ")+'</span>':'')+'</span>','#nota-'+n.id);
 }
 else if(it.k==="img"){
  if(!it.url)return edit?vac("Subí o pegá una imagen"):"";
  inner=wrap('<img src="'+esc(it.url)+'" alt="'+esc(it.alt)+'" draggable="false" loading="lazy" style="object-fit:'+it.fit+';object-position:'+it.fx+'% '+it.fy+'%;transform:scale('+it.zm+');transform-origin:'+it.fx+'% '+it.fy+'%">',it.link);
 }
 else if(it.k==="txt"){
  inner=wrap('<span class="ct" data-tx data-rt="tx" style="text-align:'+it.al+';font-weight:'+it.fw+'">'+fmtRich(it.tx||(edit?"Escribí acá":""))+'</span>',it.link);
 }
 else if(it.k==="lista"){
  var its=(it.ids||[]).map(bnote).filter(Boolean);
  if(!its.length&&!edit)return "";
  inner='<span class="ci-in">'+(it.t?'<span class="cl-k" data-rt="t">'+fmtRich(it.t)+'</span>':'')+'<span class="cl-ol">'+(its.length?its.map(function(n){var h='<span class="cl-t">'+esc(n.titulo)+'</span><span class="cl-m">'+esc(n.linea)+' · '+n.min+' min</span>';return edit?'<span class="cl-i">'+h+'</span>':'<a class="cl-i" href="#nota-'+esc(n.id)+'">'+h+'</a>'}).join(""):'<span class="ci-vacia">Elegí las notas</span>')+'</span></span>';
 }
 else if(it.k==="datos"){DVREG[it.id]=it;inner='<span class="ci-in dv-in">'+dvHTML(it,edit)+'</span>'}
 else if(it.k==="seg"){DVREG[it.id]=it;inner='<span class="ci-in dv-in">'+segHTML(it,edit)+'</span>'}
 else if(it.k==="forma"&&SHAPES[it.sh])inner='<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="'+SHAPES[it.sh]+'" vector-effect="non-scaling-stroke"/></svg>';
 else if(it.k==="deco")inner='<img src="assets/svg/'+it.nm+'.svg" alt="" draggable="false">';
 return '<div class="'+cls+(it.k==="forma"&&it.sh==="circ"?" circ":"")+'" data-id="'+it.id+'" style="'+cvStyle(it)+'"'+(it.k==="deco"||it.k==="forma"?' aria-hidden="true"':'')+'>'+inner+'</div>';
}
function canvasHTML(band,edit){
 return '<div class="cv-wrap"><div class="cv'+(edit?' edit':'')+'" data-band="'+band.id+'" style="--H:'+cvHeight(band,edit?25:0)+'">'+(band.items||[]).map(function(i){return cvItemHTML(i,edit)}).join("")+'</div></div>';
}
/* ---- ordenar la página: cada banda recibe un lugar (order) en la columna de la página ---- */
function cvSection(pg){return $("#v-"+(/^numero-/.test(pg)?"numero":pg))}
function cvOrder(i,part){return i*3+part}
/* textos de las partes propias que el equipo puede reescribir u ocultar (los que arma el sitio solo, no) */
var CAND="h1,h2,h3,h4,h5,p,li,figcaption,dt,dd,legend,.lbl,.kicker,td,th:not([scope=col])",DYN=".hero,.call,.index,.sub-box,.subscribe,form,#vols,#list,#stream,.nat-ov,.tabs,.lay,.about .secs";
function natCands(w,b){
 return [].filter.call(w.querySelectorAll(CAND),function(e){
  if(e.closest(DYN)&&!e.matches("legend"))return false;
  if(b&&b.n==="enc"&&e.matches(".page-title,.lead"))return false;
  return !e.querySelector("a,button,input,select,textarea,svg,img,ul,ol,div,section,p,h1,h2,h3,h4,form");
 });
}
/* partes de una banda propia que se pueden elegir y mover (en la portada, las de cada bloque; en las demás, los textos sueltos) */
var PART_SEL={tapa:".hero .kicker,.hero-title,.hero-meta,#hero-go,.hero-sample",convoca:".call .kicker,#h-call,.call .lead,.call .link-light,.call-sub",suscribe:".sub-h,.sub-p,.sub-form,.sub-msg"};
function natParts(w,b){
 if(b&&b.k==="nat"&&NAT.portada[b.n]&&PART_SEL[b.n])return [].slice.call(w.querySelectorAll(PART_SEL[b.n])).filter(function(e){return !e.closest(".nat-ov")});
 return natCands(w,b);
}
function applyMove(b,w){
 var cs=natParts(w,b),mv=b.mv||{};
 cs.forEach(function(e,i){var m=mv[String(i)],z=(b.sz||{})[String(i)]||1;e.style.zoom=z===1?"":z;if(m&&(m.x||m.y)){e.style.translate=m.x/z+"cqw "+m.y/z+"cqw";e.classList.add("el-moved")}else{e.style.translate="";e.classList.remove("el-moved")}});
}
function applyText(b,w,edit){
 var cs=natCands(w,b),tx=b.tx||{},hd=b.hd||[];
 cs.forEach(function(e,i){
  if(e.dataset.d0===undefined){e.dataset.d0=e.textContent;e.dataset.h0=e.innerHTML}
  var v=tx[String(i)];
  if(v!=null&&v!==""){e.innerHTML=fmtRich(v);e.dataset.mod="1"}else if(e.dataset.mod){if(e.dataset.h0!==undefined)e.innerHTML=e.dataset.h0;else e.textContent=e.dataset.d0;delete e.dataset.mod}
  e.classList.toggle("el-off",hd.indexOf(i)>=0&&!edit);e.classList.toggle("el-dim",hd.indexOf(i)>=0&&!!edit);
 });
}
var FLAT=".page-wrap,.send,.about,.nat-wrap",SKIP=".cv-zone,.band-sec,.bnd-strip";
function natAtoms(sec){
 var out=[];
 (function walk(par){[].forEach.call(par.children,function(e){
  if(e.matches(SKIP))return;
  if(e.matches(FLAT)){walk(e);return}
  out.push(e)})})(sec);
 out.forEach(function(e,i){if(e.dataset.i0===undefined)e.dataset.i0=String(i)});
 return out;
}
function natGroups(pg,sec){
 var g={},atoms=natAtoms(sec);
 if(pg==="portada"){Object.keys(NAT_SEL).forEach(function(k){var e=sec.querySelector(":scope>"+NAT_SEL[k]);if(e)g[k]=[e]});return g}
 var keys=natKeys(pg),base=pgBase(pg);
 if(base==="numeros"){
  atoms.forEach(function(e){(e.matches(".page-title,.lead")?(g.enc=g.enc||[]):(g.lista=g.lista||[])).push(e)});
 }else if(base==="nosotros"){
  var k=0;atoms.forEach(function(e){
   if(e.matches(".page-title,.lead"))(g.enc=g.enc||[]).push(e);
   else if(e.matches(".proc-sec")){k++;g["s"+k]=[e]}
   else{var last=k?"s"+k:"enc";(g[last]=g[last]||[]).push(e)}
  });
 }else g.contenido=atoms;
 return g;
}
function layoutPage(pg,bands,edit,stk){
 var sec=cvSection(pg);if(!sec)return null;
 sec.classList.add("bandcol");
 [].slice.call(sec.querySelectorAll(":scope>.cv-zone,:scope>.band-sec,:scope>.bnd-strip,:scope>.stk-layer")).forEach(function(e){e.remove()});
 [].slice.call(sec.querySelectorAll(":scope>.nat-wrap")).forEach(function(w){[].slice.call(w.children).forEach(function(e){if(!e.classList.contains("nat-ov"))sec.appendChild(e)});w.remove()});
 if(edit)[].forEach.call(sec.querySelectorAll("details.acc"),function(d){d.open=true});
 var groups=natGroups(pg,sec),used=[];
 Object.keys(groups).forEach(function(k){var gone=!bands.some(function(b){return b.k==="nat"&&b.n===k});groups[k].forEach(function(e){used.push(e);e.style.order="";e.classList.toggle("nat-gone",gone)})});
 [].forEach.call(sec.children,function(e){if(used.indexOf(e)<0&&!e.matches(FLAT))e.style.order="9999"});
 var zones={},pc=pg==="portada"?"":pageClass(pg),pl=placeBands(bands);
 sec.style.gridTemplateRows=pl.tracks;
 bands.forEach(function(b,i){
  var at=pl.at[i]||{row:0};
  var pos=function(el,r2){
   var t=b.k==="lienzo"?b.bg:b.tono;
   if(!el.classList.contains("bnd-strip")){if(b.air)el.classList.add("air-"+b.air);if(b.ln)el.classList.add("ln-"+b.ln)}
   if(!el.classList.contains("bnd-strip")){if(b.vj)el.classList.add("vj-"+b.vj);if(b.fg){el.classList.add("fgc");el.style.setProperty("--jr-fg","var(--"+b.fg+")")}else{el.classList.remove("fgc");el.style.removeProperty("--jr-fg")}}
   if(t&&!el.classList.contains("bnd-strip")){el.classList.add("tono","tono-"+t);if(!/^(papel|papel2|salvia)$/.test(t))el.classList.add("tono-dark")}
   if(b.free){el.classList.add("free");el.classList.remove("in-cols","con-pila");el.style.gridColumn=el.style.gridRow="";el.style.setProperty("--fx",b.free.x);el.style.setProperty("--fy",b.free.y);el.style.setProperty("--fw",b.free.w);return}
   el.classList.remove("free");el.style.gridColumn=(at.col+1)+" / span "+at.span;el.style.gridRow=r2;el.style.setProperty("--gc",(at.col+1)+" / span "+at.span);el.style.setProperty("--gr",r2);el.classList.toggle("in-cols",at.span<12);el.classList.toggle("con-pila",!!at.pila)};
  var r0=at.row;
  if(edit){var strip=document.createElement("div");strip.className="bnd-strip";strip.draggable=!b.free;strip.title="Arrastrá para mover esta banda; soltala a un costado de otra para armar columnas";strip.dataset.band=b.id;strip.style.order=cvOrder(i,1);pos(strip,String(r0));sec.appendChild(strip)}
  if(b.k==="lienzo"){
   var z=document.createElement("div");z.className="cv-zone";z.dataset.band=b.id;z.style.order=cvOrder(i,2);
   if(b.bg)z.style.background="var(--"+b.bg+")";z.classList.toggle("full",!!b.full);pos(z,at.content);sec.appendChild(z);zones[b.id]=z;
  }else if(b.k==="sec"){
   var sz=document.createElement("div");sz.className="band-sec";sz.dataset.band=b.id;sz.style.order=cvOrder(i,2);
   pos(sz,at.content);sec.appendChild(sz);zones[b.id]=sz;fillSec(b,sz,edit);
  }else{
   var els=(groups[b.n]||[]).slice().sort(function(a,c){return (+a.dataset.i0)-(+c.dataset.i0)});
   var w=document.createElement("div");w.className="nat-wrap"+(pc?" "+pc:"")+(b.full?" nat-full":"")+(b.hide?" bnd-off":"");w.dataset.band=b.id;w.style.order=cvOrder(i,2);
   els.forEach(function(e){w.appendChild(e)});
   var oi=b.ov||b.items||[];
   if(edit||oi.length){var d=document.createElement("div");d.className="nat-ov";d.innerHTML=canvasHTML({id:b.id,items:oi},edit);w.appendChild(d);hydrate(d)}
   pos(w,at.content);sec.appendChild(w);hydrate(w);
   if(pg!=="portada")applyText(b,w,edit);
   applyMove(b,w);
  }
 });
 /* lo que no es banda va al final, a todo el ancho */
 var endRow=pl.end;
 [].forEach.call(sec.children,function(e){if(!e.dataset.band&&!e.matches(FLAT)&&!e.matches(".bnd-strip,.stk-layer")){e.style.gridColumn="1 / -1";e.style.gridRow=String(endRow);e.style.setProperty("--gr",endRow)}});
 /* stickers: elementos sueltos sobre toda la página, sin banda */
 if(edit||(stk&&stk.length)){var ly=document.createElement("div");ly.className="nat-ov stk-layer";ly.innerHTML=canvasHTML({id:"stk",items:stk||[]},edit);sec.appendChild(ly);hydrate(ly)}
 sec.classList.toggle("has-free",bands.some(function(b){return !!b.free}));
 fitFree(sec);
 return {sec:sec,zones:zones};
}
/* la página se alarga para que las bandas sueltas no queden cortadas ni tapen el pie */
var freeRO=null;
function fitFree(sec){
 var all=[].slice.call(sec.querySelectorAll(":scope>.free:not(.bnd-strip)"));
 function fit(){var m=0;if(html.dataset.device==="desktop")[].forEach.call(sec.querySelectorAll(":scope>.free:not(.bnd-strip)"),function(e){if(!e.hidden&&e.offsetHeight)m=Math.max(m,e.offsetTop+e.offsetHeight)});sec.style.minHeight=m?Math.ceil(m)+"px":""}
 if(window.ResizeObserver){if(!freeRO)freeRO=new ResizeObserver(function(es){es.forEach(function(x){var p=x.target.parentNode;if(p&&p.__fit)p.__fit()})});sec.__fit=fit;all.forEach(function(e){freeRO.observe(e)})}
 fit();
}
/* cada fila de la grilla de 12 tiene columnas; en una columna se pueden apilar bandas (b.under) junto a otra más alta.
   Cada banda ocupa dos pistas (la tira de edición y el contenido); la última de cada columna llega hasta el final de la fila. */
function placeBands(bands){
 var rows=[],used=12;
 bands.forEach(function(b,i){
  if(b.free)return;
  var r=rows[rows.length-1],c=r&&r[r.length-1];
  if(b.under&&c&&c.span<12){c.list.push(i);return}
  var span=cvCw(b.cw);if(used+span>12){rows.push(r=[]);used=0}
  r.push({col:used,span:span,list:[i]});used+=span;
 });
 var at=[],tracks=[],line=1,stacked=false;
 rows.forEach(function(r){
  var depth=Math.max.apply(null,r.map(function(c){return c.list.length})),end=line+depth*2;
  if(depth>1)stacked=true;
  for(var k=0;k<depth*2;k++)tracks.push(depth>1?(k===depth*2-1?"1fr":"min-content"):"auto");
  r.forEach(function(c){c.list.forEach(function(i,k){var st=line+k*2;at[i]={pila:c.list.length>1,col:c.col,span:c.span,row:st,content:k===c.list.length-1?(st+1)+" / "+end:String(st+1)}})});
  line=end;
 });
 return {at:at,tracks:stacked?tracks.join(" "):"",end:line+2};
}
function pageClass(pg){return {numeros:"page-wrap",nosotros:"page-wrap about",enviar:"send",numero:""}[pgBase(pg)]||""}
/* sección automática: se arma con las notas que cumplen las condiciones */
function fillSec(b,el,edit){
 var notes=secNotes(b);
 el=el||document.querySelector('.band-sec[data-band="'+b.id+'"]');if(!el)return;
 el.innerHTML=secHTML({va:b.va,th:b.th,chips:b.chips,cc:b.cc,t:b.t,e:b.e,tp:b.tp,ta:b.ta,fz:b.fz,fn:b.fn,al:b.al,nav:b.nav,fe:b.fe,ids:notes.map(function(n){return n.id}),c:b.c||0,tam:b.tam,img:b.img,dek:b.dek===null?undefined:b.dek,x:b.x},edit);
 hydrate(el);
 var oi=b.ov||b.items||[];
 if(edit||oi.length){var d=document.createElement("div");d.className="nat-ov";d.innerHTML=canvasHTML({id:b.id,items:oi},edit);el.appendChild(d);hydrate(d)}
 var filtering=!!(F.q||F.autor||F.tema||F.fecha||F.linea!=="Todo");el.hidden=filtering&&!edit;
}
/* tapa, convocatoria y suscripción: textos y nota elegidos por el equipo */
var TAPA_OVR="";
function natEl(e,val){if(!e)return;if(e.dataset.d0===undefined){e.dataset.d0=e.textContent;e.dataset.h0=e.innerHTML}if(val)e.innerHTML=fmtRich(val);else e.innerHTML=e.dataset.h0}
/* textos de las partes de la portada que se editan en el lugar: selector → campo de la banda */
var NAT_TEXT={convoca:{".call .kicker":"k","#h-call":"t",".call .lead":"x",".call .link-light":"l",".call-sub":"s"},suscribe:{".sub-h":"t",".sub-p":"p"},enc:{".page-title":"t",".lead":"x"},indice:{"#h-indice":"t"}};
function applyNat(b,pg){
 if(b.k!=="nat"||!b.o)return;
 var o=b.o;
 if(b.n==="tapa"){TAPA_OVR=o.nid||"";heroRender()}
 else if(b.n==="convoca"||b.n==="suscribe"){Object.keys(NAT_TEXT[b.n]).forEach(function(q){$$(q).forEach(function(e){natEl(e,o[NAT_TEXT[b.n][q]])})})}
 else if(b.n==="enc"){var s=cvSection(pg||"numeros");if(s){natEl(s.querySelector(".page-title"),o.t);natEl(s.querySelector(".lead"),o.x)}}
}
function fillBlocks(){
 if(PVD)LAYOUTS[PVD.pg]=PVD.cv;
 var pgs=Object.keys(CV_PAGES).concat(view==="numero"&&CURKEY?[CURKEY]:[]);
 pgs.forEach(function(pg){
  if(window.JRLienzo&&window.JRLienzo.active()&&window.JRLienzo.page()===pg)return;
  var cv=cvNorm(LAYOUTS[pg],pg),L=layoutPage(pg,cv.bands,false,cv.stk);if(!L)return;
  cv.bands.forEach(function(b){
   if(b.k==="lienzo"){var z=L.zones[b.id];if(!b.items.length){z.remove();return}z.innerHTML=canvasHTML(b,false);hydrate(z)}
   else if(b.k==="sec"){var sz=L.zones[b.id];if(b.hide)sz.remove()}
   else applyNat(b,pg);
  });
  var ix=cv.bands.filter(function(b){return b.k==="nat"&&b.n==="indice"})[0];
  if(pg==="portada")applyIndex(ix?ix.o:idxNorm(null));
 });
 renderSecs();
}
/* índice configurable: campos, filtros y reglas */
var IDX=idxNorm(null),ordUser=false;
function applyIndex(o){
 IDX=o||idxNorm(null);
 var ix=$(".index");if(ix){
  ["tabs","autor","orden","fecha","vista","mas"].forEach(function(k){ix.classList.toggle("idx-no-"+k,!IDX.fl[k])});
  var h=$("#h-indice");if(h)h.innerHTML=IDX.t?fmtRich(IDX.t):"Índice";
 }
 if(IDX.ord&&!ordUser)F.orden=IDX.ord;
 if(IDX.vista&&!layPref())layApply(IDX.vista);
 renderList();
}
/* ---------- Números y volúmenes ---------- */
function findIssue(vol,n){for(var i=0;i<VOLS.length;i++){if(VOLS[i].vol===+vol){var a=VOLS[i].numeros.filter(function(x){return x.n===+n})[0];if(a)return {v:VOLS[i],i:a}}}return null}
function renderVols(){
 $("#vols").innerHTML=VOLS.map(function(v){
  return '<section class="vol" aria-label="Volumen '+v.vol+'"><h2>Volumen '+v.vol+' · '+v.anio+'</h2><div class="issues" data-layout="'+(layPref()||"lista")+'">'+v.numeros.map(function(i){
   var href="#numero-"+v.vol+"-"+i.n,d=i.d||{},cv=/^https:\/\//.test(d.cover||"")?d.cover:"";
   var intro=d.intro?clip(String(d.intro).replace(/[#>*_\[\]$|]/g,"").replace(/\s+/g," "),240):"";
   return '<article class="issue"><div class="mini'+(cv?' has-img':'')+'" aria-hidden="true">'+(cv?'<img src="'+esc(cv)+'" alt="" loading="lazy">':'<img src="assets/svg/arcos-marca.svg" alt=""><span>N.º '+i.n+'</span>')+'</div><div class="issue-body"><h3>'+esc(i.nombre)+'</h3><p class="meta">Vol. '+v.vol+' · N.º '+i.n+' · '+ph(i.fecha)+' · '+i.notas.length+' piezas</p>'+(intro?'<p class="issue-sum">'+esc(intro)+'</p>':'')+'<div class="issue-actions"><a class="btn btn-dark" href="'+href+'">Leer en pantalla</a>'+
    (i.pdf?'<a class="btn btn-line" href="'+esc(i.pdf)+'" download>Descargar PDF</a>':'<a class="btn btn-line" href="'+href+'?imprimir=1">Guardar como PDF</a>')+'</div></div></article>';
  }).join("")+'</div></section>';
 }).join("");
}
function tocItem(a,i,base,sum){
 return '<li><a href="'+base+'" data-jump="b-'+a.id+'">'+(a.img?'<span class="toc-img" aria-hidden="true"><img src="'+esc(a.img)+'" alt="" loading="lazy"></span>':'')+'<span class="tn">'+String(i+1).padStart(2,"0")+'</span><span><span class="tt">'+esc(a.titulo)+'</span><span class="tm"><span class="'+lineCls(a)+'">'+a.linea+'</span><span data-meter="'+a.nivel+'"></span><span>'+LV[a.nivel]+'</span><span>'+authorHTML(a,false)+'</span></span>'+(a.real&&a.resumen?'<span class="toc-sum">'+esc(clip(a.resumen,220))+'</span>':'')+'</span></a></li>';
}
function renderIssue(vol,n){
 CURKEY="numero-"+(+vol)+"-"+(+n);
 var f=findIssue(vol,n);if(!f)return false;
 var v=f.v,iss=f.i,d=iss.d||{},base="#numero-"+v.vol+"-"+iss.n,raw=iss.notas.map(byId).filter(Boolean);
 var secs=(d.secs||[]).filter(Boolean),asig=d.asig||{},groups=[];
 /* orden del libro: primero las notas sin sección, después cada sección con sus notas */
 groups.push({t:"",items:raw.filter(function(a){return asig[a.id]==null||!(d.secs||[])[asig[a.id]]})});
 (d.secs||[]).forEach(function(nm,si){if(!nm)return;groups.push({t:nm,items:raw.filter(function(a){return asig[a.id]===si})})});
 groups=groups.filter(function(g){return g.items.length});
 var items=[];groups.forEach(function(g){g.items.forEach(function(a){a._sec=g.t;items.push(a)})});
 var cv=/^https:\/\//.test(d.cover||"")?d.cover:"",extras=(d.extras||[]).filter(function(x){return x&&x.t&&x.x});
 var lay=layPref()||(/^(lista|descripciones|mosaico)$/.test(d.layout||"")?d.layout:"lista");
 var h='<div class="book-bar"><a class="back" href="#numeros">← Números</a><div class="btns"><a class="btn btn-line" href="#feed">Leer como feed</a>'+(iss.pdf?'<a class="btn btn-dark" href="'+esc(iss.pdf)+'" download>Descargar PDF</a>':'<button class="btn btn-dark" type="button" data-print>Guardar como PDF</button>')+'</div></div>';
 var dim=d.covd==null?58:Math.max(0,Math.min(90,+d.covd||0)),covs=d.covs==null||d.covs===""?"Círculo de Ciencias Políticas<br>UCEMA":esc(d.covs);
 h+='<section class="sheet cover'+(cv?' has-photo':'')+'" aria-label="Tapa" style="--dim:'+(dim/100)+'">'+(cv?'<img class="cover-photo" src="'+esc(cv)+'" alt="" loading="eager">':'<img class="cover-arcs" src="assets/svg/arcos-marca.svg" alt="" aria-hidden="true">')+'<div class="cover-txt"><p class="cover-kicker">Volumen '+v.vol+' · Número '+iss.n+'</p><h1 class="cover-title" tabindex="-1">'+esc(d.covt||iss.nombre)+'</h1><p class="cover-sub">'+covs+'</p></div><div class="cover-foot"><img src="assets/img/logotipo-tinta.webp" width="700" height="332" alt="Junto"><span>'+v.anio+'</span></div></section>';
 h+='<section class="sheet colophon" aria-label="Datos de la edición"><h2 class="sec-head">Datos de la edición</h2><dl>'+teamRows(false)+'<div><dt>Licencia</dt><dd>CC BY-NC-ND 4.0</dd></div><div><dt>Fecha</dt><dd>'+ph(iss.fecha)+'</dd></div></dl></section>';
 var apos=(d.apos||[]).filter(function(a){return a&&a.x});
 if(d.intro||apos.length){
  var eid="ed-"+v.vol+"-"+iss.n;
  h+='<section class="sheet editorial" aria-label="'+esc(d.introt||"Editorial")+'"><h2 class="sec-head">'+esc(d.introt||"Editorial")+'</h2><div class="ed-grid"><div class="b-body">'+(d.intro?bodyHTML({id:eid,real:true,cuerpo:d.intro},true):"")+'</div>'+
   (apos.length?'<div class="apos-col">'+apos.map(function(a){return '<aside class="apos">'+(a.t?'<p class="lbl">'+esc(a.t)+'</p>':'')+'<p>'+inline(a.x)+'</p></aside>'}).join("")+'</div>':'')+'</div></section>';
 }
 h+='<section class="sheet" aria-label="Índice"><div class="toc-head"><h2 class="sec-head">Índice</h2>'+layToggle(lay,"toc")+'</div>';
 var k=0;
 groups.forEach(function(g){
  h+=(g.t?'<h3 class="toc-sec">'+esc(g.t)+'</h3>':'')+'<ol class="toc" data-layout="'+lay+'">'+g.items.map(function(a){return tocItem(a,k++,base)}).join("")+'</ol>';
 });
 if(extras.length)h+='<h3 class="toc-sec">Más en este número</h3><ol class="toc" data-layout="lista">'+extras.map(function(x,i){return '<li><a href="'+base+'" data-jump="x-'+i+'"><span class="tn">'+String(++k).padStart(2,"0")+'</span><span><span class="tt">'+esc(x.t)+'</span></span></a></li>'}).join("")+'</ol>';
 h+='</section>';
 items.forEach(function(a){
  var fk=fake(a);
  h+='<section class="sheet" id="b-'+a.id+'" aria-labelledby="bt-'+a.id+'"><header class="b-head"><p class="b-sec">'+(a._sec?'<span class="b-secname">'+esc(a._sec)+'</span>':'')+'<span class="'+lineCls(a)+'">'+a.linea+'</span><span data-meter="'+a.nivel+'"></span><span>'+LV[a.nivel]+'</span>'+rdaTag(a)+'</p><h2 class="b-title" id="bt-'+a.id+'">'+esc(a.titulo)+'</h2><p class="b-by">'+authorHTML(a,false)+' · '+fechaNota(a)+' · '+a.min+' min de lectura</p></header>'+
  '<div class="b-sum"><p class="lbl">Resumen'+(a.real?'':' '+ph("[LOREM IPSUM]"))+'</p><p>'+esc(fk.resumen)+'</p></div>'+
  '<div class="b-body">'+bodyHTML(a,true)+'</div>'+
  (fk.notes.length?'<div class="b-notes">'+fk.notes.map(function(t,i){return '<p>'+(i+1)+'. '+esc(t)+'</p>'}).join("")+'</div>':'')+
  '<div class="b-cite"><p class="lbl">Cómo citar</p><p>'+citaHTML(a,v.vol,iss.n)+'</p></div></section>';
 });
 extras.forEach(function(x,i){
  h+='<section class="sheet" id="x-'+i+'" aria-label="'+esc(x.t)+'"><header class="b-head"><h2 class="b-title">'+esc(x.t)+'</h2></header><div class="b-body">'+bodyHTML({id:"x-"+v.vol+"-"+iss.n+"-"+i,real:true,cuerpo:x.x},true)+'</div></section>';
 });
 var b=$("#book");b.innerHTML=h;hydrate(b);
 document.title=iss.nombre+" · Vol. "+v.vol+" · Junto";
 return true;
}
/* antes de imprimir: se fuerzan todas las imágenes (las diferidas no cargaban y salían en blanco) y se espera a que estén listas */
function printNow(){
 var imgs=$$("#book img");
 imgs.forEach(function(i){i.loading="eager";i.decoding="sync"});
 var wait=imgs.map(function(i){return i.complete&&i.naturalWidth?Promise.resolve():new Promise(function(r){i.addEventListener("load",r,{once:true});i.addEventListener("error",r,{once:true});setTimeout(r,8000)})});
 var go=function(){setTimeout(function(){window.print()},150)};
 Promise.all(wait).then(function(){return window.katex&&document.fonts?document.fonts.ready:null}).then(go,go);
}
window.addEventListener("beforeprint",function(){$$("#book img[loading=lazy]").forEach(function(i){i.loading="eager"})});
document.addEventListener("click",function(e){
 var j=e.target.closest("[data-jump]");if(j){e.preventDefault();var el=document.getElementById(j.dataset.jump);if(el)el.scrollIntoView({behavior:reduce.matches?"auto":"smooth",block:"start"})}
 if(e.target.closest("[data-print]"))printNow();
});

/* ---------- Enviar ---------- */
function words(s){s=String(s).trim();return s?s.split(/\s+/).length:0}
var FM={t:$("#f-titulo"),tipo:$("#f-tipo"),r:$("#f-resumen"),n:$("#f-nombre"),e:$("#f-email"),a:$("#f-autoria"),l:$("#f-licencia"),fm:$("#f-formato")},touched={};
function modo(){return $('input[name="modo"]:checked').value}
var rules=[
 ["titulo","el título",function(){return FM.t.value.trim().length>=8},[FM.t],"e-titulo"],
 ["tipo","el tipo de pieza",function(){return FM.tipo.value!==""},[FM.tipo],"e-tipo"],
 ["resumen","el resumen",function(){var v=FM.r.value.trim();return v.length>=40&&words(v)<=300},[FM.r],"e-resumen"],
 ["texto","el texto principal",function(){return WORK.some(function(x){return x.kind==="texto"})},[],"e-texto"],
 ["nombre","tu nombre",function(){return modo()==="anonimo"||FM.n.value.trim().length>=3},[FM.n],"e-nombre"],
 ["email","tu email",function(){return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(FM.e.value.trim())},[FM.e],"e-email"],
 ["formato","la declaración de formato",function(){return !esAcad()||FM.fm.checked},[],null],
 ["declaraciones","las dos declaraciones",function(){return FM.a.checked&&FM.l.checked},[],null]
];
function esAcad(){var o=FM.tipo.options[FM.tipo.selectedIndex];return !!o&&o.dataset.linea==="Académico"}

function validate(){
 $("#wrap-formato").hidden=!esAcad();
 var missing=[];
 rules.forEach(function(r){var ok=r[2]();if(!ok)missing.push(r[1]);
  if(r[4]){var s=touched[r[0]]&&!ok;$("#"+r[4]).hidden=!s;r[3].forEach(function(x){s?x.setAttribute("aria-invalid","true"):x.removeAttribute("aria-invalid")})}});
 $("#submit").disabled=missing.length>0;
 $("#falta").textContent=missing.length?"Falta completar: "+missing.join(", ")+".":"Todo listo para enviar.";
 $("#c-resumen").textContent=words(FM.r.value)+" de 300 palabras";
 return missing.length===0;
}
[["titulo",FM.t],["tipo",FM.tipo],["resumen",FM.r],["nombre",FM.n],["email",FM.e]].forEach(function(p){
 p[1].addEventListener("blur",function(){touched[p[0]]=true;validate()});
 p[1].addEventListener("input",validate);p[1].addEventListener("change",validate);
});
/* ---- Área de trabajo del envío: archivos y enlaces, cada uno con su clasificación y su descripción ---- */
var WORK=[],wid=0;
var KINDS={texto:"Texto principal / nota",portada:"Imagen de portada",imagen:"Figura del texto",enlace:"Video o enlace"};
var MAXF=5*1024*1024;
function isImg(f){return /^image\/(jpeg|png|webp)$/.test(f.type)}
function isDoc(f){return /\.docx$/i.test(f.name)}
function workMsg(t){var m=$("#work-msg");m.hidden=!t;m.textContent=t||""}
function wHas(kind,except){return WORK.some(function(x){return x.kind===kind&&x.id!==except})}
function addFiles(list){
 var msg=[];
 [].slice.call(list).forEach(function(f){
  if(f.size>MAXF){msg.push("«"+f.name+"» pesa más de 5 MB: subilo a Drive y agregalo como enlace.");return}
  if(isDoc(f)){
   if(wHas("texto")){msg.push("Ya hay un texto principal. «"+f.name+"» no se agregó: dejá un solo archivo de texto.");return}
   WORK.push({id:++wid,kind:"texto",file:f,label:""});
  }else if(isImg(f)){
   if(WORK.filter(function(x){return x.kind==="imagen"}).length>=6&&wHas("portada")){msg.push("Hasta 6 imágenes dentro del texto.");return}
   WORK.push({id:++wid,kind:wHas("portada")?"imagen":"portada",file:f,label:""});
  }else msg.push("«"+f.name+"»: tipo no admitido: el texto va en Word (.docx) y las imágenes en JPG, PNG o WebP.");
 });
 workMsg(msg.join(" "));touched.texto=true;drawWork();
}
function addLink(){
 var inp=$("#f-newlink"),u=inp.value.trim();
 if(!/^https?:\/\/\S+\.\S+/.test(u)){workMsg("Pegá un enlace que empiece con https://");inp.focus();return}
 if(WORK.filter(function(x){return x.url}).length>=20){workMsg("Hasta 20 enlaces.");return}
 WORK.push({id:++wid,kind:wHas("texto")?"enlace":(/youtu|vimeo|x\.com|twitter\./i.test(u)?"enlace":"texto"),url:u,label:""});
 inp.value="";workMsg("");touched.texto=true;drawWork();
}
function setKind(id,k){
 var it=WORK.filter(function(x){return x.id===id})[0];if(!it)return;
 if(k==="texto"&&wHas("texto",id)){workMsg("Ya hay un texto principal; cambialo primero.");drawWork();return}
 if(k==="portada"&&wHas("portada",id)){WORK.forEach(function(x){if(x.kind==="portada"&&x.id!==id)x.kind="imagen"});}
 it.kind=k;workMsg("");drawWork();
}
function linkType(u){return /(youtube\.com|youtu\.be|vimeo\.com)/i.test(u)?"video":/(x|twitter)\.com\/[^\s]+\/status\//i.test(u)?"tweet":"enlace"}
function drawWork(){
 var n=0,nv=0,nt=0,ne=0,ul=$("#items");
 ul.innerHTML=WORK.map(function(it){
  var opts=it.file?(isDoc(it.file)?["texto"]:["portada","imagen"]):["texto","enlace"];
  var num=it.kind==="imagen"?++n:0,lt=it.kind==="enlace"?linkType(it.url):"",tag=num?"Figura "+num:lt==="video"?"Video "+(++nv):lt==="tweet"?"Tweet "+(++nt):lt==="enlace"?"Enlace "+(++ne):KINDS[it.kind];
  var ph={texto:"Descripción (opcional)",portada:"Descripción o pie de la portada",imagen:"Pie de la figura (y su {Figura N, …} en el texto)",enlace:"Texto del enlace, y su {Video N, …}, {Tweet N, …} o {Enlace N, …} en el texto"}[it.kind];
  var nm=it.file?it.file.name:it.url;
  return '<li class="item" data-k="'+it.kind+'"><div class="it-top"><span class="it-n">'+tag+'</span><span class="it-name" title="'+esc(nm)+'">'+esc(nm)+'</span>'+
   '<select data-w="kind" data-id="'+it.id+'" aria-label="Clasificación de '+esc(nm)+'">'+opts.map(function(k){return '<option value="'+k+'"'+(k===it.kind?' selected':'')+'>'+KINDS[k]+'</option>'}).join("")+'</select>'+
   '<button class="it-x" type="button" data-w="del" data-id="'+it.id+'" aria-label="Quitar '+esc(nm)+'" title="Quitar">×</button></div>'+
   '<input type="text" data-w="label" data-id="'+it.id+'" maxlength="300" value="'+esc(it.label)+'" placeholder="'+ph+'" aria-label="Descripción"></li>';
 }).join("");
 validate();
}
var drop=$("#drop");
$("#drop-pick").addEventListener("click",function(e){e.stopPropagation();$("#f-files").click()});
drop.addEventListener("click",function(){$("#f-files").click()});
drop.addEventListener("keydown",function(e){if(e.key==="Enter"||e.key===" "){e.preventDefault();$("#f-files").click()}});
$("#f-files").addEventListener("change",function(){addFiles(this.files);this.value=""});
["dragenter","dragover"].forEach(function(n){drop.addEventListener(n,function(e){e.preventDefault();drop.classList.add("over")})});
["dragleave","drop"].forEach(function(n){drop.addEventListener(n,function(e){e.preventDefault();drop.classList.remove("over")})});
drop.addEventListener("drop",function(e){if(e.dataTransfer&&e.dataTransfer.files.length)addFiles(e.dataTransfer.files)});
$("#add-link").addEventListener("click",addLink);
$("#f-newlink").addEventListener("keydown",function(e){if(e.key==="Enter"){e.preventDefault();addLink()}});
$("#items").addEventListener("change",function(e){var t=e.target;if(t.dataset.w==="kind")setKind(+t.dataset.id,t.value)});
$("#items").addEventListener("input",function(e){var t=e.target;if(t.dataset.w==="label"){var it=WORK.filter(function(x){return x.id===+t.dataset.id})[0];if(it)it.label=t.value}});
$("#items").addEventListener("click",function(e){var b=e.target.closest("[data-w=del]");if(!b)return;WORK=WORK.filter(function(x){return x.id!==+b.dataset.id});drawWork()});
FM.tipo.addEventListener("change",validate);
[FM.a,FM.l,FM.fm].forEach(function(x){x.addEventListener("change",validate)});
$$('input[name="modo"]').forEach(function(r){r.addEventListener("change",function(){$("#wrap-nombre").hidden=modo()==="anonimo";validate()})});

/* número de seguimiento y datos para responder (el mail al equipo no lleva nombre ni email a la vista) */
function tracking(){
 var d=new Date(),a="23456789ABCDEFGHJKLMNPQRSTUVWXYZ",r=new Uint8Array(4),s="";
 (window.crypto||window.msCrypto).getRandomValues(r);for(var i=0;i<4;i++)s+=a[r[i]%a.length];
 var p=function(x){return String(x).padStart(2,"0")};
 return "JR-"+p(d.getFullYear()%100)+p(d.getMonth()+1)+p(d.getDate())+"-"+s;
}
function b64u(o){return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"")}
function unb64u(s){s=s.replace(/-/g,"+").replace(/_/g,"/");while(s.length%4)s+="=";return JSON.parse(decodeURIComponent(escape(atob(s))))}
function baseUrl(){return location.href.split("#")[0]}
var pending=null;
function collect(){
 var opt=FM.tipo.options[FM.tipo.selectedIndex];
 return {track:pending&&pending.keep?pending.track:tracking(),titulo:FM.t.value.trim(),tipo:FM.tipo.value,linea:opt.dataset.linea||"",resumen:FM.r.value.trim(),enlace:(WORK.filter(function(x){return x.kind==="texto"&&x.url})[0]||{url:""}).url,archivo:(WORK.filter(function(x){return x.kind==="texto"&&x.file})[0]||{}).file||null,tlabel:(WORK.filter(function(x){return x.kind==="texto"})[0]||{label:""}).label,nivel:+$('input[name="nivel"]:checked').value,modo:modo(),nombre:FM.n.value.trim(),email:FM.e.value.trim(),portada:(WORK.filter(function(x){return x.kind==="portada"})[0]||{}).file||null,portadaLabel:(WORK.filter(function(x){return x.kind==="portada"})[0]||{label:""}).label,imgs:WORK.filter(function(x){return x.kind==="imagen"}).map(function(x){return x.file}),imgLabels:WORK.filter(function(x){return x.kind==="imagen"}).map(function(x){return x.label}),links:WORK.filter(function(x){return x.kind==="enlace"}).map(function(x){return {url:x.url,etiqueta:x.label}}),keep:true};
}
function adminLink(d){return baseUrl()+"#responder/"+b64u({n:d.track,e:d.email,nm:d.modo==="nombre"?d.nombre:"",t:d.titulo,v:d.nivel})}
function matText(d){
 var o=[];if(d.tlabel)o.push("Texto: "+d.tlabel);if(d.portada)o.push("Portada: "+d.portada.name+(d.portadaLabel?" ("+d.portadaLabel+")":""));
 (d.imgs||[]).forEach(function(f,i){o.push("Figura "+(i+1)+": "+f.name+((d.imgLabels||[])[i]?" ("+d.imgLabels[i]+")":""))});
 (d.links||[]).forEach(function(l){o.push(l.url+(l.etiqueta?" ("+l.etiqueta+")":""))});
 return o.join(". ")||"—";
}
function mailFields(d){
 return [["Número de seguimiento",d.track],["Título",d.titulo],["Tipo",d.tipo],["Línea",d.linea],["Resumen",d.resumen],["Texto",d.enlace||("Archivo adjunto: "+(d.archivo?d.archivo.name:""))],["Material",matText(d)],["Sello pedido",LV[d.nivel]],["Cómo figura",d.modo==="nombre"?"Con nombre (se ve al responder)":"Anónimo"],["Declaraciones","Autoría e IA: sí. Licencia: sí."],["Responder al autor (solo administración)",adminLink(d)]];
}
function sendMail(d){
 var fd=new FormData();
 fd.append("_subject","Junto · Nueva pieza "+d.track+" · "+LV[d.nivel]);
 fd.append("_template","table");fd.append("_captcha","false");fd.append("_honey",$("#f-honey").value);
 mailFields(d).forEach(function(f){fd.append(f[0],f[1])});
 if(d.archivo)fd.append("attachment",d.archivo);
 return fetch("https://formsubmit.co/ajax/"+MAIL_CLUB,{method:"POST",headers:{Accept:"application/json"},body:fd}).then(function(r){return r.json()}).then(function(j){if(!(j&&(j.success===true||j.success==="true")))throw new Error(j&&j.message||"fallo");return j});
}
function fallbackHref(d){
 var body=mailFields(d).map(function(f){return f[0]+": "+f[1]}).join("\n\n")+(d.archivo?"\n\n(Adjuntá el archivo a este correo.)":"");
 return "mailto:"+MAIL_CLUB+"?subject="+encodeURIComponent("Junto · Nueva pieza "+d.track)+"&body="+encodeURIComponent(body);
}
function showForm(){$("#proc-wrap").hidden=false;$("#form-wrap").hidden=false;$("#ok").hidden=true;$("#fail").hidden=true}
function doSubmit(){
 var d=pending;var btn=$("#submit");btn.disabled=true;btn.textContent="Enviando…";
 var send=JRX.enabled?JRX.submit(d).then(function(t){d.track=t}):sendMail(d);
 send.then(function(){
  $("#proc-wrap").hidden=true;$("#form-wrap").hidden=true;$("#fail").hidden=true;$("#ok").hidden=false;
  $("#ok-hint").hidden=!JRX.enabled;$("#track-n").textContent=d.track;$("#ok-mail").textContent=d.email;$("#h-ok").focus();window.scrollTo(0,0);
  $("#form").reset();$("#wrap-nombre").hidden=false;touched={};pending=null;WORK=[];drawWork();workMsg("");hydrate($("#form"));validate();
 }).catch(function(){
  $("#proc-wrap").hidden=true;$("#form-wrap").hidden=true;$("#ok").hidden=true;$("#fail").hidden=false;
  $("#fail-n").textContent=d.track;$("#fail-mail").href=fallbackHref(d);$("#h-fail").focus();window.scrollTo(0,0);
 }).then(function(){btn.textContent="Enviar a revisión";validate()});
}
$("#form").addEventListener("submit",function(e){
 e.preventDefault();touched={titulo:1,tipo:1,resumen:1,texto:1,nombre:1,email:1};
 if(!validate()){var bad=$('[aria-invalid="true"]');if(bad)bad.focus();return}
 if($("#f-honey").value)return;
 pending=collect();doSubmit();
});
$("#retry").addEventListener("click",function(){if(pending){$("#fail").hidden=true;doSubmit()}});
$("#edit-back").addEventListener("click",function(){showForm();$("#h-enviar").focus()});
$("#track-copy").addEventListener("click",function(){var b=this,t=$("#track-n").textContent;copyText(t,function(){b.textContent="Copiado";setTimeout(function(){b.textContent="Copiar número"},1900)},function(){b.textContent="Seleccionalo y copialo"})});

/* ---------- Suscripción por mail (sin cuenta) ---------- */
document.addEventListener("submit",function(e){
 var f=e.target.closest(".sub-form");if(!f)return;
 e.preventDefault();
 var inp=$("input",f),ok=$(".sub-ok input",f),msg=$(".sub-msg",f.parentNode),btn=$("button",f),em=inp.value.trim();
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)){msg.textContent="Escribí un email válido.";msg.className="sub-msg bad";inp.setAttribute("aria-invalid","true");inp.focus();return}
 inp.removeAttribute("aria-invalid");if(!ok.checked){msg.textContent="Marcá la casilla para suscribirte.";msg.className="sub-msg bad";ok.focus();return}btn.disabled=true;msg.className="sub-msg";msg.textContent="Enviando…";
 JRX.subscribe(em).then(function(){msg.className="sub-msg good";msg.textContent="Listo. Si ese mail es tuyo, te escribimos para que confirmes la suscripción. Revisá también el spam.";inp.value="";ok.checked=false}).catch(function(){msg.className="sub-msg bad";msg.textContent="No pudimos anotarte ahora. Probá de nuevo en un rato."}).then(function(){btn.disabled=false});
});
var suscTok="";
function renderSusc(kind,tok){
 var m=$("#susc-msg"),b=$("#susc-baja");suscTok=tok;b.hidden=true;
 if(kind==="confirmar"){m.textContent="Confirmando…";JRX.confirmSub(tok).then(function(ok){m.textContent=ok?"Listo: tu suscripción está confirmada. Te escribimos cuando salga un número nuevo.":"Este enlace no es válido o ya se usó.";if(ok){b.hidden=false;b.textContent="Darme de baja"}}).catch(function(){m.textContent="No pudimos confirmar ahora. Probá de nuevo en un rato."})}
 else{m.textContent="¿Querés dejar de recibir las novedades de Junto?";b.hidden=false;b.textContent="Sí, darme de baja"}
}
$("#susc-baja").addEventListener("click",function(){var m=$("#susc-msg"),b=this;b.disabled=true;JRX.unsub(suscTok).then(function(ok){m.textContent=ok?"Listo: te diste de baja. No te vamos a escribir más.":"Este enlace no es válido o ya te habías dado de baja.";b.hidden=true}).catch(function(){m.textContent="No pudimos darte de baja ahora. Probá de nuevo en un rato."}).then(function(){b.disabled=false})});

/* ---------- Consultar el estado de un envío ---------- */
var ESTADO_TXT={recibido:"Recibida. El equipo todavía no empezó a revisarla.",en_revision:"En revisión.",devuelto:"Devuelta con comentarios: revisá tu mail.",aceptado:"Aceptada. Falta publicarla.",publicado:"Publicada.",archivado:"Archivada."};
$("#track-form").addEventListener("submit",function(e){
 e.preventDefault();var res=$("#track-res"),t=$("#t-num").value.trim(),m=$("#t-mail").value.trim();
 if(!t||!m){res.textContent="Completá el número y el mail.";return}
 res.textContent="Buscando…";
 JRX.track(t,m).then(function(r){res.textContent=r&&r.length?"«"+r[0].titulo+"»: "+(ESTADO_TXT[r[0].estado]||r[0].estado):"No encontramos un envío con esos datos."}).catch(function(){res.textContent="No pudimos consultarlo ahora. Probá de nuevo en un rato."});
});

/* ---------- Responder (administración) ---------- */
function renderResponder(tok){
 var o;try{o=unb64u(tok)}catch(e){o=null}
 var box=$("#resp-body");
 if(!o||!o.n||!o.e){box.innerHTML='<p class="lead">El enlace no es válido o está incompleto.</p>';return}
 var saludo=o.nm?"Hola "+o.nm+":":"Hola:";
 var body=saludo+"\n\nRecibimos tu pieza «"+o.t+"». Tu número de seguimiento es "+o.n+".\n\nSello pedido: "+LV[o.v||1]+".\n\nGuardá este número: lo vas a necesitar para cualquier consulta.\n\nEquipo editorial de Junto\nCírculo de Ciencias Políticas · UCEMA";
 var subj="Junto · Recibimos tu pieza · Seguimiento "+o.n;
 box.innerHTML='<div class="resp"><p class="lead" style="margin:0">Esta página arma la respuesta al autor con el número de seguimiento. Solo la ve quien abre el enlace del mail.</p><dl><div><dt>Seguimiento</dt><dd>'+esc(o.n)+'</dd></div><div><dt>Pieza</dt><dd>'+esc(o.t)+'</dd></div><div><dt>Figura como</dt><dd>'+(o.nm?esc(o.nm):"Anónimo")+'</dd></div><div><dt>Se responde a</dt><dd>'+esc(o.e)+'</dd></div></dl><div class="field"><label for="resp-text">Mensaje</label><textarea id="resp-text">'+esc(body)+'</textarea></div><div class="ok-actions"><a class="btn btn-dark" id="resp-gmail" target="_blank" rel="noopener">Responder en Gmail</a><a class="btn btn-line" id="resp-mailto">Abrir en mi correo</a></div><p class="note">El mensaje se puede editar antes de enviarlo. Estos datos viajan en el enlace del mail del equipo; no se guardan en ningún servidor.</p></div>';
 function upd(){var t=$("#resp-text").value;$("#resp-gmail").href="https://mail.google.com/mail/?view=cm&fs=1&to="+encodeURIComponent(o.e)+"&su="+encodeURIComponent(subj)+"&body="+encodeURIComponent(t);$("#resp-mailto").href="mailto:"+encodeURIComponent(o.e).replace(/%40/g,"@")+"?subject="+encodeURIComponent(subj)+"&body="+encodeURIComponent(t)}
 $("#resp-text").addEventListener("input",upd);upd();
}

/* ---------- Rutas por hash ---------- */
var TITLES={suscripcion:"Suscripción · Junto",ingresar:"Ingresar · Junto",cuenta:"Tu cuenta · Junto",admin:"Panel del equipo · Junto",portada:"Junto",terminos:"Términos y condiciones · Junto",numeros:"Hemeroteca · Junto",enviar:"Enviar una pieza · Junto",nosotros:"Sobre nosotros · Junto",autor:"Autor/a · Junto",privacidad:"Política de privacidad · Junto",responder:"Responder un envío · Junto"};
var firstRoute=true;
function show(v,nav,title){
 view=v;
 $$("[data-view]").forEach(function(s){s.hidden=s.dataset.view!==v});
 $("#foot").hidden=v==="nota";
 $$("[data-nav]").forEach(function(a){a.dataset.nav===nav?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")});
 if(title)document.title=title;
 var sec=$('[data-view="'+v+'"]');sec.classList.remove("enter");void sec.offsetWidth;sec.classList.add("enter");
 closeMenu();closeSearch();
 if(window.JRLienzo&&window.JRLienzo.active()&&window.JRLienzo.page()!==(v==="numero"?CURKEY:v))window.JRLienzo.stop(true);
 var tb={portada:"portada",nota:"feed",enviar:"enviar",cuenta:"cuenta",ingresar:"cuenta",admin:"cuenta"}[v];
 $$("[data-tb]").forEach(function(a){a.dataset.tb===tb?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")});
 updateAdminBar();
 resetPull();window.scrollTo(0,0);prog.style.transform="scaleX(0)";progBox.classList.remove("done");html.dataset.page=v;if(v!=="nota")watchView(null);
 if(!firstRoute){try{$("#contenido").focus({preventScroll:true})}catch(e){}}
 firstRoute=false;
}
/* n/<id>/ es la dirección propia de una nota (la escribe scripts/generar.mjs): se lee ahí mismo y al salir se vuelve a la raíz */
function enNota(id){var m=/\/n\/([a-z0-9-]+)\/(index\.html)?$/.exec(location.pathname);return !!(m&&window.JR_NOTA&&m[1]===(id||window.JR_NOTA))}
function raiz(){return new URL("./",document.baseURI).pathname}
if(window.JR_NOTA){
 /* con <base>, un enlace "#…" recargaría el sitio: se cambia la dirección acá y se sigue sin recargar */
 addEventListener("click",function(e){
  var a=e.target.closest&&e.target.closest('a[href^="#"]');
  if(!a||e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
  e.preventDefault();var h=a.getAttribute("href");
  if(h==="#contenido"){$("#contenido").focus();return}
  history.pushState(null,"",raiz()+h);dispatchEvent(new HashChangeEvent("hashchange"));
 });
 /* "atrás" hasta la nota: su dirección no tiene #, así que el navegador no avisa con hashchange */
 addEventListener("popstate",function(){if(!location.hash&&enNota())route()});
}
function parseHash(){
 var raw=location.hash.slice(1)||(enNota()?"nota-"+window.JR_NOTA:"portada"),qi=raw.indexOf("?"),path=qi<0?raw:raw.slice(0,qi),q={};
 if(qi>=0)raw.slice(qi+1).split("&").forEach(function(p){var kv=p.split("=");try{q[decodeURIComponent(kv[0])]=decodeURIComponent((kv[1]||"").replace(/\+/g," "))}catch(e){}});
 return {path:path,q:q};
}
function route(){
 var h=parseHash(),p=h.path,m;
 if(p==="feed"&&NOTES.length){FEEDSORT=["nuevas","leidas","queridas"].indexOf(h.q.orden)>-1?h.q.orden:"vos";show("nota","portada","Últimas notas · Junto");buildStream(null);return}
 if(p.indexOf("nota-")===0&&byId(p.slice(5))){show("nota","portada");buildStream(p.slice(5));return}
 if(p==="numeros"){renderVols();show("numeros","numeros",TITLES.numeros);return}
 if((m=/^numero-(\d+)-(\d+)$/.exec(p))&&findIssue(m[1],m[2])){
  var fi=findIssue(m[1],m[2]),nm1=m[1],nm2=m[2],pr=h.q.imprimir==="1";
  var doIssue=function(){renderIssue(nm1,nm2);show("numero","numeros");fillBlocks();if(pr){var go=function(){setTimeout(printNow,350)};document.fonts&&document.fonts.ready?document.fonts.ready.then(go):go()}};
  if(fi.i.notas.every(function(id){return bodyReady(byId(id))}))doIssue();
  else{show("numero","numeros");$("#book").innerHTML='<p class="note" style="padding:3rem 1.25rem">Cargando el número…</p>';loadBodies(fi.i.notas).then(function(){if(location.hash.indexOf("#numero-"+nm1+"-"+nm2)===0)doIssue()})}
  return}
 if(p==="proceso"){showForm();$("#track-box").hidden=!JRX.enabled;show("enviar","enviar",TITLES.enviar);var pw=$("#proc-wrap");if(pw&&!pw.hidden)setTimeout(function(){pw.scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})},60);return}
 if(p==="enviar"){showForm();$("#track-box").hidden=!JRX.enabled;show("enviar","enviar",TITLES.enviar);return}
 if(JRX.enabled&&(m=/^(suscripcion|baja)\/([A-Za-z0-9]+)$/.exec(p))){show("suscripcion","",TITLES.suscripcion);renderSusc(m[1]==="baja"?"baja":"confirmar",m[2]);return}
 if(p==="ingresar"&&JRX.enabled){if(JRX.user){location.hash="cuenta";return}$("#login-form").hidden=false;$("#login-ok").hidden=true;show("ingresar","",TITLES.ingresar);return}
 if(p==="guardadas"){location.hash="cuenta";return}
 if(p==="cuenta"){
  $("#cuenta-mail").textContent=JRX.user?(JRX.user.email||""):(JRX.enabled?"Ingresá para tener tus guardadas y tus lecturas en todos tus aparatos.":"");
  $("#cuenta-login").hidden=!!JRX.user||!JRX.enabled;$("#logout").hidden=!JRX.user;
  $("#u-cur").hidden=!JRX.user;$("#u-edit").hidden=!JRX.user;
  if(!JRX.user)$("#user-sec").hidden=true;else renderUser();
  renderGuardadas();
  var isTeam=!!(JRX.enabled&&JRX.admin);
  $("#acct-tabs").querySelector('[data-ct="equipo"]').hidden=!isTeam;
  $("#acct-tabs").querySelector('[data-ct="novedades"]').hidden=!JRX.user;
  if((CT==="equipo"&&!isTeam)||(CT==="novedades"&&!JRX.user))CT="guardadas";
  acctTab(CT);
  show("cuenta","",TITLES.cuenta);
  if(isTeam&&window.JRAdmin)window.JRAdmin.mount(undefined,$("#cuenta-admin-body"));
  return}
 if(p==="admin"&&JRX.enabled){
  if(!JRX.user){try{localStorage.setItem("jr-next","admin")}catch(e){}location.hash="ingresar";return}
  show("admin","",TITLES.admin);
  if(JRX.admin)window.JRAdmin.mount(h.q.editar);else{$("#admin-mail").textContent=JRX.user.email||"";$("#admin-body").innerHTML='<p class="lead">Este mail no está en el equipo. Pedile a quien administra que lo agregue a la tabla <code>admins</code>.</p>'}
  return}
 if(p.indexOf("autor/")===0){
  var an="";try{an=decodeURIComponent(p.slice(6))}catch(x){}
  var its=NOTES.filter(function(n){return n.autor===an});
  if(its.length){
   $("#au-name").textContent=an;
   var bio=BIOS[an];$("#au-bio").hidden=!bio;$("#au-bio").textContent=bio||"";
   var tl=0,tk=0;its.forEach(function(n){tl+=sv(n,"lectores");tk+=sv(n,"likes")});
   $("#au-count").textContent=its.length+(its.length===1?" nota publicada":" notas publicadas")+(tl>=3?" · "+tl+" lecturas":"")+(tk>0?" · "+tk+(tk===1?" me gusta":" me gusta"):"");
   var ah="";its.forEach(function(n,i){ah+=rowHTML(n,i)});$("#au-list").innerHTML=ah;hydrate($("#au-list"));
   show("autor","",an+" · Junto");return}
 }
 if(p==="filtro"){var ft=renderFiltro(h.q);show("filtro","",ft+" · Junto");return}
 if(p==="terminos"){show("terminos","",TITLES.terminos);return}
 if(p==="privacidad"){show("terminos","",TITLES.terminos);setTimeout(function(){var t=$("#h-privacidad");if(t){t.scrollIntoView();try{t.focus({preventScroll:true})}catch(e){}}},60);return}
 if(p==="nosotros"){show("nosotros","nosotros",TITLES.nosotros);return}
 if(p.indexOf("responder/")===0){renderResponder(p.slice(10));show("responder","",TITLES.responder);return}
 F={linea:["Periodismo","Académico"].indexOf(h.q.linea)>-1?h.q.linea:"Todo",autor:h.q.autor||"",tema:h.q.tema||"",q:h.q.q||"",orden:["nuevas","leidas","queridas"].indexOf(h.q.orden)>-1?h.q.orden:"",fecha:""};
 show("portada","portada",TITLES.portada);renderList();renderSecs();var hp=$("#home-pull-t");if(hp&&NOTES[0])hp.textContent=NOTES[0].titulo;
}
addEventListener("hashchange",function(){
 if(window.JR_NOTA&&location.hash&&location.pathname!==raiz())history.replaceState(null,"",raiz()+location.hash);
 var h=parseHash();
 if(view==="nota"&&h.path.indexOf("nota-")===0&&queue.indexOf(h.path.slice(5))>-1){goTo(h.path.slice(5));return}
 route();
});
$("#form").addEventListener("reset",function(){setTimeout(validate,0)});
})();
