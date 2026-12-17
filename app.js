/* Junto Review · comportamiento
   Datos en data/notes.json. Rutas por hash: #portada, #feed, #nota-<id>, #numeros, #numero-<vol>-<n>,
   #proceso, #enviar, #nosotros y #responder/<token> (solo administración). */
(function(){
"use strict";

/* ---------- Utilidades ---------- */
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
var html=document.documentElement,reduce=matchMedia("(prefers-reduced-motion: reduce)");
var MAIL_CLUB="clubrotterdamucema@gmail.com";
var LV=["","Abierto","Editado","Arbitrado"];
var C_LIGHT=["#8a3d2b","#8a6222","#3f6b5c"],C_DARK=["#d9876f","#d9ac5e","#8fbfa9"];
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function norm(s){return String(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase()}
function sr(t){var e=$("#sr");e.textContent="";setTimeout(function(){e.textContent=t},30)}
function ph(t){return '<span class="ph">'+esc(t)+'</span>'}
var ARROW='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
function meter(n,dark){
 var c=dark?C_DARK:C_LIGHT,h='<svg class="m" viewBox="0 0 18 16" aria-hidden="true">';
 for(var i=0;i<3;i++){h+= i<n ? '<rect x="'+(i*7)+'" y="1" width="4" height="14" rx="1" fill="'+c[i]+'"/>' : '<rect x="'+(i*7+.5)+'" y="1.5" width="3" height="13" rx="1" fill="none" stroke="currentColor" stroke-opacity=".55"/>';}
 return h+'</svg>';
}
function hydrate(root){$$("[data-meter]",root).forEach(function(el){el.innerHTML=meter(+el.dataset.meter,!!el.dataset.dark);el.style.display="inline-flex"})}
function copyText(txt,done,fail){try{navigator.clipboard.writeText(txt).then(done,fail)}catch(e){fail()}}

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
function authorHTML(n,link){
 if(!n.autor)return '<span class="anon">Anónimo</span>';
 var inner=/^\[/.test(n.autor)?ph(n.autor):esc(n.autor);
 return link?'<a href="#portada?autor='+encodeURIComponent(n.autor)+'">'+inner+'</a>':inner;
}
function authorPlain(n){return n.autor||"Anónimo"}
function issueTag(n){var i=issueOf[n.id];return i?"Vol. "+i.vol+" · N.º "+i.n:""}

fetch("data/notes.json").then(function(r){if(!r.ok)throw new Error(r.status);return r.json()}).then(function(d){
 NOTES=d.notas;VOLS=d.volumenes||[];
 VOLS.forEach(function(v){v.numeros.forEach(function(n){n.notas.forEach(function(id){issueOf[id]={vol:v.vol,anio:v.anio,n:n.n}})})});
 start();
}).catch(function(){
 var file=location.protocol==="file:";
 $("#contenido").innerHTML='<div class="page-wrap"><h1 class="page-title">No se pudieron cargar las notas.</h1><p class="lead">'+(file?'Estás abriendo el archivo directo y el navegador bloquea la lectura de <code>data/notes.json</code>. Abrilo con un servidor local: <code>python3 -m http.server</code> y entrá a <code>http://localhost:8000</code>.':'Probá recargar la página.')+'</p></div>';
});

function start(){
 detect();
 hemiciclo();
 buildAuthors();
 hydrate(document);
 renderList();validate();route();
 if(document.fonts&&document.fonts.ready)document.fonts.ready.then(moveInd);
 requestAnimationFrame(moveInd);
}

/* ---------- Hemiciclo animado (portada) ---------- */
function hemiciclo(){
 var cx=300,cy=308,rows=[[110,11],[150,15],[190,19],[230,23],[270,27]],k=0,h="",col=["var(--lacre-l)","var(--ocre-l)","var(--mar-l)"];
 rows.forEach(function(r){var n=r[1];for(var i=0;i<n;i++){var a=Math.PI*(1-i/(n-1)),x=cx+r[0]*Math.cos(a),y=cy-r[0]*Math.sin(a),g=Math.min(2,Math.floor(i/n*3));h+='<circle cx="'+x.toFixed(1)+'" cy="'+y.toFixed(1)+'" r="6.5" fill="'+col[g]+'" style="--d:'+(k++*8)+'ms"/>'}});
 $("#hemi").innerHTML=h;
}

/* ---------- Índice con filtros (línea, autor/a, tema, texto) ---------- */
var F={linea:"Todo",autor:"",tema:"",q:""},tabs=$$(".tab"),ind=$(".tab-ind");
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
function renderList(){
 var items=NOTES.filter(function(n){
  return (F.linea==="Todo"||n.linea===F.linea)&&(!F.autor||(F.autor==="__anon"?!n.autor:n.autor===F.autor))&&(!F.tema||n.tags.indexOf(F.tema)>-1)&&(!F.q||matches(n,F.q));
 }),h="";
 items.forEach(function(n,i){
  h+='<li style="--i:'+i+'"><a class="row" href="#nota-'+n.id+'"><span class="num" aria-hidden="true">'+String(i+1).padStart(2,"0")+'</span><span class="row-body"><span class="row-top"><span class="'+lineCls(n)+'">'+n.linea+'</span><span data-meter="'+n.nivel+'"></span><span class="lvname">'+LV[n.nivel]+'</span></span><span class="row-title">'+esc(n.titulo)+'</span><span class="row-meta">'+authorHTML(n,false)+' · '+n.min+' min</span></a></li>';
 });
 var l=$("#list");l.innerHTML=h;hydrate(l);
 $("#list-empty").hidden=items.length>0;
 tabs.forEach(function(t){t.setAttribute("aria-pressed",String(t.dataset.f===F.linea))});moveInd();
 $("#f-autor").value=F.autor;
 var c="";
 if(F.autor)c+='<li><button class="chip" type="button" data-clear="autor" aria-label="Quitar el filtro de autor/a">Autor/a: <b>'+(F.autor==="__anon"?"Anónimo":esc(F.autor))+'</b> ×</button></li>';
 if(F.tema)c+='<li><button class="chip" type="button" data-clear="tema" aria-label="Quitar el filtro de tema">Tema: <b>'+esc(F.tema)+'</b> ×</button></li>';
 if(F.q)c+='<li><button class="chip" type="button" data-clear="q" aria-label="Quitar la búsqueda">Búsqueda: <b>'+esc(F.q)+'</b> ×</button></li>';
 $("#active-filters").innerHTML=c;
 return items.length;
}
tabs.forEach(function(t){t.addEventListener("click",function(){F.linea=t.dataset.f;var n=renderList();sr(n+" piezas")})});
$("#f-autor").addEventListener("change",function(){F.autor=this.value;var n=renderList();sr(n+" piezas")});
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
   if(n.autor&&!seenA[n.autor]&&norm(n.autor).indexOf(nq)>-1){seenA[n.autor]=1;ch+='<a class="chip" href="#portada?autor='+encodeURIComponent(n.autor)+'" data-go>Autor/a: <b>'+esc(n.autor)+'</b></a>'}
   n.tags.forEach(function(t){if(!seenT[t]&&norm(t).indexOf(nq)>-1){seenT[t]=1;ch+='<a class="chip" href="#portada?tema='+encodeURIComponent(t)+'" data-go>Tema: <b>'+esc(t)+'</b></a>'}});
  });
  if(list.length>6)ch+='<a class="chip" href="#portada?q='+encodeURIComponent(q)+'" data-go>Ver las '+list.length+' en el índice</a>';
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

/* ---------- Lectura continua: feed y notas ---------- */
var queue=[],appended=0,curIdx=0,view="portada",streamMode="feed",busy=false;
function related(id){var b=byId(id);return NOTES.filter(function(n){return n.id!==id}).map(function(n,i){return {n:n,i:i,s:n.tags.filter(function(t){return b.tags.indexOf(t)>-1}).length*2+(n.linea===b.linea?1:0)}}).sort(function(a,b){return b.s-a.s||a.i-b.i}).map(function(x){return x.n})}
function articleHTML(n,idx,prev){
 var rng=n.linea==="Periodismo"?"600 a 1.500":"2.500 a 6.000",H=idx===0?"h1":"h2",chain="";
 if(idx>0){var sh=n.tags.filter(function(t){return prev.tags.indexOf(t)>-1})[0];chain='<div class="chain">Siguiente nota · '+(sh?"Porque leíste sobre "+esc(sh):"Más de "+n.linea.toLowerCase())+'</div>'}
 var it=issueTag(n);
 return chain+'<article class="art" data-id="'+n.id+'" aria-labelledby="t-'+n.id+'">'+
 '<p class="kicker"><span class="'+lineCls(n)+'">'+n.linea+'</span><span data-meter="'+n.nivel+'"></span><span class="lvname">'+LV[n.nivel]+'</span></p>'+
 '<'+H+' class="art-title" id="t-'+n.id+'">'+esc(n.titulo)+'</'+H+'>'+
 '<p class="byline">'+authorHTML(n,true)+' · '+ph("[FECHA]")+' · '+n.min+' min de lectura'+(it?' · <a href="#numeros">'+it+'</a>':'')+'</p>'+
 '<div class="dek"><p class="lbl">Resumen</p><p>'+ph("[RESUMEN DE 120 A 150 PALABRAS]")+'</p><ul class="tags" aria-label="Temas">'+n.tags.map(function(t){return '<li><a class="chip" href="#portada?tema='+encodeURIComponent(t)+'">'+esc(t)+'</a></li>'}).join("")+'</ul></div>'+
 '<div class="body"><p>'+ph("[CUERPO DE LA NOTA]")+' Texto del autor, de '+rng+' palabras.</p><blockquote class="pull"><img src="assets/svg/comillas-cuero.svg" alt="" width="40" height="32"><p>'+ph("[CITA DESTACADA]")+'</p></blockquote><p>'+ph("[SEGUNDO BLOQUE DEL TEXTO]")+'</p></div>'+
 '<aside class="cite" aria-label="Cómo citar"><p class="lbl">Cómo citar</p><p id="c-'+n.id+'">'+(n.autor?ph("[APELLIDO, N.]"):"Anónimo")+' ('+ph("[AÑO]")+'). '+esc(n.titulo)+'. '+ph("[NOMBRE DE LA REVISTA]")+', '+ph("[VOL.]")+'('+ph("[N.º]")+'). '+ph("[ENLACE]")+'</p><button class="btn btn-line" type="button" data-copy="c-'+n.id+'">Copiar cita</button></aside></article>';
}
function appendNext(){
 var id=queue[appended];if(!id){$("#fin").hidden=false;return false}
 var n=byId(id),prev=appended?byId(queue[appended-1]):null,s=$("#stream");
 s.insertAdjacentHTML("beforeend",articleHTML(n,appended,prev));hydrate(s.lastElementChild);appended++;
 if(appended>=queue.length)$("#fin").hidden=false;
 updateNext();return true;
}
function buildStream(id){
 $("#stream").innerHTML="";$("#fin").hidden=true;$("#loading").hidden=true;busy=false;
 streamMode=id?"nota":"feed";
 queue=id?[id].concat(related(id).map(function(n){return n.id})):NOTES.map(function(n){return n.id});
 appended=0;curIdx=0;appendNext();
 document.title=(id?byId(id).titulo:"Leer")+" · Junto";
}
function updateNext(){
 var nid=queue[curIdx+1];
 $("#dock-lbl").textContent=nid?"Siguiente nota":"Fin";
 $("#dock-title").textContent=nid?byId(nid).titulo:"Enviá tu pieza para el próximo número.";
 var up=queue.slice(curIdx+1,curIdx+5);
 $("#rail-list").innerHTML=up.map(function(id){var n=byId(id);return '<li><a href="#nota-'+id+'" data-goto="'+id+'"><span class="rl">'+n.linea+' · '+LV[n.nivel]+'</span><span class="rt">'+esc(n.titulo)+'</span></a></li>'}).join("");
 var go=$("#rail-go");if(!nid){go.href="#enviar";go.firstChild.textContent="Enviar mi pieza "}else{go.href="#nota-"+nid;go.firstChild.textContent="Seguir leyendo "}
}
function goTo(id){
 var idx=queue.indexOf(id);if(idx<0)return false;
 while(appended<=idx)appendNext();
 var el=$('.art[data-id="'+id+'"]');if(el)el.scrollIntoView({behavior:reduce.matches?"auto":"smooth",block:"start"});
 return true;
}
document.addEventListener("click",function(e){
 var g=e.target.closest("[data-goto]");if(g&&view==="nota"){if(goTo(g.dataset.goto))e.preventDefault()}
 if(e.target.closest("#rail-go")&&view==="nota"){var nid=queue[curIdx+1];if(nid){e.preventDefault();goTo(nid)}}
});
$("#dock-go").addEventListener("click",function(){var nid=queue[curIdx+1];if(!nid){location.hash="enviar";return}goTo(nid)});
var sent=$("#sentinel"),io=null;
if("IntersectionObserver" in window){io=new IntersectionObserver(function(es){
 if(!es[0].isIntersecting||view!=="nota"||busy)return;
 if(appended>=queue.length){$("#fin").hidden=false;return}
 busy=true;$("#loading").hidden=false;
 setTimeout(function(){appendNext();$("#loading").hidden=true;busy=false;io.unobserve(sent);io.observe(sent)},reduce.matches?0:450);
},{rootMargin:"0px 0px 500px 0px"});io.observe(sent)}

/* progreso de lectura y nota actual */
var prog=$("#progress"),tick=false;
function onScroll(){
 if(tick)return;tick=true;
 requestAnimationFrame(function(){
  tick=false;
  if(view!=="nota"){prog.style.transform="scaleX(0)";return}
  var arts=$$(".art"),cur=0;if(!arts.length)return;
  arts.forEach(function(a,i){if(a.getBoundingClientRect().top<=140)cur=i});
  var r=arts[cur].getBoundingClientRect(),tot=Math.max(r.height-innerHeight*.6,1);
  prog.style.transform="scaleX("+Math.max(0,Math.min(1,(120-r.top)/tot))+")";
  if(cur!==curIdx){curIdx=cur;updateNext();var id=arts[cur].dataset.id;document.title=byId(id).titulo+" · Junto";if(streamMode==="nota"){try{history.replaceState(null,"","#nota-"+id)}catch(e){}}}
 });
}
addEventListener("scroll",onScroll,{passive:true});

/* copiar cita y número de seguimiento */
document.addEventListener("click",function(e){
 var b=e.target.closest("[data-copy]");if(!b)return;
 var el=document.getElementById(b.dataset.copy),txt=el.textContent.trim();
 function back(t){b.textContent=t;setTimeout(function(){b.textContent="Copiar cita"},1900)}
 function fail(){var r=document.createRange();r.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(r);sr("Cita seleccionada. Copiala con el menú del navegador.");back("Cita seleccionada")}
 copyText(txt,function(){sr("Cita copiada");back("Copiada")},fail);
});

/* ---------- Números y volúmenes ---------- */
function findIssue(vol,n){for(var i=0;i<VOLS.length;i++){if(VOLS[i].vol===+vol){var a=VOLS[i].numeros.filter(function(x){return x.n===+n})[0];if(a)return {v:VOLS[i],i:a}}}return null}
function renderVols(){
 $("#vols").innerHTML=VOLS.map(function(v){
  return '<section class="vol" aria-label="Volumen '+v.vol+'"><h2>Volumen '+v.vol+' · '+v.anio+'</h2>'+v.numeros.map(function(i){
   var href="#numero-"+v.vol+"-"+i.n;
   return '<article class="issue"><div class="mini" aria-hidden="true"><img src="assets/svg/arcos-marca.svg" alt=""><span>N.º '+i.n+'</span></div><div class="issue-body"><h3>'+esc(i.nombre)+'</h3><p class="meta">Vol. '+v.vol+' · N.º '+i.n+' · '+ph(i.fecha)+' · '+i.notas.length+' piezas</p><div class="issue-actions"><a class="btn btn-dark" href="'+href+'">Leer en pantalla</a>'+
    (i.pdf?'<a class="btn btn-line" href="'+esc(i.pdf)+'" download>Descargar PDF</a>':'<a class="btn btn-line" href="'+href+'?imprimir=1">Guardar como PDF</a>')+'</div></div></article>';
  }).join("")+'</section>';
 }).join("");
}
function renderIssue(vol,n){
 var f=findIssue(vol,n);if(!f)return false;
 var v=f.v,iss=f.i,items=iss.notas.map(byId).filter(Boolean),base="#numero-"+v.vol+"-"+iss.n;
 var h='<div class="book-bar"><a class="back" href="#numeros">← Números</a><div class="btns"><a class="btn btn-line" href="#feed">Leer como feed</a>'+(iss.pdf?'<a class="btn btn-dark" href="'+esc(iss.pdf)+'" download>Descargar PDF</a>':'<button class="btn btn-dark" type="button" data-print>Guardar como PDF</button>')+'</div></div>';
 h+='<section class="sheet cover" aria-label="Tapa"><img class="cover-arcs" src="assets/svg/arcos-marca.svg" alt="" aria-hidden="true"><div class="cover-txt"><p class="cover-kicker">Volumen '+v.vol+' · Número '+iss.n+'</p><h1 class="cover-title" tabindex="-1">'+esc(iss.nombre)+'</h1><p class="cover-sub">Círculo de Ciencias Políticas<br>UCEMA</p></div><div class="cover-foot"><img src="assets/img/logotipo-tinta.webp" width="700" height="332" alt="Junto"><span>'+v.anio+'</span></div></section>';
 h+='<section class="sheet colophon" aria-label="Datos de la edición"><h2 class="sec-head">Datos de la edición</h2><dl><div><dt>Dirección</dt><dd>'+ph("[NOMBRE]")+'</dd></div><div><dt>Edición</dt><dd>'+ph("[NOMBRE]")+'</dd></div><div><dt>Revisores</dt><dd>'+ph("[NOMBRES]")+'</dd></div><div><dt>ISSN</dt><dd>'+ph("[ISSN]")+'</dd></div><div><dt>Licencia</dt><dd>'+ph("[LICENCIA]")+'</dd></div><div><dt>Fecha</dt><dd>'+ph(iss.fecha)+'</dd></div></dl></section>';
 h+='<section class="sheet" aria-label="Índice"><h2 class="sec-head">Índice</h2><ol class="toc">'+items.map(function(a,i){return '<li><a href="'+base+'" data-jump="b-'+a.id+'"><span class="tn">'+String(i+1).padStart(2,"0")+'</span><span><span class="tt">'+esc(a.titulo)+'</span><span class="tm"><span class="'+lineCls(a)+'">'+a.linea+'</span><span data-meter="'+a.nivel+'"></span><span>'+LV[a.nivel]+'</span><span>'+authorHTML(a,false)+'</span></span></span></a></li>'}).join("")+'</ol></section>';
 items.forEach(function(a){
  var rng=a.linea==="Periodismo"?"600 a 1.500":"2.500 a 6.000";
  h+='<section class="sheet" id="b-'+a.id+'" aria-labelledby="bt-'+a.id+'"><header class="b-head"><p class="b-sec"><span class="'+lineCls(a)+'">'+a.linea+'</span><span data-meter="'+a.nivel+'"></span><span>'+LV[a.nivel]+'</span></p><h2 class="b-title" id="bt-'+a.id+'">'+esc(a.titulo)+'</h2><p class="b-by">'+authorHTML(a,false)+' · '+ph("[FECHA]")+' · '+a.min+' min de lectura</p></header>'+
  '<div class="b-sum"><p class="lbl">Resumen</p><p>'+ph("[RESUMEN DE 120 A 150 PALABRAS]")+'</p></div>'+
  '<div class="b-body"><p>'+ph("[CUERPO DE LA NOTA]")+' Texto del autor, de '+rng+' palabras.</p><blockquote class="b-quote"><img src="assets/svg/comillas-cuero.svg" alt="" width="28" height="22"><p>'+ph("[CITA DESTACADA]")+'</p></blockquote><p>'+ph("[SEGUNDO BLOQUE DEL TEXTO]")+'</p><p>'+ph("[TERCER BLOQUE DEL TEXTO]")+'</p></div>'+
  '<div class="b-notes"><p>1. '+ph("[REFERENCIA O NOTA AL PIE]")+'</p></div>'+
  '<div class="b-cite"><p class="lbl">Cómo citar</p><p>'+(a.autor?ph("[APELLIDO, N.]"):"Anónimo")+' ('+ph("[AÑO]")+'). '+esc(a.titulo)+'. '+ph("[NOMBRE DE LA REVISTA]")+', '+v.vol+'('+iss.n+'). '+ph("[ENLACE]")+'</p></div></section>';
 });
 var b=$("#book");b.innerHTML=h;hydrate(b);
 document.title=iss.nombre+" · Vol. "+v.vol+" · Junto";
 return true;
}
document.addEventListener("click",function(e){
 var j=e.target.closest("[data-jump]");if(j){e.preventDefault();var el=document.getElementById(j.dataset.jump);if(el)el.scrollIntoView({behavior:reduce.matches?"auto":"smooth",block:"start"})}
 if(e.target.closest("[data-print]"))window.print();
});

/* ---------- Enviar ---------- */
var FM={t:$("#f-titulo"),tipo:$("#f-tipo"),r:$("#f-resumen"),u:$("#f-enlace"),f:$("#f-archivo"),n:$("#f-nombre"),e:$("#f-email"),a:$("#f-autoria"),l:$("#f-licencia")},touched={};
function modo(){return $('input[name="modo"]:checked').value}
var rules=[
 ["titulo","el título",function(){return FM.t.value.trim().length>=8},[FM.t],"e-titulo"],
 ["tipo","el tipo de pieza",function(){return FM.tipo.value!==""},[FM.tipo],"e-tipo"],
 ["resumen","el resumen",function(){return FM.r.value.trim().length>=40},[FM.r],"e-resumen"],
 ["texto","el enlace o el archivo",function(){return /^https?:\/\/\S+\.\S+/.test(FM.u.value.trim())||FM.f.files.length>0},[FM.u],"e-texto"],
 ["nombre","tu nombre",function(){return modo()==="anonimo"||FM.n.value.trim().length>=3},[FM.n],"e-nombre"],
 ["email","tu email",function(){return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(FM.e.value.trim())},[FM.e],"e-email"],
 ["declaraciones","las dos declaraciones",function(){return FM.a.checked&&FM.l.checked},[],null]
];
function validate(){
 var missing=[];
 rules.forEach(function(r){var ok=r[2]();if(!ok)missing.push(r[1]);
  if(r[4]){var s=touched[r[0]]&&!ok;$("#"+r[4]).hidden=!s;r[3].forEach(function(x){s?x.setAttribute("aria-invalid","true"):x.removeAttribute("aria-invalid")})}});
 $("#submit").disabled=missing.length>0;
 $("#falta").textContent=missing.length?"Falta completar: "+missing.join(", ")+".":"Todo listo para enviar.";
 $("#c-resumen").textContent=FM.r.value.length+" de 280";
 return missing.length===0;
}
[["titulo",FM.t],["tipo",FM.tipo],["resumen",FM.r],["texto",FM.u],["nombre",FM.n],["email",FM.e]].forEach(function(p){
 p[1].addEventListener("blur",function(){touched[p[0]]=true;validate()});
 p[1].addEventListener("input",validate);p[1].addEventListener("change",validate);
});
FM.f.addEventListener("change",function(){$("#file-name").textContent=FM.f.files.length?FM.f.files[0].name:"Ningún archivo elegido";touched.texto=true;validate()});
[FM.a,FM.l].forEach(function(x){x.addEventListener("change",validate)});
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
 return {track:pending&&pending.keep?pending.track:tracking(),titulo:FM.t.value.trim(),tipo:FM.tipo.value,linea:opt.dataset.linea||"",resumen:FM.r.value.trim(),enlace:FM.u.value.trim(),archivo:FM.f.files[0]||null,nivel:+$('input[name="nivel"]:checked').value,modo:modo(),nombre:FM.n.value.trim(),email:FM.e.value.trim(),keep:true};
}
function adminLink(d){return baseUrl()+"#responder/"+b64u({n:d.track,e:d.email,nm:d.modo==="nombre"?d.nombre:"",t:d.titulo,v:d.nivel})}
function mailFields(d){
 return [["Número de seguimiento",d.track],["Título",d.titulo],["Tipo",d.tipo],["Línea",d.linea],["Resumen",d.resumen],["Texto",d.enlace||("Archivo adjunto: "+(d.archivo?d.archivo.name:""))],["Sello pedido",LV[d.nivel]],["Cómo figura",d.modo==="nombre"?"Con nombre (se ve al responder)":"Anónimo"],["Declaraciones","Autoría e IA: sí. Licencia: sí."],["Responder al autor (solo administración)",adminLink(d)]];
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
function showForm(){$("#form-wrap").hidden=false;$("#ok").hidden=true;$("#fail").hidden=true}
function doSubmit(){
 var d=pending;var btn=$("#submit");btn.disabled=true;btn.textContent="Enviando…";
 sendMail(d).then(function(){
  $("#form-wrap").hidden=true;$("#fail").hidden=true;$("#ok").hidden=false;
  $("#track-n").textContent=d.track;$("#ok-mail").textContent=d.email;$("#h-ok").focus();window.scrollTo(0,0);
  $("#form").reset();$("#wrap-nombre").hidden=false;touched={};pending=null;$("#file-name").textContent="Ningún archivo elegido";hydrate($("#form"));validate();
 }).catch(function(){
  $("#form-wrap").hidden=true;$("#ok").hidden=true;$("#fail").hidden=false;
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
var TITLES={portada:"Junto Review",numeros:"Números · Junto",proceso:"Proceso de revisión · Junto",enviar:"Enviar una pieza · Junto",nosotros:"Sobre nosotros · Junto",responder:"Responder un envío · Junto"};
var firstRoute=true;
function show(v,nav,title){
 view=v;
 $$("[data-view]").forEach(function(s){s.hidden=s.dataset.view!==v});
 $("#dock").hidden=v!=="nota";$("#foot").hidden=v==="nota";
 $$("[data-nav]").forEach(function(a){a.dataset.nav===nav?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current")});
 if(title)document.title=title;
 var sec=$('[data-view="'+v+'"]');sec.classList.remove("enter");void sec.offsetWidth;sec.classList.add("enter");
 closeMenu();closeSearch();
 window.scrollTo(0,0);prog.style.transform="scaleX(0)";
 if(!firstRoute){try{$("#contenido").focus({preventScroll:true})}catch(e){}}
 firstRoute=false;
}
function parseHash(){
 var raw=location.hash.slice(1)||"portada",qi=raw.indexOf("?"),path=qi<0?raw:raw.slice(0,qi),q={};
 if(qi>=0)raw.slice(qi+1).split("&").forEach(function(p){var kv=p.split("=");try{q[decodeURIComponent(kv[0])]=decodeURIComponent((kv[1]||"").replace(/\+/g," "))}catch(e){}});
 return {path:path,q:q};
}
function route(){
 var h=parseHash(),p=h.path,m;
 if(p==="feed"){show("nota","feed","Leer · Junto");buildStream(null);updateNext();return}
 if(p.indexOf("nota-")===0&&byId(p.slice(5))){show("nota","feed");buildStream(p.slice(5));updateNext();return}
 if(p==="numeros"){renderVols();show("numeros","numeros",TITLES.numeros);return}
 if((m=/^numero-(\d+)-(\d+)$/.exec(p))&&findIssue(m[1],m[2])){renderIssue(m[1],m[2]);show("numero","numeros");if(h.q.imprimir==="1"){var go=function(){setTimeout(function(){window.print()},350)};document.fonts&&document.fonts.ready?document.fonts.ready.then(go):go()}return}
 if(p==="proceso"){show("proceso","proceso",TITLES.proceso);return}
 if(p==="enviar"){showForm();show("enviar","enviar",TITLES.enviar);return}
 if(p==="nosotros"){show("nosotros","nosotros",TITLES.nosotros);return}
 if(p.indexOf("responder/")===0){renderResponder(p.slice(10));show("responder","",TITLES.responder);return}
 F={linea:["Periodismo","Académico"].indexOf(h.q.linea)>-1?h.q.linea:"Todo",autor:h.q.autor||"",tema:h.q.tema||"",q:h.q.q||""};
 show("portada","portada",TITLES.portada);renderList();
}
addEventListener("hashchange",function(){
 var h=parseHash();
 if(view==="nota"&&h.path.indexOf("nota-")===0&&$('.art[data-id="'+h.path.slice(5)+'"]'))return;
 route();
});
$("#form").addEventListener("reset",function(){setTimeout(validate,0)});
})();
