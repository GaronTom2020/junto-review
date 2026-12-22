/* Lienzo: editor en el lugar, al estilo de un programa de diseño. La página entera es una pila de bandas: las propias de la
   página (tapa, secciones, índice…) se suben, bajan, ocultan y, el índice, se configura; las bandas de lienzo llevan elementos
   libres (nota, imagen, texto, lista, adorno, forma) que se arrastran, estiran, giran y duplican, y todo se ve al instante.
   Lo carga app.js solo cuando el equipo pide «Editar esta página». Sin dependencias. */
(function(){
"use strict";
var O=null,cv=null,sec=null,selBand=null,selEl=null,sel=null,hist=[],fut=[],last="",dirty=false,preview=false,frame=null,guides=null,box=null,clipb=null,editId=null,addOpen=false,idxOpen=false,drag=null,lastTap={id:"",t:0},selNote=null;
var lookOpen=false,multi=[],rich=null,lastEv=null,dragY=null,raf=0;
var WIDTHS=[[12,"Todo el ancho"],[11,"11/12"],[10,"5/6"],[9,"Tres cuartos"],[8,"Dos tercios"],[7,"7/12"],[6,"Mitad"],[5,"5/12"],[4,"Un tercio"],[3,"Un cuarto"],[2,"Un sexto"]];
var DECOS=["arcos-marca","hebras-esquina-tinta","hebras-tinta","hebras-papel","hemiciclo-secretarias","sello-tinta","sello-papel","comillas-cuero","comillas-papel","icono-agenda-tinta","icono-analisis-tinta","icono-ciencia-politica-tinta","icono-contacto-tinta","icono-debate-tinta","icono-equipo-tinta","icono-inscripciones-tinta","icono-lecturas-tinta","icono-votacion-tinta"];
var SHAPE_NAMES={tri:"Triángulo",rombo:"Rombo",penta:"Pentágono",hexa:"Hexágono",estrella:"Estrella",semi:"Semicírculo",cuarto:"Cuarto de círculo",arco:"Arco",flecha:"Flecha",cruz:"Cruz",globo:"Globo de texto",banderin:"Banderín"};
var COLS=["papel","papel2","salvia","musgo","nogal","cuero","lacre","ocre","mar"];
var CNAME={papel:"Papel",papel2:"Papel alto",salvia:"Salvia",musgo:"Musgo",nogal:"Nogal",cuero:"Cuero",lacre:"Lacre",ocre:"Ocre",mar:"Verde mar"};
function $(s,r){return (r||document).querySelector(s)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function clamp(v,a,b){return Math.min(b,Math.max(a,v))}
function round(v,d){var m=Math.pow(10,d||1);return Math.round(v*m)/m}
function snap(){return JSON.stringify(cv)}
function uid(){return Math.random().toString(36).slice(2,8)}
function stkBand(){cv.stk=cv.stk||[];return {id:"stk",k:"stk",items:cv.stk}}
function bandById(id){if(id==="stk")return stkBand();for(var i=0;i<cv.bands.length;i++)if(cv.bands[i].id===id)return cv.bands[i];return null}
function find(id){var sk=(cv.stk||[]);for(var q=0;q<sk.length;q++)if(sk[q].id===id)return {b:stkBand(),it:sk[q]};for(var i=0;i<cv.bands.length;i++){var b=cv.bands[i];if(!b.items)continue;for(var j=0;j<b.items.length;j++)if(b.items[j].id===id)return {b:b,it:b.items[j]}}return null}
function cur(){var f=sel&&find(sel);return f?f.it:null}
function curBand(){return selBand&&selBand!=="stk"?bandById(selBand):null}
function boxOf(bid){return sec&&sec.querySelector('.cv[data-band="'+bid+'"]')}
function itemEl(id){return sec&&sec.querySelector('.ci[data-id="'+id+'"]')}
function unit(){return box.getBoundingClientRect().width/100}

/* ---------- historial ---------- */
function commit(){hist.push(last);if(hist.length>80)hist.shift();last=snap();fut=[];dirty=true;renderBar()}
function restore(s){cv=JSON.parse(s);multi=[];if(sel&&!find(sel))sel=null;if(selBand&&!bandById(selBand))selBand=null;redraw();renderBar()}
function undo(){if(!hist.length)return;fut.push(last);last=hist.pop();dirty=true;restore(last)}
function redo(){if(!fut.length)return;hist.push(last);last=fut.pop();restore(last)}

/* ---------- dibujo ---------- */
function secName(b){return b.e==="etiquetas"?"Fila de etiquetas":"Sección: "+(O.plain(b.t)||"sin título")}
function stripHTML(b,i){
 var nm=b.k==="lienzo"?"Lienzo libre":(b.k==="sec"?secName(b):O.natLabel(b.n));
 return '<button type="button" class="bs-n" data-bs="sel">'+esc(nm)+(b.hide?' · oculta al público':'')+'</button><span class="bs-b">'+(b.k==="lienzo"?'':'<button type="button" data-bs="free">'+(b.free?'Anclar a la columna':'Mover libre')+'</button>')+(b.free?'<span class="bs-w" title="Arrastrá para cambiar el ancho">⇔ Estirar</span>':'')+'<button type="button" data-bs="up"'+(i?'':' disabled')+'>Subir</button><button type="button" data-bs="down"'+(i<cv.bands.length-1?'':' disabled')+'>Bajar</button></span>';
}
function redraw(){
 endRich();
 var L=O.layout(O.page,cv.bands,true,cv.stk);if(!L)return;
 sec=L.sec;
 cv.bands.forEach(function(b,i){
  var s=sec.querySelector('.bnd-strip[data-band="'+b.id+'"]');if(s)s.innerHTML=stripHTML(b,i);
  if(b.k==="lienzo"){var z=L.zones[b.id];z.innerHTML=O.render(b,true);O.hydrate(z);var bx=$(".cv",z);if(preview)bx.classList.add("preview")}
 });
 if(preview)sec.classList.add("cv-preview");else sec.classList.remove("cv-preview");
 var ix=cv.bands.filter(function(b){return b.k==="nat"&&b.n==="indice"})[0];if(ix&&O.page==="portada")O.applyIndex(ix.o);
 frame=document.createElement("div");frame.className="cv-sel";frame.hidden=true;
 frame.innerHTML=["nw","n","ne","e","se","s","sw","w"].map(function(h){return '<i data-h="'+h+'" class="h h-'+h+'"></i>'}).join("")+'<i data-h="rot" class="h h-rot" title="Girar"></i><b class="cv-deg" hidden></b>';
 guides=document.createElement("div");guides.className="cv-guides";
 syncY();markBand();markEl();markNote();syncFrame();markOverlap();
}
function markNote(){
 if(!sec)return;
 [].forEach.call(sec.querySelectorAll(".note-sel"),function(x){x.classList.remove("note-sel")});
 if(selNote){var a=sec.querySelector('.band-sec[data-band="'+selNote.band+'"] a[href="#nota-'+selNote.id+'"]');if(a)a.classList.add("note-sel");else selNote=null}
}
function markBand(){
 if(!sec)return;
 [].forEach.call(sec.querySelectorAll(".bnd-strip"),function(s){s.classList.toggle("on",s.dataset.band===selBand)});
 [].forEach.call(sec.querySelectorAll(".cv-zone,.band-sec,.nat-wrap"),function(z){z.classList.toggle("on",z.dataset.band===selBand)});
}
function refresh(it){
 var f=find(it.id),el=itemEl(it.id),h=O.itemHTML(it,true);
 if(el){var t=document.createElement("div");t.innerHTML=h;var n=t.firstChild;if(n){el.replaceWith(n);O.hydrate(n)}else el.remove()}
 else if(h&&f){var bx=boxOf(f.b.id);if(bx){var t2=document.createElement("div");t2.innerHTML=h;bx.appendChild(t2.firstChild)}}
 if(f){var bx2=boxOf(f.b.id);if(bx2)bx2.style.setProperty("--H",O.height(f.b,25))}
 syncFrame();
}
function syncFrame(){
 if(!frame)return;
 var f=sel&&find(sel);
 if(!f||preview){frame.hidden=true;return}
 var bx=boxOf(f.b.id);if(!bx){frame.hidden=true;return}
 if(frame.parentNode!==bx){bx.appendChild(frame);bx.appendChild(guides)}
 frame.hidden=false;
 frame.style.cssText="--x:"+f.it.x+";--y:"+f.it.y+";--w:"+f.it.w+";--h:"+f.it.h+";--r:"+f.it.r+"deg";
 markSel();
}
function selIds(){return sel?[sel].concat(multi):[]}
function markSel(){
 if(!sec)return;
 [].forEach.call(sec.querySelectorAll(".ci.sel"),function(e){e.classList.remove("sel")});
 selIds().forEach(function(id){var el=itemEl(id);if(el)el.classList.add("sel")});
}
function toggleMulti(id){
 if(!sel){select(id);return}
 var i=multi.indexOf(id);
 if(id===sel){sel=multi.shift()||null}else if(i>=0)multi.splice(i,1);else multi.push(id);
 markSel();syncFrame();renderBar();
}
function select(id,bandId){
 endRich();if(id!==sel||!id)multi=[];
 if(id)selNote=null;
 sel=id;
 if(id){var f=find(id);selBand=f?f.b.id:selBand}
 else if(bandId!==undefined)selBand=bandId;
 markSel();markBand();syncFrame();renderBar();
}

/* ---------- bandas ---------- */
function wrapOf(b){return sec&&sec.querySelector('.nat-wrap[data-band="'+b.id+'"]')}
function markEl(){
 [].forEach.call(sec.querySelectorAll(".el-sel"),function(e){e.classList.remove("el-sel")});
 var b=curBand();if(!b||selEl==null)return;var w=wrapOf(b);if(!w)return;var c=O.cands(w,b)[selEl];if(c)c.classList.add("el-sel");
}
function elText(){var b=curBand();if(!b||selEl==null)return null;var w=wrapOf(b),c=w&&O.cands(w,b)[selEl];return c||null}
function elEdit(){
 var c=elText();if(!c)return;var b=curBand(),i=selEl,k=natKey(b,c);
 if(k){richEdit(c,(b.o||{})[k],function(v){b.o=b.o||{};b.o[k]=v;O.applyNat(b)});return}
 richEdit(c,(b.tx||{})[String(i)],function(v){b.tx=b.tx||{};if(v)b.tx[String(i)]=v;else delete b.tx[String(i)];O.applyText(b,wrapOf(b),true);markEl()});
}
/* campo propio de la banda (título de la convocatoria, texto de la suscripción…) que corresponde a un elemento */
function natKey(b,el){var m=b&&b.k==="nat"&&O.natText[b.n];if(!m)return "";for(var q in m)if(el.matches(q))return m[q];return ""}
function elHide(){
 var b=curBand();if(!b||selEl==null)return;b.hd=b.hd||[];var k=b.hd.indexOf(selEl);
 if(k>=0)b.hd.splice(k,1);else b.hd.push(selEl);
 commit();O.applyText(b,wrapOf(b),true);markEl();
}
function elRestore(){var b=curBand();if(!b)return;b.hd=[];b.tx={};commit();O.applyText(b,wrapOf(b),true);markEl()}
function bandIndex(id){for(var i=0;i<cv.bands.length;i++)if(cv.bands[i].id===id)return i;return -1}
function moveBand(id,dir){var i=bandIndex(id),j=i+dir;if(i<0||j<0||j>=cv.bands.length)return;var b=cv.bands.splice(i,1)[0];cv.bands.splice(j,0,b);commit();redraw()}
function firstChips(){return O.tagList.slice(0,4).map(function(t){return {l:t,by:"tema",v:t}})}
function addBand(kind){
 var b=O.band(kind==="tags"?{k:"sec",t:"",e:"etiquetas",chips:firstChips()}:kind==="sec"?{k:"sec",t:"Nueva sección",e:"mosaico",max:4}:{k:"lienzo",h:50,items:[]},O.page),i=selBand?bandIndex(selBand)+1:cv.bands.length;
 cv.bands.splice(i,0,b);selBand=b.id;sel=null;commit();redraw();
 var z=sec.querySelector('[data-band="'+b.id+'"].cv-zone,[data-band="'+b.id+'"].band-sec');if(z&&z.scrollIntoView)z.scrollIntoView({block:"center",behavior:"smooth"});
}
/* bandas sueltas: la sección, el índice o la tapa se mueven y estiran como una nota suelta y siguen actualizándose.
   Posición y ancho en unidades del ancho de la página (100 = todo); en el celular vuelven a la columna. */
function bandEl(id){return sec.querySelector('.band-sec[data-band="'+id+'"],.nat-wrap[data-band="'+id+'"]')}
function toggleFree(id){
 var b=bandById(id),el=bandEl(id);if(!b||!el||b.k==="lienzo")return;
 if(b.free)delete b.free;else{var u=sec.getBoundingClientRect(),r=el.getBoundingClientRect(),k=u.width/100;b.free={x:round((r.left-u.left)/k,2),y:round((r.top-u.top)/k,2),w:round(clamp(r.width/k,12,100),2)};delete b.under}
 selBand=id;sel=null;selEl=null;commit();redraw();renderBar();
}
/* soltar todas a la vez: cada una queda donde está, así nada salta */
function freeAll(){
 var u=sec.getBoundingClientRect(),k=u.width/100,pos=[];
 cv.bands.forEach(function(b){var el=b.k!=="lienzo"&&!b.free&&bandEl(b.id);if(!el||!el.offsetHeight)return;var r=el.getBoundingClientRect();pos.push([b,{x:round((r.left-u.left)/k,2),y:round((r.top-u.top)/k,2),w:round(clamp(r.width/k,12,100),2)}])});
 pos.forEach(function(p){p[0].free=p[1];delete p[0].under});
 if(pos.length){commit();redraw();renderBar()}
}
function placeFree(b){
 [].forEach.call(sec.querySelectorAll('.free[data-band="'+b.id+'"]'),function(e){e.style.setProperty("--fx",b.free.x);e.style.setProperty("--fy",b.free.y);e.style.setProperty("--fw",b.free.w)});
}
function startFree(e,tg){
 var st=tg.closest(".bnd-strip.free"),el=st||tg.closest(".band-sec.free,.nat-wrap.free");if(!el)return false;
 if(tg.closest("button:not(.bs-n),input,select,textarea,label,[contenteditable],.ci,[data-h]"))return false;
 var b=bandById(el.dataset.band);if(!b||!b.free)return false;
 endRich();
 e.preventDefault();sel=null;selEl=null;selNote=null;selBand=b.id;markBand();markEl();markNote();syncFrame();renderBar();
 drag={free:true,band:b.id,mode:tg.closest(".bs-w")?"width":"move",sx:e.clientX,sy:e.clientY+scrollY,u:sec.getBoundingClientRect().width/100,o:{x:b.free.x,y:b.free.y,w:b.free.w},moved:false,pid:e.pointerId};
 try{sec.setPointerCapture(e.pointerId)}catch(x){}
 return true;
}
function moveFree(b,x,y,w){b.free.x=round(clamp(x,-20,100),2);b.free.y=round(clamp(y,-5,4000),2);b.free.w=round(clamp(w,12,100),2);placeFree(b)}
/* soltar una nota de su sección: queda como sticker en el mismo lugar de la página */
function dropNote(){
 if(!selNote)return;var sb=bandById(selNote.band),a=sec.querySelector('.band-sec[data-band="'+selNote.band+'"] a[href="#nota-'+selNote.id+'"]');
 if(!sb||sb.k!=="sec"||!a)return;
 var bx=boxOf("stk");if(!bx){redraw();bx=boxOf("stk")}if(!bx)return;
 var L=bx.getBoundingClientRect(),r=a.getBoundingClientRect(),u=L.width/100;
 var ids=secIds(sb.id).filter(function(x){return x!==selNote.id});
 if(sb.e!=="texto"){sb.modo="manual";sb.ids=ids}
 var it=O.item({id:uid(),k:"nota",nid:selNote.id,m:"arriba",x:round((r.left-L.left)/u,2),y:round(Math.max(0,(r.top-L.top)/u),2),w:round(Math.max(10,r.width/u),2),h:round(Math.max(8,r.height/u),2),r:0,o:1});
 stkBand().items.push(it);selNote=null;
 O.fillSec(sb,null,true);redraw();settle([it.id]);commit();select(it.id);
}
function dupBand(){
 var b=curBand();if(!b||b.k==="nat")return;
 var c=JSON.parse(JSON.stringify(b));c.id=uid();(c.items||[]).forEach(function(i){i.id=uid()});
 var n=O.band(c,O.page);cv.bands.splice(bandIndex(b.id)+1,0,n);selBand=n.id;sel=null;commit();redraw();
}
function clearPage(){
 if(!window.confirm("¿Vaciar la página? Se quitan todas las bandas. Las partes propias de la página quedan en la biblioteca (+ Agregar) para volver a ponerlas cuando quieras. Podés deshacerlo."))return;
 var rm=cv.rm||[];cv.bands.forEach(function(b){if(b.k==="nat"&&rm.indexOf(b.n)<0)rm.push(b.n)});cv.rm=rm;cv.bands=[];
 selBand=null;sel=null;selEl=null;addOpen=true;commit();redraw();renderBar();
}
/* biblioteca: las bandas propias que se quitaron se pueden volver a poner, donde se quiera */
function restoreBand(k){
 var b=O.band({k:"nat",n:k},O.page);if(!b)return;b.items=[];
 var i=selBand&&bandById(selBand)?bandIndex(selBand)+1:cv.bands.length;cv.bands.splice(i,0,b);
 cv.rm=(cv.rm||[]).filter(function(x){return x!==k});selBand=b.id;sel=null;selEl=null;commit();redraw();O.applyNat(b);renderBar();
 var w=wrapOf(b);if(w&&w.scrollIntoView)w.scrollIntoView({block:"center",behavior:"smooth"});
}
function delBand(){
 var b=curBand();
 if(b&&b.k==="nat"){
  if(!window.confirm("¿Quitar «"+O.natLabel(b.n)+"» de la página?"+(b.items&&b.items.length?" Se pierden también sus "+b.items.length+" elementos.":"")+" Queda en la biblioteca (+ Agregar) para volver a ponerla cuando quieras."))return;
  cv.bands.splice(bandIndex(b.id),1);cv.rm=cv.rm||[];if(cv.rm.indexOf(b.n)<0)cv.rm.push(b.n);
  selBand=null;sel=null;selEl=null;addOpen=true;commit();redraw();renderBar();return;
 }
 if(!b)return;
 if(b.k==="lienzo"&&b.items.length&&!window.confirm("¿Borrar esta banda y sus "+b.items.length+" elementos?"))return;
 cv.bands.splice(bandIndex(b.id),1);selBand=null;sel=null;commit();redraw();
}
function toggleHide(){var b=curBand();if(!b||b.k==="lienzo")return;b.hide=!b.hide;commit();redraw()}
function setBand(p,v){
 var b=curBand();if(!b)return;
 if(p==="air"||p==="ln"){if(v)b[p]=v;else delete b[p];redraw();return}
 if(p==="tono"||p==="vj"||p==="fg"){if(v)b[p]=v;else delete b[p];redraw();return}
 if(p==="cc"){if(b.k==="sec"){b.cc=v;O.fillSec(b,null,true)}else if(b.n==="indice"){b.o.cc=v;O.applyIndex(b.o)}return}
 if(b.k==="sec")return;
 if(b.k==="nat"){if(p==="full"){b.full=!!v;var w=sec.querySelector('.nat-wrap[data-band="'+b.id+'"]');if(w)w.classList.toggle("nat-full",!!v)}return}
 if(p==="h")b.h=clamp(+v,5,600);else if(p==="full")b.full=!!v;else if(p==="bg"){b.bg=v;redraw();return}
 var z=sec.querySelector('.cv-zone[data-band="'+b.id+'"]');
 if(z){if(p==="bg")z.style.background=v?"var(--"+v+")":"";if(p==="full")z.classList.toggle("full",!!v);var bx=$(".cv",z);if(bx)bx.style.setProperty("--H",O.height(b,25))}
}

/* ---------- altas, copias y borrado de elementos ---------- */
/* banda que contiene el punto (o la más cercana); con columnas hay que mirar también el costado */
function bandUnder(y,x){
 var best=null,d=1e9;
 bandEls().forEach(function(e){if(!e.dataset.band)return;var r=e.getBoundingClientRect(),dy=Math.max(0,r.top-y,y-r.bottom),dx=x==null?0:Math.max(0,r.left-x,x-r.right),k=dx+dy;if(k<d){d=k;best=e.dataset.band}});
 return best?bandById(best):null;
}
function targetBand(){
 var f=sel&&find(sel);if(f&&f.b.k!=="stk")return f.b;
 var b=curBand()||bandUnder(innerHeight*.4);
 if(b){if(!b.items)b.items=[];return b}
 var n=O.band({k:"lienzo",h:60,items:[]},O.page);cv.bands.push(n);redraw();return n;
}
var VNAMES={lista:"Índice",tarjetas:"Notas",kpi:"",barras:"Notas por línea",columnas:"Notas por línea",torta:"Notas por línea",dona:"Notas por línea",linea:"Notas por mes",tabla:"Notas por autoría"};
function add(kind,v){
 var b=targetBand();
 if(/^(nota|lista|datos|seg)$/.test(kind)&&b.k!=="lienzo"){var at=bandIndex(b.id)+1,nx=cv.bands[at];if(nx&&nx.k==="lienzo")b=nx;else{b=O.band({k:"lienzo",h:40,items:[]},O.page);cv.bands.splice(at,0,b)}sel=null;multi=[]}
 var bx=boxOf(b.id);if(!bx){redraw();bx=boxOf(b.id)}selBand=b.id;
 var vy=0;if(bx){var r=bx.getBoundingClientRect();vy=clamp((Math.max(0,70-r.top))/unit0(bx),0,9999)}
 var d={id:uid(),k:kind,x:8,y:round(vy+3+(b.items.length%6)*4),r:0,o:1};
 if(kind==="nota"){var n=O.notes[0];d.w=46;d.h=42;d.nid=n?n.id:"";d.m="arriba";d.x=27}
 else if(kind==="img"){d.w=50;d.h=34;d.url="";d.fit="cover";d.x=25}
 else if(kind==="txt"){d.w=70;d.h=14;d.tx="Escribí acá";d.fs=6;d.fw="400";d.ff="display";d.al="left";d.x=15}
 else if(kind==="lista"){d.w=70;d.h=38;d.t="Para leer";d.ids=O.notes.slice(0,4).map(function(n){return n.id});d.bg="papel2";d.x=15}
 else if(kind==="datos"){
  d.v=v;d.t=VNAMES[v]||"";d.rf=["num","linea","sello","autor","min"];d.max=0;d.por=v==="linea"?"mes":(v==="tabla"?"autor":"linea");d.m="notas";d.top=6;d.bg="papel2";
  if(v==="lista"){d.w=64;d.h=52;d.x=18}else if(v==="tarjetas"){d.w=90;d.h=56;d.x=5;d.rf=["imagen","linea","autor","min"]}else if(v==="kpi"){d.w=26;d.h=22;d.x=37;d.fs=2.6}else{d.w=52;d.h=34;d.x=24}
 }
 else if(kind==="seg"){d.w=90;d.h=14;d.x=5;d.por="linea";d.t="";d.bg="papel2"}
 else if(kind==="deco"){d.w=26;d.h=26;d.nm="arcos-marca";d.x=37}
 else{d.k="forma";d.w=44;d.h=22;d.bg="salvia";d.sh="rect";d.x=28}
 var it=O.item(d);b.items.push(it);
 redraw();setAnchor(it.id);commit();select(it.id);
 var el=itemEl(it.id);if(el&&el.scrollIntoView&&!inView(el))el.scrollIntoView({block:"center",behavior:"smooth"});
}
/* ---------- piezas sujetas a su banda ----------
   Cada elemento vive dentro de una banda (la acompaña al subirla o bajarla). En las bandas que no son un lienzo, la altura
   se guarda además como proporción del alto de la banda (yr), para que siga en su lugar si la banda cambia de tamaño. */
function overlay(b){return b&&(b.k==="sec"||b.k==="nat")}
function setAnchor(id){
 var f=find(id);if(!f)return;var bx=boxOf(f.b.id);
 if(!overlay(f.b)||!bx){delete f.it.yr;return}
 var r=bx.getBoundingClientRect();if(!r.height)return;
 f.it.yr=round(clamp((f.it.y+f.it.h/2)*(r.width/100)/r.height,-3,4),4);
}
function syncY(){
 cv.bands.forEach(function(b){
  if(!overlay(b)||!b.items)return;var bx=boxOf(b.id);if(!bx)return;var r=bx.getBoundingClientRect();if(!r.height||!r.width)return;
  b.items.forEach(function(it){if(it.yr==null)return;it.y=round(it.yr*r.height/(r.width/100)-it.h/2,2);var el=itemEl(it.id);if(el)el.style.setProperty("--y",it.y)});
 });
}
/* si el elemento quedó sobre otra banda, pasa a ser de ella, en el mismo lugar y del mismo tamaño */
function reanchor(ids){
 var moved=false;
 ids.forEach(function(id){
  var f=find(id),el=itemEl(id);if(!f||!el)return;
  var er=el.getBoundingClientRect(),cx=er.left+er.width/2,cy=er.top+er.height/2,from=boxOf(f.b.id);if(!from)return;
  var nb=bandUnder(cy,cx);if(!nb||nb===f.b||nb.id===f.b.id)return;
  var to=boxOf(nb.id);if(!to)return;
  var u1=unit0(from),R=to.getBoundingClientRect(),u2=R.width/100,w=f.it.w*u1,h=f.it.h*u1,it=f.it,k=u1/u2;
  f.b.items.splice(f.b.items.indexOf(it),1);
  it.x=round(clamp((cx-w/2-R.left)/u2,-60,160),2);it.y=round(clamp((cy-h/2-R.top)/u2,-5,4000),2);it.w=round(clamp(w/u2,2,200),2);it.h=round(clamp(h/u2,.3,400),2);it.fs=round(clamp(it.fs*k,1.5,16),2);delete it.yr;
  nb.items=nb.items||[];nb.items.push(it);moved=true;
 });
 return moved;
}
function settle(ids){var m=reanchor(ids);if(m){selBand=sel&&find(sel)?find(sel).b.id:selBand;if(selBand==="stk")selBand=null;var keep=multi.slice();redraw();multi=keep}ids.forEach(setAnchor);markSel();syncFrame()}
function unit0(bx){return bx.getBoundingClientRect().width/100}
function inView(el){var r=el.getBoundingClientRect();return r.top>60&&r.bottom<innerHeight-170}
function dup(){
 var ids=selIds(),made=[];if(!ids.length)return;
 ids.forEach(function(id){var f=find(id);if(!f)return;var c=JSON.parse(JSON.stringify(f.it));c.id=uid();c.x=round(f.it.x+3);c.y=round(f.it.y+3);delete c.yr;var n=O.item(c);f.b.items.push(n);made.push(n.id)});
 redraw();made.forEach(setAnchor);commit();sel=made[0];multi=made.slice(1);markSel();syncFrame();renderBar();
}
function del(){
 var ids=selIds();if(!ids.length)return;
 ids.forEach(function(id){var f=find(id);if(!f)return;f.b.items.splice(f.b.items.indexOf(f.it),1);var el=itemEl(id);if(el)el.remove()});
 sel=null;multi=[];commit();syncFrame();
}
/* el portapapeles queda en el navegador: sirve para pegar en otra página */
function clipGet(){if(clipb)return clipb;try{return JSON.parse(localStorage.getItem("jr-clip")||"null")}catch(e){return null}}
function copy(){
 var ids=selIds(),b=curBand();
 if(ids.length)clipb={items:ids.map(function(id){return find(id).it})};else if(b)clipb={band:b};else return;
 clipb=JSON.parse(JSON.stringify(clipb));try{localStorage.setItem("jr-clip",JSON.stringify(clipb))}catch(e){}
 O.toast(clipb.band?"Banda copiada.":(ids.length>1?ids.length+" elementos copiados.":"Elemento copiado."));renderBar();
}
function paste(){
 var c=clipGet();if(!c)return;c=JSON.parse(JSON.stringify(c));
 if(c.band){
  var src=c.band;src.id=uid();(src.items||[]).forEach(function(i){i.id=uid()});
  if(src.k==="nat"&&(O.natKeys.indexOf(src.n)<0||cv.bands.some(function(x){return x.k==="nat"&&x.n===src.n}))){O.toast("Esa parte propia solo puede estar una vez por página.");return}
  var items=src.items||[];delete src.items;var n=O.band(src,O.page);if(!n){O.toast("Esa banda no se puede pegar en esta página.");return}
  n.items=items.map(O.item).filter(Boolean);
  delete n.ov;cv.bands.splice(selBand&&bandIndex(selBand)>=0?bandIndex(selBand)+1:cv.bands.length,0,n);selBand=n.id;sel=null;multi=[];commit();redraw();if(n.k==="nat")O.applyNat(n);renderBar();
  return;
 }
 var b=targetBand(),made=[];
 (c.items||[]).forEach(function(i){i.id=uid();i.x+=3;i.y+=3;delete i.yr;var it=O.item(i);if(it){b.items.push(it);made.push(it.id)}});
 if(!made.length)return;
 selBand=b.id;redraw();made.forEach(setAnchor);commit();sel=made[0];multi=made.slice(1);markSel();syncFrame();renderBar();
}
function align(how){
 var els=selIds().map(function(id){return {id:id,el:itemEl(id)}}).filter(function(x){return x.el});if(els.length<2)return;
 var rs=els.map(function(x){return x.el.getBoundingClientRect()});
 var L=Math.min.apply(null,rs.map(function(r){return r.left})),R=Math.max.apply(null,rs.map(function(r){return r.right})),T=Math.min.apply(null,rs.map(function(r){return r.top})),B=Math.max.apply(null,rs.map(function(r){return r.bottom}));
 els.forEach(function(x,i){
  var r=rs[i],f=find(x.id),u=unit0(boxOf(f.b.id)),dx=0,dy=0;
  if(how==="al")dx=L-r.left;else if(how==="ac")dx=(L+R)/2-(r.left+r.right)/2;else if(how==="ar")dx=R-r.right;
  else if(how==="at")dy=T-r.top;else if(how==="am")dy=(T+B)/2-(r.top+r.bottom)/2;else dy=B-r.bottom;
  f.it.x=round(f.it.x+dx/u,2);f.it.y=round(f.it.y+dy/u,2);refresh(f.it);setAnchor(x.id);
 });
 commit();markSel();syncFrame();
}
function order(dir){
 var f=sel&&find(sel);if(!f)return;var a=f.b.items,i=a.indexOf(f.it),j=dir==="front"?a.length-1:(dir==="back"?0:clamp(i+(dir==="up"?1:-1),0,a.length-1));
 if(i===j)return;a.splice(i,1);a.splice(j,0,f.it);commit();var s=sel;redraw();sel=s;syncFrame()
}

/* ---------- puntero: mover, estirar, girar ---------- */
function onDown(e){
 if(preview)return;
 if(e.pointerType==="mouse"&&e.button!==0)return;
 var tg=e.target;
 if(rich&&rich.el.contains(tg))return;
 if(tg.closest&&startTitle(e,tg))return;
 if(tg.closest&&startFree(e,tg))return;
 if(tg.closest&&tg.closest(".bnd-strip"))return;
 var h=tg.closest&&tg.closest("[data-h]");
 if(h&&cur()){box=frame.parentNode;startDrag(e,h.dataset.h);return}
 var bx=tg.closest&&tg.closest(".cv");
 if(!bx){startPart(e);return}
 box=bx;
 var el=tg.closest(".ci"),add_=e.shiftKey||e.ctrlKey||e.metaKey;
 if(!el){
  if(!add_)select(null,bx.dataset.band);
  if(e.pointerType==="mouse"){e.preventDefault();drag={marq:true,band:bx.dataset.band,sx:e.clientX,sy:e.clientY+scrollY,keep:add_?selIds():[],moved:false,pid:e.pointerId};try{sec.setPointerCapture(e.pointerId)}catch(x){}}
  return;
 }
 var id=el.dataset.id,f=find(id);if(!f)return;
 if(add_){e.preventDefault();toggleMulti(id);return}
 var now=Date.now(),dbl=lastTap.id===id&&now-lastTap.t<380;lastTap={id:id,t:now};
 if(multi.length&&selIds().indexOf(id)>=0){var rest=selIds().filter(function(x){return x!==id});sel=id;multi=rest;box=boxOf(f.b.id);markSel();syncFrame();renderBar()}else select(id);
 var rt=tg.closest("[data-rt]");
 if(dbl&&(rt||f.it.k==="txt")){e.preventDefault();startText(id,rt?rt.dataset.rt:"tx");return}
 box=boxOf(f.b.id);startDrag(e,"move");
}
/* partes de una banda propia (título, texto, formulario…): se eligen y se arrastran en su lugar */
function startPart(e){
 var tg=e.target,pw=tg.closest&&tg.closest(".nat-wrap");if(!pw)return;
 var pb=bandById(pw.dataset.band);if(!pb||pb.k!=="nat")return;
 var idx=-1,cs=O.cands(pw,pb);cs.forEach(function(c,i){if(c===tg||c.contains(tg))idx=i});
 if(idx<0)return;
 endRich();
 sel=null;multi=[];selBand=pb.id;selEl=idx;markBand();syncFrame();markEl();renderBar();
 var m=(pb.mv&&pb.mv[String(idx)])||{x:0,y:0};
 e.preventDefault();
 drag={part:true,band:pb.id,idx:idx,el:cs[idx],sx:e.clientX,sy:e.clientY+scrollY,u:pw.getBoundingClientRect().width/100,o:{x:m.x,y:m.y},moved:false,pid:e.pointerId};
}
function setMove(b,idx,x,y){
 b.mv=b.mv||{};
 if(x||y)b.mv[String(idx)]={x:round(x,2),y:round(y,2)};else delete b.mv[String(idx)];
 O.applyMove(b,wrapOf(b));markEl();
}
function startDrag(e,mode){
 var it=cur();if(!it)return;
 e.preventDefault();
 var r=box.getBoundingClientRect(),u=r.width/100;
 var others=mode==="move"?multi.map(function(id){var f=find(id),bx=f&&boxOf(f.b.id);return bx?{id:id,u:unit0(bx),x:f.it.x,y:f.it.y}:null}).filter(Boolean):[];
 drag={others:others,mode:mode,id:it.id,sx:e.clientX,sy:e.clientY+scrollY,u:u,o:JSON.parse(JSON.stringify(it)),moved:false,pid:e.pointerId,cx:r.left+(it.x+it.w/2)*u,cy:r.top+(it.y+it.h/2)*u,sec:true};
 try{sec.setPointerCapture(e.pointerId)}catch(x){}
}
function guideLines(it,nx,ny,w,h,noSnap){
 var xs=[0,50,100],ys=[0],gx=null,gy=null;
 var f=find(it.id);
 f.b.items.forEach(function(o){if(o===it)return;xs.push(o.x,o.x+o.w/2,o.x+o.w);ys.push(o.y,o.y+o.h/2,o.y+o.h)});
 var thr=6/unit(),best=thr,dx=0,dy=0;
 [nx,nx+w/2,nx+w].forEach(function(c){xs.forEach(function(t){var d=t-c;if(Math.abs(d)<best){best=Math.abs(d);dx=d;gx=t}})});
 best=thr;
 [ny,ny+h/2,ny+h].forEach(function(c){ys.forEach(function(t){var d=t-c;if(Math.abs(d)<best){best=Math.abs(d);dy=d;gy=t}})});
 return noSnap?{dx:0,dy:0}:{dx:dx,dy:dy,gx:gx,gy:gy};
}
function showGuides(g){if(guides)guides.innerHTML=(g&&g.gx!=null?'<i class="gv" style="left:'+g.gx+'%"></i>':'')+(g&&g.gy!=null?'<i class="gh" style="top:calc('+g.gy+'*1cqw)"></i>':'')}
/* título de una sección con «altura libre»: se arrastra donde se quiera */
function startTitle(e,tg){
 var h=tg.closest(".band-sec .sec.va-free>.sec-h");if(!h)return false;
 var z=h.closest(".band-sec"),b=bandById(z.dataset.band);if(!b)return false;
 endRich();e.preventDefault();sel=null;multi=[];selEl=null;selBand=b.id;markSel();markBand();syncFrame();renderBar();
 var now=Date.now(),dbl=lastTap.id===b.id&&now-lastTap.t<380;lastTap={id:b.id,t:now};
 if(dbl){editSec(b,$("[data-rt]",h));return true}
 b.th=b.th||{x:0,y:0};
 drag={title:true,band:b.id,el:h,sx:e.clientX,sy:e.clientY+scrollY,u:z.getBoundingClientRect().width/100,o:{x:b.th.x,y:b.th.y},moved:false,pid:e.pointerId};
 try{sec.setPointerCapture(e.pointerId)}catch(x){}
 return true;
}
/* ---------- arrastrar contra el borde de arriba o de abajo desplaza la página ---------- */
function autoScroll(){
 if(raf)return;
 (function tick(){
  if(!O||dragY==null||!(drag&&drag.moved&&drag.mode!=="rot"||dragN||dragB)){raf=0;return}
  var mast=document.querySelector(".mast"),bar=document.getElementById("adminbar");
  var top=(mast?mast.getBoundingClientRect().bottom:0)+40,bot=Math.min(innerHeight,bar&&!bar.hidden?bar.getBoundingClientRect().top:innerHeight)-40,v=0;
  if(dragY<top)v=-Math.min(28,Math.ceil((top-dragY)/3));else if(dragY>bot)v=Math.min(28,Math.ceil((dragY-bot)/3));
  if(v){scrollBy({top:v,behavior:"instant"});if(drag&&lastEv)onMove(lastEv)}
  raf=requestAnimationFrame(tick);
 })();
}
function onMove(e){
 if(!drag||e.pointerId!==drag.pid)return;
 lastEv={pointerId:e.pointerId,clientX:e.clientX,clientY:e.clientY,altKey:e.altKey,shiftKey:e.shiftKey};dragY=e.clientY;
 var PY=e.clientY+scrollY;
 if(drag.marq){
  var mx=e.clientX-drag.sx,my=PY-drag.sy;
  if(!drag.moved&&Math.abs(mx)+Math.abs(my)<5)return;drag.moved=true;autoScroll();
  if(!drag.box_){drag.box_=document.createElement("div");drag.box_.className="cv-marq";document.body.appendChild(drag.box_)}
  var st_=drag.box_.style;st_.left=Math.min(drag.sx,e.clientX)+"px";st_.top=Math.min(drag.sy,PY)+"px";st_.width=Math.abs(mx)+"px";st_.height=Math.abs(my)+"px";
  return;
 }
 if(drag.title){
  var tb_=bandById(drag.band),tx_=e.clientX-drag.sx,ty_=PY-drag.sy;
  if(!tb_||!drag.moved&&Math.abs(tx_)+Math.abs(ty_)<4)return;drag.moved=true;autoScroll();
  tb_.th={x:round(clamp(drag.o.x+tx_/drag.u,-100,100),2),y:round(clamp(drag.o.y+ty_/drag.u,-60,200),2)};
  drag.el.style.setProperty("--thx",tb_.th.x);drag.el.style.setProperty("--thy",tb_.th.y);return;
 }
 if(drag.free){
  var fb=bandById(drag.band);if(!fb||!fb.free)return;
  var fx=e.clientX-drag.sx,fy=PY-drag.sy;
  if(!drag.moved&&Math.abs(fx)+Math.abs(fy)<4)return;
  drag.moved=true;autoScroll();
  var wm=drag.mode==="width",nx=drag.o.x+(wm?0:fx/drag.u),ny=drag.o.y+(wm?0:fy/drag.u),nw=drag.o.w+(wm?fx/drag.u:0),fel=bandEl(fb.id),g=e.altKey?null:freeSnap(fel,nx,ny,nw,drag.u,wm);
  if(g){if(wm)nw+=g.dx;else{nx+=g.dx;ny+=g.dy}}
  moveFree(fb,nx,ny,nw);freeGuides(g);markOverlap();
  return;
 }
 if(drag.part){
  var pb=bandById(drag.band);if(!pb)return;
  var px=e.clientX-drag.sx,py=PY-drag.sy;
  if(!drag.moved&&Math.abs(px)+Math.abs(py)<4)return;
  if(!drag.moved){drag.moved=true;sec.classList.add("part-dragging")}autoScroll();
  setMove(pb,drag.idx,drag.o.x+px/drag.u,drag.o.y+py/drag.u);return;
 }
 var f=find(drag.id);if(!f)return;var it=f.it;
 var o=drag.o,dxp=e.clientX-drag.sx,dyp=PY-drag.sy;
 if(!drag.moved&&Math.abs(dxp)+Math.abs(dyp)<3)return;
 drag.moved=true;autoScroll();
 var u=drag.u,dx=dxp/u,dy=dyp/u,mode=drag.mode;
 if(mode==="move"){
  var low=overlay(f.b)||f.b.k==="stk"?-5000:0,nx=o.x+dx,ny=Math.max(low,o.y+dy),g=guideLines(it,nx,ny,o.w,o.h,e.altKey);
  it.x=round(nx+g.dx,2);it.y=round(Math.max(low,ny+g.dy),2);showGuides(e.altKey?null:g);
  (drag.others||[]).forEach(function(q){var f2=find(q.id),el2=itemEl(q.id);if(!f2||!el2)return;f2.it.x=round(q.x+(dxp+g.dx*u)/q.u,2);f2.it.y=round(q.y+(dyp+g.dy*u)/q.u,2);el2.style.setProperty("--x",f2.it.x);el2.style.setProperty("--y",f2.it.y)});
 }else if(mode==="rot"){
  var a=Math.atan2(e.clientY-drag.cy,e.clientX-drag.cx)*180/Math.PI+90;a=((a+540)%360)-180;
  var st=Math.round(a/15)*15;if(e.shiftKey||Math.abs(a-st)<4)a=st;
  it.r=Math.round(a);
  var b=$(".cv-deg",frame);b.hidden=false;b.textContent=it.r+"°";
 }else{
  var rad=o.r*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
  var lx=dx*c+dy*s,ly=-dx*s+dy*c;
  var sx=/e/.test(mode)?1:(/w/.test(mode)?-1:0),sy=/s/.test(mode)?1:(/n/.test(mode)?-1:0);
  var corner=sx&&sy,keep=corner&&(o.k==="img"||o.k==="deco"||o.k==="nota"||o.k==="txt"||e.shiftKey);
  var nw=o.w+sx*lx,nh=o.h+sy*ly;
  if(keep){var k=Math.max(nw/o.w,nh/o.h);nw=o.w*k;nh=o.h*k}
  nw=Math.max(2,nw);nh=Math.max(.3,nh);
  var ddw=nw-o.w,ddh=nh-o.h,ox=sx*ddw/2,oy=sy*ddh/2;
  var ocx=o.x+o.w/2,ocy=o.y+o.h/2,ncx=ocx+ox*c-oy*s,ncy=ocy+ox*s+oy*c;
  it.w=round(nw,2);it.h=round(nh,2);it.x=round(ncx-nw/2,2);it.y=round(ncy-nh/2,2);
  if(o.k==="txt"&&corner)it.fs=round(clamp(o.fs*nw/o.w,1.5,16),2);
 }
 var el=itemEl(it.id);
 if(el){el.style.setProperty("--x",it.x);el.style.setProperty("--y",it.y);el.style.setProperty("--w",it.w);el.style.setProperty("--h",it.h);el.style.setProperty("--r",it.r+"deg");el.style.setProperty("--fs",it.fs)}
 var bx=boxOf(f.b.id);if(bx)bx.style.setProperty("--H",O.height(f.b,25));
 syncFrame();
}
function onUp(e){
 if(!drag||e.pointerId!==drag.pid)return;
 if(sec)sec.classList.remove("part-dragging");
 var d0=drag,moved=drag.moved,wasFree=drag.free;drag=null;dragY=null;lastEv=null;showGuides(null);if(wasFree){freeGuides(null);markOverlap()}var b=frame&&$(".cv-deg",frame);if(b)b.hidden=true;
 try{sec.releasePointerCapture(e.pointerId)}catch(x){}
 if(d0.marq){
  if(!d0.box_)return;var m=d0.box_.getBoundingClientRect();d0.box_.remove();var bx=boxOf(d0.band);if(!bx)return;
  var hit=[].filter.call(bx.querySelectorAll(".ci"),function(c){var r=c.getBoundingClientRect();return r.left<m.right&&r.right>m.left&&r.top<m.bottom&&r.bottom>m.top}).map(function(c){return c.dataset.id});
  var all=d0.keep.concat(hit.filter(function(x){return d0.keep.indexOf(x)<0}));
  sel=all[0]||null;multi=all.slice(1);if(sel)selBand=d0.band;markSel();syncFrame();renderBar();return;
 }
 if(!moved)return;
 if(d0.id){settle([d0.id].concat((d0.others||[]).map(function(q){return q.id})))}
 commit();if(wasFree||d0.id)renderBar();
}
/* tocar una banda propia de la página (tapa, índice…) la elige; los enlaces no navegan mientras se edita */
function onClick(e){
 var t=e.target;
 var bs=t.closest&&t.closest("[data-bs]");
 if(bs){
  var strip=bs.closest(".bnd-strip"),id=strip.dataset.band,a=bs.dataset.bs;
  if(a==="free"){toggleFree(id)}else if(a==="up")moveBand(id,-1);else if(a==="down")moveBand(id,1);
  else{selBand=id;sel=null;idxOpen=false;selEl=null;markBand();syncFrame();renderBar()}
  e.preventDefault();return;
 }
 var na=t.closest&&t.closest('.band-sec a[href^="#nota-"]');
 if(na&&!(t.closest&&t.closest(".cv"))){
  var nb=na.closest(".band-sec").dataset.band;selNote={id:na.getAttribute("href").slice(6),band:nb};selBand=nb;sel=null;selEl=null;idxOpen=false;
  markBand();markNote();syncFrame();renderBar();e.preventDefault();return;
 }
 if(t.closest&&t.closest(".cv")){if(t.closest("a"))e.preventDefault();return}
 var child=t;while(child&&child.parentNode!==sec)child=child.parentNode;
 if(!child||child.classList.contains("cv-zone")||child.classList.contains("bnd-strip"))return;
 var ord=parseInt(child.style.order,10);
 if(ord%3===2){
  var b=cv.bands[(ord-2)/3];
  if(b&&b.id!==selBand){selBand=b.id;sel=null;idxOpen=false;selEl=null;markBand();syncFrame();renderBar()}
  if(b&&b.k==="nat"&&child.classList.contains("nat-wrap")){
   var idx=-1;O.cands(child,b).forEach(function(c,i){if(c===t||c.contains(t))idx=i});
   var prev=selEl;selEl=idx>=0?idx:null;markEl();if(prev!==selEl)renderBar();
  }
 }
 var a=t.closest&&t.closest("a");if(a)e.preventDefault();
}

function onDbl(e){
 if(preview||rich)return;var t=e.target,rt=t.closest("[data-rt]");
 var ci=t.closest(".ci");if(ci){if(rt){e.preventDefault();startText(ci.dataset.id,rt.dataset.rt)}return}
 var z=t.closest(".band-sec");
 if(z){var sb=bandById(z.dataset.band),chip=t.closest(".tagchip");if(!sb)return;
  if(chip){e.preventDefault();var i=[].indexOf.call(chip.parentNode.children,chip),shown=(sb.chips||[]).filter(function(c){return c.v})[i];if(shown)richEdit(chip,shown.l||shown.v,function(v){shown.l=v;O.fillSec(sb,null,true);syncY()});return}
  if(rt){e.preventDefault();editSec(sb,rt)}return}
 var w=t.closest(".nat-wrap");if(!w)return;var b=bandById(w.dataset.band);if(!b)return;
 var m=O.natText[b.n],hit=null,key="";if(m)for(var q in m){var x=t.closest(q);if(x&&w.contains(x)){hit=x;key=m[q];break}}
 if(hit){e.preventDefault();selBand=b.id;richEdit(hit,(b.o||{})[key],function(v){b.o=b.o||{};b.o[key]=v;if(b.n==="indice")O.applyIndex(b.o);else O.applyNat(b)});return}
 if(selEl!=null&&elText()&&elText().contains(t)){e.preventDefault();elEdit()}
}
function editSec(b,el){if(!el)return;var k=el.dataset.rt;richEdit(el,b[k],function(v){b[k]=v;O.fillSec(b,null,true);syncY();markBand();renderBar()})}
/* ---------- texto en el lugar, con negrita, bastardilla y color ---------- */
function colorName(css){
 if(!css)return "";var p=document.createElement("i");p.style.color=css;document.body.appendChild(p);var want=getComputedStyle(p).color,out="";
 COLS.some(function(c){p.style.color="var(--"+c+")";if(getComputedStyle(p).color===want){out=c;return true}return false});p.remove();return out;
}
/* lo que quedó escrito → [b]…[/b], [i]…[/i], [c=color]…[/c] */
function serialize(node){
 var out="";
 [].forEach.call(node.childNodes,function(n){
  if(n.nodeType===3){out+=n.nodeValue.replace(/\u00a0/g," ");return}
  if(n.nodeType!==1)return;
  if(n.tagName==="BR"){out+="\n";return}
  var inner=serialize(n),st=n.style;
  if(inner){
   var col=n.dataset.c||colorName(st.color||n.getAttribute("color"));
   if(col)inner="[c="+col+"]"+inner+"[/c]";
   if(/^(I|EM)$/.test(n.tagName)&&st.fontStyle!=="normal"||st.fontStyle==="italic")inner="[i]"+inner+"[/i]";
   if(/^(B|STRONG)$/.test(n.tagName)&&st.fontWeight!=="normal"||/^(bold|[6-9]00)$/.test(st.fontWeight))inner="[b]"+inner+"[/b]";
  }
  if(/^(DIV|P)$/.test(n.tagName)&&out&&!/\n$/.test(out))out+="\n";
  out+=inner;
 });
 return out;
}
function clean(v){return v.replace(/\n{3,}/g,"\n\n").trim()}
function richEdit(el,raw,save){
 endRich();
 if(raw)el.innerHTML=O.fmt(raw);
 var base=clean(serialize(el));
 el.setAttribute("contenteditable","true");el.classList.add("rt-on");
 el.focus();var r=document.createRange();r.selectNodeContents(el);var s=getSelection();s.removeAllRanges();s.addRange(r);
 var bar=document.createElement("div");bar.className="rt-bar";bar.setAttribute("role","toolbar");bar.setAttribute("aria-label","Formato del texto");
 var root=getComputedStyle(document.documentElement);
 bar.innerHTML='<button type="button" data-x="bold" aria-label="Negrita" title="Negrita (Ctrl+B)"><b>N</b></button><button type="button" data-x="italic" aria-label="Bastardilla" title="Bastardilla (Ctrl+I)"><i>B</i></button>'+
  COLS.map(function(c){return '<button type="button" class="sw" data-col="'+root.getPropertyValue("--"+c).trim()+'" style="background:var(--'+c+')" aria-label="'+CNAME[c]+'" title="'+CNAME[c]+'"></button>'}).join("")+
  '<button type="button" data-x="removeFormat">Sin formato</button><button type="button" data-x="done">Listo</button>';
 bar.addEventListener("mousedown",function(e){e.preventDefault()});
 bar.addEventListener("click",function(e){
  var t=e.target.closest("button");if(!t)return;
  if(t.dataset.x==="done"){endRich();return}
  document.execCommand("styleWithCSS",false,false);
  if(t.dataset.col)document.execCommand("foreColor",false,t.dataset.col);
  else{document.execCommand(t.dataset.x,false,null);if(t.dataset.x==="removeFormat")[].forEach.call(el.querySelectorAll("[data-c]"),function(x){if(getSelection().containsNode(x,true)){delete x.dataset.c;x.style.color=""}})}
 });
 document.body.appendChild(bar);
 var er=el.getBoundingClientRect();bar.style.left=Math.max(8,Math.min(er.left,innerWidth-bar.offsetWidth-8))+"px";bar.style.top=Math.max(8,er.top+scrollY-bar.offsetHeight-8)+"px";
 rich={el:el,bar:bar,base:base,save:save,key:function(e){if(e.key==="Escape"){e.preventDefault();e.stopPropagation();endRich()}},blur:function(){setTimeout(function(){if(rich&&rich.el===el&&document.activeElement!==el)endRich()},0)}};
 el.addEventListener("keydown",rich.key);el.addEventListener("blur",rich.blur);
}
function endRich(){
 if(!rich)return;var x=rich;rich=null;editId=null;
 var v=clean(serialize(x.el));
 x.el.removeEventListener("keydown",x.key);x.el.removeEventListener("blur",x.blur);x.el.removeAttribute("contenteditable");x.el.classList.remove("rt-on");x.bar.remove();
 if(v!==x.base&&O){x.save(v.slice(0,2000));commit()}
}
function startText(id,key){
 key=key||"tx";var el=itemEl(id),t=el&&$('[data-rt="'+key+'"]',el),f=find(id);if(!t||!f)return;
 editId=id;richEdit(t,f.it[key],function(v){f.it[key]=v;refresh(f.it)});
}
function endText(){endRich()}

/* ---------- barra de herramientas (fija abajo: no se pierde al desplazarse) ---------- */
var PERIODS=[["0","En cualquier fecha"],["7","Última semana"],["30","Último mes"],["90","Últimos 3 meses"],["365","Último año"]];
var NUM={pd:1,fs:1,r:1,o:1,zm:1,fx:1,fy:1,niv:1,dur:1,skip:1,max:1,top:1};
function rng(l,p,min,max,step,val,u,band){return '<label class="cb"><span>'+l+'</span><input type="range" '+(band?'data-bp':'data-p')+'="'+p+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'"><output>'+Math.round(val)+(u||"")+'</output></label>'}
function sw(l,p,val,none,band){var at=band?'data-bp':'data-p';return '<span class="cb"><span>'+l+'</span><span class="sws" role="group" aria-label="'+l+'">'+(none?'<button type="button" class="sw none" '+at+'="'+p+'" data-v="" aria-pressed="'+(!val)+'" title="Sin color">–</button>':'')+COLS.map(function(c){return '<button type="button" class="sw" style="background:var(--'+c+')" '+at+'="'+p+'" data-v="'+c+'" aria-pressed="'+(val===c)+'" aria-label="'+CNAME[c]+'" title="'+CNAME[c]+'"></button>'}).join("")+'</span></span>'}
function seg(l,p,opts,val){return '<span class="cb"><span>'+l+'</span><span class="seg" role="group" aria-label="'+l+'">'+opts.map(function(o){return '<button type="button" data-p="'+p+'" data-v="'+o[0]+'" aria-pressed="'+(val===o[0])+'">'+o[1]+'</button>'}).join("")+'</span></span>'}
function selectH(l,p,opts,val,at){return '<label class="cb"><span>'+l+'</span><select '+(at||'data-p')+'="'+p+'">'+opts.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(o[0])===String(val)?' selected':'')+'>'+esc(o[1])+'</option>'}).join("")+'</select></label>'}
function chk(l,p,val){return '<label class="cb ck"><input type="checkbox" data-p="'+p+'"'+(val?' checked':'')+'> '+l+'</label>'}
function ctxHTML(it){
 var h='<button type="button" class="b" data-a="copy">Copiar</button><button type="button" class="b" data-a="dup">Duplicar</button><button type="button" class="b" data-a="del">Borrar</button>';
 if(it.k==="nota"){
  h+=selectH("Nota","nid",O.notes.map(function(n){return [n.id,n.titulo.slice(0,60)]}),it.nid)+seg("Estilo","m",[["arriba","Imagen arriba"],["fondo","Imagen de fondo"],["texto","Solo texto"]],it.m)+
   seg("Forma de la imagen","fm",[["rect","Recta"],["circ","Círculo"],["arco","Arco"]],it.fm)+chk("Borde","bd",it.bd)+
   chk("Línea","sk",it.sk)+chk("Sello","ss",it.ss)+chk("Autoría","sa",it.sa)+chk("Minutos","sm",it.sm)+chk("Resumen","dek",it.dek)+
   '<label class="cb"><span>Etiqueta propia (reemplaza la línea)</span><input type="text" data-p="etq" value="'+esc(it.etq)+'" maxlength="40" placeholder="Ej.: Destacada"></label>'+
   seg("Alinear","al",[["left","Izq."],["center","Centro"],["right","Der."]],it.al)+rng("Letra","fs",2,8,.1,it.fs)+sw("Fondo","bg",it.bg,true)+sw("Letra","fg",it.fg,true);
 }else if(it.k==="img"){
  h+='<label class="b file">Subir imagen<input type="file" accept="image/*" data-a="file" hidden></label>'+
   '<label class="cb"><span>Enlace de la imagen</span><input type="url" data-p="url" value="'+esc(it.url)+'" placeholder="https://…"></label>'+
   seg("Forma","fm",[["rect","Recta"],["circ","Círculo"],["arco","Arco"]],it.fm)+seg("Ajuste","fit",[["cover","Rellenar"],["contain","Entera"]],it.fit)+rng("Zoom","zm",1,3,.05,it.zm,"×")+rng("Encuadre ↔","fx",0,100,1,it.fx,"%")+rng("Encuadre ↕","fy",0,100,1,it.fy,"%")+
   '<label class="cb"><span>Texto alternativo</span><input type="text" data-p="alt" value="'+esc(it.alt)+'" maxlength="160"></label>'+sw("Fondo","bg",it.bg,true);
 }else if(it.k==="txt"){
  h+='<button type="button" class="b" data-a="text">Editar texto</button>'+rng("Tamaño","fs",1.5,16,.1,it.fs)+seg("Peso","fw",[["400","Normal"],["700","Negrita"]],it.fw)+seg("Alinear","al",[["left","Izq."],["center","Centro"],["right","Der."]],it.al)+
   selectH("Letra","ff",[["display","Titular"],["text","Lectura"],["ui","Etiqueta"]],it.ff)+sw("Color","fg",it.fg,true)+sw("Fondo","bg",it.bg,true);
 }else if(it.k==="lista"){
  h+='<label class="cb"><span>Título</span><input type="text" data-p="t" value="'+esc(it.t)+'" maxlength="80"></label><button type="button" class="b" data-a="pick">Elegir notas ('+it.ids.length+')</button>'+rng("Letra","fs",2,8,.1,it.fs)+sw("Fondo","bg",it.bg,true)+sw("Letra","fg",it.fg,true);
 }else if(it.k==="datos"){
  var chart=/^(barras|columnas|torta|dona|linea|tabla)$/.test(it.v),MED=[["notas","Notas"],["autores","Autores"],["minutos","Minutos de lectura"],["promedio","Minutos por nota (promedio)"],["lectores","Lectores"],["likes","Me gusta"]];
  h+=selectH("Visual","v",[["lista","Lista"],["tarjetas","Tarjetas"],["kpi","Indicador (un número)"],["barras","Barras"],["columnas","Columnas"],["torta","Torta"],["dona","Dona"],["linea","Línea en el tiempo"],["tabla","Tabla"]],it.v)+'<label class="cb"><span>Título</span><input type="text" data-p="t" value="'+esc(it.t)+'" maxlength="240"></label>';
  if(it.v==="kpi")h+=selectH("Mide","m",MED,it.m);
  if(chart)h+=selectH("Agrupar por","por",[["linea","Línea"],["autor","Autoría"],["sello","Sello"],["tema","Tema"],["mes","Mes"],["anio","Año"]],it.por)+selectH("Mide","m",MED,it.m)+selectH("Etiquetas","lb",[["","Valor"],["pct","Porcentaje"],["ambos","Valor y porcentaje"],["no","Sin números"]],it.lb)+selectH("Ordenar por","srt",[["","Valor"],["nombre","Nombre"]],it.srt)+'<label class="cb"><span>Cuántas categorías</span><input type="number" min="2" max="20" data-p="top" value="'+it.top+'"></label>';
  if(chart||it.v==="kpi")h+=selectH("Color de los datos","pal",[["","Según el gráfico"],["varios","Uno por categoría"]].concat(COLS.map(function(c){return [c,CNAME[c]]})),it.pal);
  h+=selectH("Tipografía","ff",[["","La del sitio"],["display","Titular"],["text","Lectura"],["ui","Etiqueta"]],it.ff);
  if(it.v==="lista"||it.v==="tarjetas")h+='<span class="cb"><span>Campos</span><span class="pf">'+[["num","Número"],["linea","Línea"],["sello","Sello"],["nivel","Nombre del sello"],["resumen","Resumen"],["autor","Autoría"],["min","Minutos"],["fecha","Fecha"],["estado","Nueva/Leída"],["imagen","Imagen"]].map(function(f){return '<label class="ck"><input type="checkbox" data-pf="'+f[0]+'"'+(it.rf.indexOf(f[0])>=0?' checked':'')+'> '+f[1]+'</label>'}).join("")+'</span></span>';
  h+='<label class="cb"><span>Palabras clave (coma)</span><input type="text" data-p="tags" value="'+esc(it.tags.join(", "))+'" placeholder="Ej.: voto, coaliciones"></label><label class="cb"><span>Autoría (coma)</span><input type="text" data-p="autores" value="'+esc(it.autores.join(", "))+'" list="dl-au2"></label>'+
   selectH("Línea","lin",[["","Todas"],["Periodismo","Periodismo"],["Académico","Académico"]],it.lin)+selectH("Sello mínimo","niv",[["0","Cualquiera"],["1","Abierto o más"],["2","Editado o más"],["3","Solo Simple ciego"]],it.niv)+
   '<label class="cb"><span>Máx. minutos (0 = sin límite)</span><input type="number" min="0" max="200" data-p="dur" value="'+it.dur+'"></label>'+selectH("Publicadas","pd",PERIODS,it.pd)+'<label class="cb"><span>Desde</span><input type="date" data-p="d1" value="'+it.d1+'"></label><label class="cb"><span>Hasta</span><input type="date" data-p="d2" value="'+it.d2+'"></label>'+chk("Ocultar las ya leídas","nread",it.nread)+
   selectH("Orden","ord",[["","Editorial"],["nuevas","Más nuevas"],["leidas","Más leídas"],["queridas","Más queridas"]],it.ord)+
   '<label class="cb"><span>Saltear</span><input type="number" min="0" max="100" data-p="skip" value="'+it.skip+'"></label><label class="cb"><span>Máximo (0 = todas)</span><input type="number" min="0" max="100" data-p="max" value="'+it.max+'"></label>'+
   chk("Responde a los segmentadores","sl",it.sl)+rng("Letra","fs",1.5,8,.1,it.fs)+sw("Fondo","bg",it.bg,true)+sw("Letra","fg",it.fg,true)+'<datalist id="dl-au2">'+O.authors.map(function(a){return '<option value="'+esc(a)+'">'}).join("")+'</datalist>';
 }else if(it.k==="seg"){
  h+=selectH("Filtra por","por",[["linea","Línea"],["autor","Autoría"],["tema","Tema"],["sello","Sello"]],it.por)+seg("Forma","st",[["chips","Botones"],["lista","Lista"]],it.st)+'<label class="cb"><span>Título</span><input type="text" data-p="t" value="'+esc(it.t)+'" maxlength="80"></label>'+
   '<span class="ab-hint">Al tocar un valor, filtra todos los visuales de la página que respondan a los segmentadores.</span>'+rng("Letra","fs",1.5,8,.1,it.fs)+sw("Fondo","bg",it.bg,true)+sw("Letra","fg",it.fg,true);
 }else if(it.k==="deco"){
  h+=selectH("Adorno","nm",DECOS.map(function(d){return [d,d.replace(/-/g," ")]}),it.nm);
 }else{
  h+=selectH("Forma","sh",[["rect","Rectángulo"],["circ","Círculo"]].concat(Object.keys(O.shapes).map(function(k){return [k,SHAPE_NAMES[k]||k]})),it.sh)+'<button type="button" class="b" data-a="linea">Hacerla línea</button>'+sw("Relleno","bg",it.bg,true)+sw("Borde","bd",it.bd,true);
 }
 h+=rng("Giro","r",-180,180,1,it.r,"°")+rng("Opacidad","o",10,100,1,Math.round(it.o*100),"%")+
  '<button type="button" class="b" data-a="front">Al frente</button><button type="button" class="b" data-a="up">Subir un nivel</button><button type="button" class="b" data-a="down">Bajar un nivel</button><button type="button" class="b" data-a="back">Al fondo</button>';
 return h;
}
function bo(l,p,val,ph,kind,list){return '<label class="cb"><span>'+l+'</span><input type="'+(kind||"text")+'" data-bo="'+p+'" value="'+esc(Array.isArray(val)?val.join(", "):O.plain(val))+'"'+(ph?' placeholder="'+esc(ph)+'"':'')+(list?' list="'+list+'"':'')+(kind==="number"?' min="0" max="200"':(kind==="date"?'':' maxlength="300"'))+'></label>'}
function bsel(l,p,opts,val){return '<label class="cb"><span>'+l+'</span><select data-bo="'+p+'">'+opts.map(function(o){return '<option value="'+esc(o[0])+'"'+(String(o[0])===String(val)?' selected':'')+'>'+esc(o[1])+'</option>'}).join("")+'</select></label>'}
function bseg(l,p,opts,val){return '<span class="cb"><span>'+l+'</span><span class="seg" role="group" aria-label="'+l+'">'+opts.map(function(o){return '<button type="button" data-bo="'+p+'" data-v="'+o[0]+'" aria-pressed="'+(val===o[0])+'">'+o[1]+'</button>'}).join("")+'</span></span>'}
function secCtx(b){
 var h=bo("Título de la sección","t",b.t,"Ej.: Lo último en Académico")+bsel("Estilo","e",[["etiquetas","Fila de etiquetas"],["mosaico","Mosaico destacado"],["grilla","Grilla pareja"],["desc","Lista con descripciones"],["lista","Lista compacta"],["carrusel","Carrusel horizontal"],["destacada","Nota destacada"],["portada","Portadas (imagen y título)"],["texto","Texto libre"]],b.e)+
  bseg("Título: dónde","tp",[["","Arriba"],["left","A la izquierda"],["right","A la derecha"],["bottom","Abajo"]],b.tp)+bseg("Título: altura","va",[["","Arriba"],["center","Centro"],["bottom","Abajo"],["free","Libre"]],b.va||"")+(b.va==="free"?'<span class="ab-hint">Arrastrá el título adonde quieras.</span>':'')+bseg("Título: alineación","ta",[["","Auto"],["left","Izq."],["center","Centro"],["right","Der."]],b.ta)+bsel("Título: tamaño","fz",[["s","Chico"],["","Mediano"],["l","Grande"],["xl","Muy grande"]],b.fz);
 if(b.e==="texto")return h+'<label class="cb"><span>Texto</span><textarea data-bo="x" rows="2" maxlength="1500">'+esc(b.x)+'</textarea></label><span class="ab-hint">Doble clic sobre el texto para escribir en el lugar, con negrita, bastardilla y color.</span>';
 if(b.e==="etiquetas")return h+chipsCtx(b);
 h+=bseg("Qué notas","modo",[["auto","Por condiciones"],["manual","Elegidas a mano"]],b.modo);
 if(b.modo==="manual")h+='<button type="button" class="b" data-a="pick">Elegir notas ('+b.ids.length+')</button>';
 else{
  h+=bo("Palabras clave (separadas por coma; buscan en etiquetas y títulos)","tags",b.tags,"Ej.: voto, coaliciones")+bo("Autoría (separada por coma)","autores",b.autores,"Nombre exacto","text","dl-au")+
   bsel("Línea","lin",[["","Todas"],["Periodismo","Periodismo"],["Académico","Académico"]],b.lin)+bsel("Sello mínimo","niv",[["0","Cualquiera"],["1","Abierto o más"],["2","Editado o más"],["3","Solo Simple ciego"]],b.niv)+
   bo("Máx. minutos (0 = sin límite)","dur",b.dur,"","number")+bsel("Publicadas","pd",PERIODS,b.pd)+bo("Desde","d1",b.d1,"","date")+bo("Hasta","d2",b.d2,"","date")+'<label class="cb ck"><input type="checkbox" data-bo="nread"'+(b.nread?' checked':'')+'> Ocultar las ya leídas</label>'+
   bsel("Orden","ord",[["","Editorial"],["nuevas","Más nuevas"],["leidas","Más leídas"],["queridas","Más queridas"]],b.ord)+bo("Saltear las primeras","skip",b.skip,"","number")+bo("Máximo de notas (0 = todas)","max",b.max,"","number");
 }
 if(b.e==="carrusel")h+=bseg("Para desplazarse","nav",[["","Puntos y flechas"],["puntos","Puntos"],["flechas","Flechas"]],b.nav);
 h+=bsel("Letra de las notas","fn",[["s","Chica"],["","Mediana"],["l","Grande"],["xl","Muy grande"]],b.fn)+bseg("Texto de las notas","al",[["","Izq."],["center","Centrado"]],b.al)+
  '<label class="cb ck"><input type="checkbox" data-bo="fe"'+(b.fe?' checked':'')+'> Mostrar fecha</label>';
 h+=bsel("Columnas","c",[["0","Automático"],["1","1"],["2","2"],["3","3"],["4","4"]],b.c)+bsel("Tamaño","tam",[["s","Chico"],["m","Mediano"],["l","Grande"]],b.tam)+
  '<label class="cb ck"><input type="checkbox" data-bo="img"'+(b.img?' checked':'')+'> Imágenes</label>'+bsel("Resumen","dek",[["","Según el estilo"],["1","Mostrar"],["0","Ocultar"]],b.dek==null?"":(b.dek?"1":"0"))+
  '<datalist id="dl-au">'+O.authors.map(function(a){return '<option value="'+esc(a)+'">'}).join("")+'</datalist>';
 return h;
}
function chipsCtx(b){
 var VAL={tema:O.tagList,autor:O.authors,linea:["Periodismo","Académico"],sello:["1","2","3"]};
 return (b.chips||[]).map(function(c,i){return '<span class="chip-ed"><label class="cb"><span>Etiqueta '+(i+1)+'</span><input type="text" data-ch="l" data-i="'+i+'" value="'+esc(c.l)+'" maxlength="60" placeholder="Nombre"></label><label class="cb"><span>Lleva a las notas de</span><select data-ch="by" data-i="'+i+'">'+[["tema","Este tema"],["autor","Esta autoría"],["linea","Esta línea"],["sello","Sello mínimo (1 a 3)"]].map(function(o){return '<option value="'+o[0]+'"'+(c.by===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join("")+'</select></label><label class="cb"><span>Cuál</span><input type="text" data-ch="v" data-i="'+i+'" value="'+esc(c.v)+'" list="dl-ch'+i+'" maxlength="120"><datalist id="dl-ch'+i+'">'+VAL[c.by].map(function(v){return '<option value="'+esc(v)+'">'}).join("")+'</datalist></label><button type="button" class="b" data-chdel="'+i+'" aria-label="Quitar etiqueta '+(i+1)+'">×</button></span>'}).join("")+'<button type="button" class="b" data-a="chadd">+ Etiqueta</button><span class="ab-hint">Al tocar una etiqueta se abre la lista de notas que cumplen esa condición (varios temas o autorías: separados por coma).</span>';
}
function natCtx(b){
 var o=b.o||{};
 if(b.n==="enc")return bo("Título","t",o.t,"Título de la página")+bo("Texto de abajo","x",o.x,"");
 if(b.n==="tapa")return bsel("Nota de tapa","nid",[["","La primera de la lista (automática)"]].concat(O.notes.map(function(n){return [n.id,n.titulo.slice(0,60)]})),o.nid);
 if(b.n==="convoca")return bo("Etiqueta","k",o.k,"Convocatoria abierta")+bo("Título","t",o.t,"Escribí para la revista.")+bo("Texto","x",o.x,"")+bo("Texto del enlace","l",o.l,"Enviar mi pieza")+bo("Línea de abajo","s",o.s,"");
 if(b.n==="suscribe")return bo("Título","t",o.t,"Recibí las novedades")+bo("Texto","p",o.p,"");
 return "";
}
function bpseg(l,p,opts,val){return '<span class="cb"><span>'+l+'</span><span class="seg" role="group" aria-label="'+l+'">'+opts.map(function(o){return '<button type="button" data-bp="'+p+'" data-v="'+o[0]+'" aria-pressed="'+(val===o[0])+'">'+o[1]+'</button>'}).join("")+'</span></span>'}
function overlapHint(b){if(!b.free)return "";var el=bandEl(b.id),l=el?overlaps(el):[];return l.length?'<span class="ab-warn" role="status">Se pisa con: '+esc(l.map(bandName).join(", "))+'.</span>':""}
function bandCtx(b){
 var i=bandIndex(b.id),look='',h='<button type="button" class="b" data-a="bup"'+(i?'':' disabled')+'>Subir banda</button><button type="button" class="b" data-a="bdown"'+(i<cv.bands.length-1?'':' disabled')+'>Bajar banda</button>'+
  (i&&(cv.bands[i-1].under||(cv.bands[i-1].cw||12)<12)?'<label class="cb ck"><input type="checkbox" data-un'+(b.under?' checked':'')+'> Apilar debajo de la banda anterior (llena el hueco de su columna)</label>':'')+
  (b.k==="lienzo"?'':'<button type="button" class="b" data-a="free" aria-pressed="'+!!b.free+'">'+(b.free?'Anclar a la columna':'Mover libre')+'</button>'+(b.free?'<span class="ab-hint">Arrastrala desde cualquier parte para moverla y desde «⇔ Estirar» para cambiar el ancho (o usá las flechas). Lo que queda suelto no empuja a lo demás: revisá que no se pisen cuando cambien las notas. En el celular vuelve a la columna.</span>':''))+
  '';
 look=(b.k==="lienzo"?'':sw("Color de la banda","tono",b.tono||"",true,true))+
  (b.k==="lienzo"?'':bpseg("Aire arriba y abajo","air",[["0","Poco"],["","Normal"],["l","Mucho"]],b.air||"")+bpseg("Línea divisoria","ln",[["","Auto"],["si","Con"],["no","Sin"]],b.ln||""))+overlapHint(b)+
  (b.k==="sec"&&b.e!=="texto"||b.k==="nat"&&b.n==="indice"?sw("Color de las tarjetas","cc",(b.k==="sec"?b.cc:b.o&&b.o.cc)||"",true,true):'')+
  '<button type="button" class="b" data-a="copy">Copiar banda</button>'+
  selectH("Contenido en la fila","vj",[["","Arriba"],["center","Al centro"],["bottom","Abajo"]],b.vj||"","data-bp")+(b.k==="lienzo"?'':sw("Color de la letra","fg",b.fg||"",true,true))+
  '<label class="cb"><span>Ancho (para columnas)</span><select data-cw>'+WIDTHS.map(function(o){return '<option value="'+o[0]+'"'+((b.cw||12)===o[0]?' selected':'')+'>'+o[1]+'</option>'}).join("")+'</select></label>'+
  ((b.cw||12)<12?'':'<span class="ab-hint">Para armar columnas, bajá el ancho de dos bandas seguidas (por ejemplo, las dos a la mitad): quedan lado a lado.</span>');
 if(b.k==="lienzo"){
  h+=rng("Alto de la banda","h",5,300,1,Math.max(b.h,5),"",true)+sw("Fondo","bg",b.bg,true,true)+'<label class="cb ck"><input type="checkbox" data-bp="full"'+(b.full?' checked':'')+'> A todo el ancho</label><button type="button" class="b" data-a="bdup">Duplicar banda</button><button type="button" class="b" data-a="bdel">Borrar banda</button>';
 }else if(b.k==="sec"){
  h+=secCtx(b)+'<button type="button" class="b" data-a="hide" aria-pressed="'+!!b.hide+'">'+(b.hide?'Mostrar al público':'Ocultar al público')+'</button><button type="button" class="b" data-a="bdup">Duplicar sección</button><button type="button" class="b" data-a="bdel">Eliminar sección</button><span class="ab-hint">Con «+ Agregar» ponés imágenes, adornos, textos y formas encima de esta sección.</span>';
 }else{
  h+='<button type="button" class="b" data-a="hide" aria-pressed="'+!!b.hide+'">'+(b.hide?'Mostrar al público':'Ocultar al público')+'</button><button type="button" class="b" data-a="bdel">Quitar de la página</button><label class="cb ck"><input type="checkbox" data-bp="full"'+(b.full?' checked':'')+'> A todo el ancho</label>'+natCtx(b)+'<span class="ab-hint">Tocá un texto de la banda y arrastralo para moverlo. Con «+ Agregar» ponés imágenes, adornos, textos y formas encima. «Quitar de la página» la manda a la biblioteca.</span>';
  if(b.n==="indice")h+='<button type="button" class="b" data-a="idx" aria-expanded="'+idxOpen+'">'+(idxOpen?'Cerrar configuración':'Configurar el índice')+'</button>';
 }
 return h+'<details data-det="look"'+(lookOpen?' open':'')+'><summary>Diseño de la banda: ancho, colores, aire</summary><div class="ab-row">'+look+'</div></details>';
}
/* configuración del índice: campos que se ordenan y ocultan, filtros visibles y reglas */
function idxPanel(b){
 var o=b.o,names={},all=O.idxFields.f.concat(O.idxFields.x);all.forEach(function(f){names[f[0]]=f[1]});
 var inOrder=o.rf.filter(function(k){return !!names[k]&&O.idxFields.f.some(function(f){return f[0]===k})}),rest=O.idxFields.f.filter(function(f){return o.rf.indexOf(f[0])<0});
 var h='<div class="ix"><div class="ix-c"><p class="lbl">Campos de cada renglón (en este orden)</p>';
 inOrder.forEach(function(k,i){h+='<div class="ix-r"><label class="ck"><input type="checkbox" data-ix="on" data-f="'+k+'" checked'+(k==="titulo"?' disabled':'')+'> '+names[k]+'</label><button type="button" class="b" data-ix="up" data-f="'+k+'"'+(i?'':' disabled')+'>↑</button><button type="button" class="b" data-ix="down" data-f="'+k+'"'+(i<inOrder.length-1?'':' disabled')+'>↓</button></div>'});
 rest.forEach(function(f){h+='<div class="ix-r"><label class="ck"><input type="checkbox" data-ix="on" data-f="'+f[0]+'"> '+f[1]+'</label></div>'});
 h+='<p class="lbl">Elementos</p>'+O.idxFields.x.map(function(f){return '<label class="ck"><input type="checkbox" data-ix="on" data-f="'+f[0]+'"'+(o.rf.indexOf(f[0])>=0?' checked':'')+'> '+f[1]+'</label>'}).join("")+'</div>';
 h+='<div class="ix-c"><p class="lbl">Filtros que ve quien lee</p>'+O.idxFields.fl.map(function(f){return '<label class="ck"><input type="checkbox" data-ix="fl" data-f="'+f[0]+'"'+(o.fl[f[0]]?' checked':'')+'> '+f[1]+'</label>'}).join("")+
  '<label class="cb"><span>Título del índice</span><input type="text" data-ix="t" value="'+esc(o.t)+'" maxlength="60" placeholder="Índice"></label></div>';
 h+='<div class="ix-c"><p class="lbl">Qué notas se muestran</p>'+
  selectH("Solo de la línea","lin",[["","Todas"],["Periodismo","Periodismo"],["Académico","Académico"]],o.lin,'data-ix')+
  selectH("Sello mínimo","niv",[["0","Cualquiera"],["1","Abierto o más"],["2","Editado o más"],["3","Solo Simple ciego"]],o.niv,'data-ix')+
  '<label class="cb"><span>Máximo de minutos (0 = sin límite)</span><input type="number" min="0" max="200" data-ix="dur" value="'+o.dur+'"></label>'+
  '<label class="cb"><span>Máximo de notas (0 = todas)</span><input type="number" min="0" max="200" data-ix="max" value="'+o.max+'"></label>'+
  selectH("Publicadas","pd",PERIODS,o.pd,'data-ix')+'<label class="cb"><span>Desde</span><input type="date" data-ix="d1" value="'+o.d1+'"></label><label class="cb"><span>Hasta</span><input type="date" data-ix="d2" value="'+o.d2+'"></label>'+
  '<label class="ck"><input type="checkbox" data-ix="nread"'+(o.nread?' checked':'')+'> Ocultar las que quien lee ya leyó</label>'+
  selectH("Orden de partida","ord",[["","Editorial"],["nuevas","Más nuevas"],["leidas","Más leídas"],["queridas","Más queridas"]],o.ord,'data-ix')+
  selectH("Vista de partida","vista",[["","La que elija quien lee"],["lista","Lista"],["descripciones","Descripciones"],["mosaico","Mosaico"]],o.vista,'data-ix')+'</div></div>';
 return h;
}
function renderBar(){
 var b=document.getElementById("adminbar");if(!b)return;
 var st=b.scrollTop,it=cur(),bd=curBand(),
  h='<div class="ab-row"><span class="lbl">Editando '+esc(O.title||"la página")+(O.store.hasDraft()?' (borrador sin publicar)':'')+'</span><button type="button" class="btn btn-dark sm" data-a="publish">Publicar</button><button type="button" class="btn btn-line sm" data-a="draft">Guardar borrador</button><button type="button" class="btn btn-line sm" data-a="vers">Versiones</button><button type="button" class="btn btn-line sm" data-a="add" aria-expanded="'+addOpen+'">+ Agregar</button>'+
  '<button type="button" class="btn btn-line sm" data-a="undo"'+(hist.length?'':' disabled')+'>Deshacer</button><button type="button" class="btn btn-line sm" data-a="redo"'+(fut.length?'':' disabled')+'>Rehacer</button><button type="button" class="btn btn-line sm" data-a="paste"'+(clipGet()?'':' disabled')+'>Pegar</button>'+
  '<button type="button" class="btn btn-line sm" data-a="prev" aria-pressed="'+preview+'">'+(preview?'Seguir editando':'Vista previa')+'</button><button type="button" class="btn btn-line sm" data-a="movil">Ver en celular</button><button type="button" class="btn btn-line sm" data-a="freeall" title="Suelta todas las partes donde están, para moverlas como notas sueltas">Soltar todas</button><button type="button" class="btn btn-line sm" data-a="clear" title="Deja la página en blanco para armarla desde cero">Vaciar página</button><button type="button" class="btn btn-line sm" data-a="exit">Salir</button></div>';
 if(addOpen&&!preview)h+='<div class="ab-row ab-add"><button type="button" class="btn btn-dark sm" data-a="bsec">+ Sección automática</button><button type="button" class="btn btn-dark sm" data-a="bnew">+ Banda de lienzo</button><button type="button" class="btn btn-dark sm" data-a="btags">+ Fila de etiquetas</button><span class="lbl">Elementos (quedan sujetos a la banda elegida o a la que estás mirando)</span>'+[["nota","Nota"],["img","Imagen"],["txt","Texto"],["lista","Lista fija"],["deco","Adorno"],["forma","Forma"],["datos:lista","Índice / lista filtrada"],["datos:tarjetas","Tarjetas filtradas"],["datos:kpi","Indicador"],["datos:barras","Barras"],["datos:columnas","Columnas"],["datos:torta","Torta"],["datos:dona","Dona"],["datos:linea","Línea en el tiempo"],["datos:tabla","Tabla"],["seg","Segmentador"]].map(function(k){return '<button type="button" class="btn btn-line sm" data-add="'+k[0]+'">'+k[1]+'</button>'}).join("")+'</div>';
  if(addOpen&&!preview){var rmk=cv.rm||[];h+='<div class="ab-row ab-add"><span class="lbl">Biblioteca de bandas</span>'+(rmk.length?rmk.map(function(k){return '<button type="button" class="btn btn-line sm" data-lib="'+esc(k)+'">+ '+esc(O.natLabel(k))+'</button>'}).join(""):'<span class="ab-hint">Las bandas propias de la página que quites aparecen acá, para volver a ponerlas cuando quieras.</span>')+'</div>'}
 if(!preview){
  if(it&&multi.length)h+='<div class="ab-row ab-ctx"><span class="lbl">'+selIds().length+' elementos elegidos</span><button type="button" class="b" data-a="copy">Copiar</button><button type="button" class="b" data-a="dup">Duplicar</button><button type="button" class="b" data-a="del">Borrar</button>'+[["al","Alinear a la izquierda"],["ac","Centrar"],["ar","A la derecha"],["at","Arriba"],["am","Al medio"],["ab","Abajo"]].map(function(a){return '<button type="button" class="b" data-al="'+a[0]+'">'+a[1]+'</button>'}).join("")+'<span class="ab-hint">Arrastrá cualquiera para moverlos juntos.</span></div>';
  else if(it)h+='<div class="ab-row ab-ctx">'+ctxHTML(it)+'</div>';
  else if(bd){
   if(bd.k==="nat"&&selEl!=null){var ce=elText();if(ce){var off=(bd.hd||[]).indexOf(selEl)>=0,mvd=bd.mv&&bd.mv[String(selEl)],txt=O.page!=="portada"&&!ce.querySelector("a,button,input,select,textarea,svg,img,form");h+='<div class="ab-row ab-ctx"><span class="lbl">Elegido: «'+esc(ce.textContent.trim().slice(0,40))+'»</span><span class="ab-hint">Arrastralo para moverlo dentro de la banda (o usá las flechas).</span><label class="cb"><span>Tamaño de letra</span><input type="range" data-esz min="50" max="200" step="5" value="'+Math.round(((bd.sz||{})[String(selEl)]||1)*100)+'"><output>'+Math.round(((bd.sz||{})[String(selEl)]||1)*100)+'%</output></label>'+(mvd?'<button type="button" class="b" data-a="elpos">Volver a su lugar</button>':'')+(txt?'<button type="button" class="b" data-a="eltext">Editar texto</button><button type="button" class="b" data-a="elhide">'+(off?'Mostrar':'Quitar')+' este texto</button>'+((bd.hd&&bd.hd.length)||(bd.tx&&Object.keys(bd.tx).length)?'<button type="button" class="b" data-a="elrestore">Restaurar textos originales</button>':''):'')+'</div>'}}
   if(selNote&&selNote.band===bd.id){var nn=O.byId(selNote.id);h+='<div class="ab-row ab-ctx"><span class="lbl">Nota elegida: «'+esc(nn?nn.titulo.slice(0,50):selNote.id)+'»</span><button type="button" class="b" data-a="drop">Soltar nota</button><span class="ab-hint">La saca de la sección y la deja como sticker, para moverla donde quieras.</span></div>'}
   h+='<div class="ab-row ab-ctx"><span class="lbl">Banda: '+esc(bd.k==="lienzo"?"lienzo libre":(bd.k==="sec"?"sección automática":O.natLabel(bd.n)))+'</span>'+bandCtx(bd)+'</div>';if(bd.k==="nat"&&bd.n==="indice"&&idxOpen)h+=idxPanel(bd)}
  else h+='<p class="ab-hint">La página es una pila de bandas. Tocá el nombre de una banda para moverla, ocultarla o configurarla; tocá un elemento para editarlo: se arrastra, se estira desde las manijas y se gira con la de arriba. Con Shift (o Ctrl) elegís varios; en un lienzo también podés encerrarlos con el mouse. Doble clic en cualquier texto para escribirlo en el lugar.</p>';
 }
 b.className="adminbar lienzo-bar";b.hidden=false;b.innerHTML=h;b.scrollTop=st;
 var det=b.querySelector("[data-det]");if(det)det.addEventListener("toggle",function(){lookOpen=det.open});
}
function setProp(p,v){
 var it=cur();if(!it)return;
 if(p==="o")v=clamp(+v/100,.1,1);else if(NUM[p])v=+v;
 else if(/^(dek|bd|sk|ss|sa|sm)$/.test(p)&&it.k==="nota")v=!!v;
 else if(p==="nread"||p==="sl")v=!!v;
 else if(p==="tags"||p==="autores")v=String(v).split(",").map(function(x){return x.trim()}).filter(Boolean).slice(0,15);
 it[p]=v;
 if(p==="url"&&v&&!/^https:\/\/[^\s"'<>]+$/.test(v)){it.url="";return}
 refresh(it);
}
function setBo(el){
 var b=curBand();if(!b||b.k==="lienzo"||b.k==="nat"&&b.n==="indice")return;
 var p=el.dataset.bo,v=el.type==="checkbox"?el.checked:(el.dataset.v!==undefined?el.dataset.v:el.value);
 if(b.k==="sec"){
  if(/^(tags|autores)$/.test(p))v=String(v).split(",").map(function(x){return x.trim()}).filter(Boolean);
  else if(/^(niv|dur|skip|max|c|pd)$/.test(p))v=Math.max(0,Math.round(+v)||0);
  else if(p==="dek")v=v===""?null:v==="1";
  if(p==="va"&&v==="free")b.th=b.th||{x:0,y:0};
  b[p]=v;if(p==="e"&&v==="etiquetas"&&!(b.chips||[]).length)b.chips=firstChips();O.fillSec(b,null,true);syncY();syncFrame();
 }else{b.o=b.o||{};b.o[p]=String(v).slice(0,300);O.applyNat(b)}
 var s=sec.querySelector('.bnd-strip[data-band="'+b.id+'"] .bs-n');if(s)s.textContent=(b.k==="sec"?secName(b):O.natLabel(b.n))+(b.hide?" · oculta al público":"");
}
function idxSet(el){
 var b=curBand();if(!b||b.k!=="nat"||b.n!=="indice")return;
 var o=b.o,f=el.dataset.f,a=el.dataset.ix;
 if(a==="on"){var i=o.rf.indexOf(f);if(el.checked&&i<0)o.rf.push(f);else if(!el.checked&&i>=0&&f!=="titulo")o.rf.splice(i,1)}
 else if(a==="fl")o.fl[f]=el.checked;
 else if(a==="nread")o.nread=el.checked;
 else if(a==="t")o.t=el.value.slice(0,60);
 else if(a==="dur"||a==="max"||a==="niv"||a==="pd")o[a]=Math.max(0,Math.round(+el.value)||0);
 else o[a]=el.value;
 O.applyIndex(o);
}
function idxMove(f,dir){
 var b=curBand();if(!b)return;var rf=b.o.rf,fields=O.idxFields.f.map(function(x){return x[0]});
 var pos=rf.filter(function(k){return fields.indexOf(k)>=0}),i=pos.indexOf(f),j=i+dir;if(i<0||j<0||j>=pos.length)return;
 var a=rf.indexOf(pos[i]),c=rf.indexOf(pos[j]);var t=rf[a];rf[a]=rf[c];rf[c]=t;
 O.applyIndex(b.o);commit();
}
function onBarInput(e){
 var t=e.target;if(!t||!t.dataset)return;
 if(t.dataset.esz!==undefined){var eb=curBand();if(eb&&selEl!=null){eb.sz=eb.sz||{};var z=+t.value/100;if(z===1)delete eb.sz[String(selEl)];else eb.sz[String(selEl)]=z;O.applyMove(eb,wrapOf(eb));markEl();t.nextElementSibling.textContent=t.value+"%"}return}
 if(t.type==="range"){
  if(t.dataset.p)setProp(t.dataset.p,t.value);else if(t.dataset.bp)setBand(t.dataset.bp,t.value);
  var o=t.nextElementSibling;if(o)o.textContent=Math.round(+t.value)+((o.textContent.match(/[×%°]$/)||[""])[0]);
 }
}
function onBarChange(e){
 var t=e.target;if(!t||!t.dataset)return;
 if(t.dataset.esz!==undefined){commit();return}
 if(t.dataset.ch){var cb0=curBand();if(cb0&&cb0.chips&&cb0.chips[+t.dataset.i]){cb0.chips[+t.dataset.i][t.dataset.ch]=t.value.slice(0,120);O.fillSec(cb0,null,true);syncY();commit()}return}
 if(t.dataset.a==="file"){upload(t.files&&t.files[0]);t.value="";return}
 if(t.dataset.un!==undefined){var ub=curBand();if(ub){if(t.checked)ub.under=true;else delete ub.under;commit();redraw();renderBar()}return}
 if(t.dataset.cw!==undefined){var cb=curBand();if(cb){cb.cw=+t.value||12;commit();redraw();renderBar()}return}
 if(t.dataset.ix){idxSet(t);commit();return}
 if(t.dataset.bo!==undefined&&t.type!=="button"){setBo(t);commit();if(t.tagName==="SELECT"&&/^(e|modo)$/.test(t.dataset.bo))renderBar();return}
 if(t.dataset.bp){setBand(t.dataset.bp,t.type==="checkbox"?t.checked:t.value);commit();return}
 if(t.dataset.pf){var d=cur();if(d){var i=d.rf.indexOf(t.dataset.pf);if(t.checked&&i<0)d.rf.push(t.dataset.pf);else if(!t.checked&&i>=0)d.rf.splice(i,1);refresh(d);commit()}return}
 if(!t.dataset.p)return;
 if(t.type==="checkbox")setProp(t.dataset.p,t.checked);
 else if(t.type!=="range")setProp(t.dataset.p,t.value);
 commit();
}
function onBarClick(e){
 var t=e.target.closest&&e.target.closest("button,[data-a]");if(!t)return;
 if(t.dataset.add){var pa=t.dataset.add.split(":");addOpen=false;add(pa[0],pa[1]);return}
 if(t.dataset.lib){restoreBand(t.dataset.lib);return}
 if(t.dataset.ix==="up"||t.dataset.ix==="down"){idxMove(t.dataset.f,t.dataset.ix==="up"?-1:1);return}
 if(t.dataset.bp&&t.dataset.v!==undefined){setBand(t.dataset.bp,t.dataset.v);commit();return}
 if(t.dataset.bo&&t.dataset.v!==undefined){setBo(t);commit();renderBar();return}
 if(t.dataset.p&&t.dataset.v!==undefined){setProp(t.dataset.p,t.dataset.v);commit();return}
 if(t.dataset.al){align(t.dataset.al);return}
 if(t.dataset.chdel!==undefined){var cb1=curBand();if(cb1){cb1.chips.splice(+t.dataset.chdel,1);O.fillSec(cb1,null,true);syncY();commit()}return}
 var a=t.dataset.a;if(!a)return;
 if(a==="publish")busy(t,"Publicando…",O.store.publish(output()),"Publicado: ya lo ve quien lee.");else if(a==="draft")busy(t,"Guardando…",O.store.draft(output()),"Borrador guardado. Quien lee sigue viendo lo publicado.");else if(a==="vers")versions();else if(a==="exit")stop(false);
 else if(a==="add"){addOpen=!addOpen;renderBar()}
 else if(a==="bnew")addBand();else if(a==="bsec")addBand("sec");
 else if(a==="undo")undo();else if(a==="redo")redo();
 else if(a==="prev"){preview=!preview;if(preview)select(null);sec.classList.toggle("cv-preview",preview);[].forEach.call(sec.querySelectorAll(".cv"),function(x){x.classList.toggle("preview",preview)});syncFrame();renderBar()}
 else if(a==="drop")dropNote();
 else if(a==="copy")copy();else if(a==="paste")paste();else if(a==="btags")addBand("tags");
 else if(a==="chadd"){var cb2=curBand();if(cb2){(cb2.chips=cb2.chips||[]).push({l:"",by:"tema",v:""});commit()}}
 else if(a==="free"){if(selBand)toggleFree(selBand)}
 else if(a==="freeall")freeAll();
 else if(a==="movil")O.movil(output());
 else if(a==="dup")dup();else if(a==="del")del();
 else if(a==="front"||a==="back"||a==="up"||a==="down")order(a);
 else if(a==="text"){var it=cur();if(it)startText(it.id)}
 else if(a==="pick")pickNotes();
 else if(a==="bup"||a==="bdown"){if(selBand)moveBand(selBand,a==="bup"?-1:1)}
 else if(a==="clear")clearPage();
 else if(a==="bdup")dupBand();else if(a==="bdel")delBand();
 else if(a==="hide")toggleHide();
 else if(a==="idx"){idxOpen=!idxOpen;renderBar()}
 else if(a==="elpos"){var bb=curBand();if(bb&&selEl!=null){setMove(bb,selEl,0,0);commit();renderBar()}}
 else if(a==="eltext")elEdit();else if(a==="elhide")elHide();else if(a==="elrestore")elRestore();
 else if(a==="linea"){var l=cur();if(l){l.h=.5;l.sh="rect";if(!l.bg)l.bg="nogal";refresh(l);commit()}}
}
function output(){
 var out=JSON.parse(JSON.stringify(cv));out.bands.forEach(function(b){if(b.k==="nat"||b.k==="sec"){if(b.items&&b.items.length)b.ov=b.items;else delete b.ov;delete b.items}});return out;
}
function busy(btn,txt,job,ok){
 btn.disabled=true;var was=btn.textContent;btn.textContent=txt;
 job.then(function(){if(!O)return;dirty=false;last=snap();hist=[];fut=[];O.toast(ok);renderBar()},function(){if(!O)return;O.toast("No se pudo guardar. Probá de nuevo.");btn.disabled=false;btn.textContent=was});
}
/* cargar otra disposición en el editor: se puede deshacer y no cambia nada hasta publicar */
function loadCv(raw){
 var n=JSON.parse(JSON.stringify(O.norm(raw)));n.bands.forEach(function(b){if(b.k==="nat"||b.k==="sec"){b.items=b.ov||[];delete b.ov}});n.rm=n.rm||[];
 cv=n;sel=selBand=selEl=selNote=null;commit();redraw();cv.bands.forEach(function(b){if(b.k==="nat")O.applyNat(b)});renderBar();
}
function versions(){
 var o=document.createElement("div");o.className="cv-pick";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-label","Versiones");
 function fecha(t){return new Date(t).toLocaleString("es-AR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}
 function row(name,attrs,label,extra){return '<div class="vr"><span>'+name+'</span><button type="button" class="btn btn-line sm" '+attrs+'>'+label+'</button>'+(extra||'')+'</div>'}
 function draw(){
  var h=O.store.hist(),p=O.store.presets();
  o.innerHTML='<div class="cv-pick-b"><p class="lbl">Versiones</p><div class="cv-pick-l">'+
   '<p class="ab-hint">Cargar una versión la trae al editor. Quien lee no ve nada hasta que toques «Publicar».</p>'+
   row("Lo publicado ahora",'data-v="pub"',"Cargar")+(O.store.hasDraft()?row("Borrador guardado",'data-v="discard"',"Descartar"):'')+
   '<p class="lbl">Publicaciones anteriores</p>'+(h.length?h.map(function(x,i){return row("Antes del "+fecha(x.t),'data-h="'+i+'"',"Cargar")}).join(""):'<p class="ab-hint">Aparecen acá a partir de la próxima vez que publiques.</p>')+
   '<p class="lbl">Disposiciones guardadas</p>'+p.map(function(x,i){return row(esc(x.n),'data-p="'+i+'"',"Usar",'<button type="button" class="btn btn-line sm" data-pd="'+i+'" aria-label="Borrar «'+esc(x.n)+'»">Borrar</button>')}).join("")+
   (p.length<6?'<div class="vr"><input type="text" maxlength="40" placeholder="Ej.: Semana de número nuevo" aria-label="Nombre para la disposición actual"><button type="button" class="btn btn-dark sm" data-v="keep">Guardar la actual</button></div>':'<p class="ab-hint">Hay 6 guardadas: borrá una para sumar otra.</p>')+
   '</div><div class="ok-actions"><button type="button" class="btn btn-line sm" data-v="close">Cerrar</button></div></div>';
 }
 function fail(){O&&O.toast("No se pudo guardar. Probá de nuevo.")}
 o.addEventListener("click",function(e){
  if(e.target===o){o.remove();return}
  var t=e.target.closest("button");if(!t)return;var v=t.dataset.v;
  if(v==="close")o.remove();
  else if(v==="pub"){loadCv(O.published());o.remove()}
  else if(v==="discard"){if(window.confirm("¿Descartar el borrador? El editor vuelve a lo publicado."))O.store.discard().then(function(){loadCv(O.published());dirty=false;o.remove();renderBar()},fail)}
  else if(v==="keep"){var i=$("input",o),n=i.value.trim();if(!n){i.focus();return}O.store.savePresets(O.store.presets().concat([{n:n,cv:output()}])).then(function(){draw();O.toast("Disposición guardada.")},fail)}
  else if(t.dataset.h!==undefined){loadCv(O.store.hist()[+t.dataset.h].cv);o.remove()}
  else if(t.dataset.p!==undefined){loadCv(O.store.presets()[+t.dataset.p].cv);o.remove()}
  else if(t.dataset.pd!==undefined){if(window.confirm("¿Borrar esta disposición guardada?"))O.store.savePresets(O.store.presets().filter(function(_,i){return i!==+t.dataset.pd})).then(draw,fail)}
 });
 draw();document.body.appendChild(o);
}

/* ---------- imán y superposición de las bandas sueltas ---------- */
function bandEls(){return [].slice.call(sec.querySelectorAll(":scope>.band-sec,:scope>.nat-wrap,:scope>.cv-zone")).filter(function(e){return !e.hidden&&e.offsetHeight>1})}
function bandName(id){var b=bandById(id);return !b?"":(b.k==="lienzo"?"un lienzo":(b.k==="sec"?(b.t||"una sección"):O.natLabel(b.n)))}
function overlaps(el){
 var a=el.getBoundingClientRect();
 return bandEls().filter(function(o){if(o===el)return false;var r=o.getBoundingClientRect();return Math.min(a.right,r.right)-Math.max(a.left,r.left)>4&&Math.min(a.bottom,r.bottom)-Math.max(a.top,r.top)>4}).map(function(o){return o.dataset.band});
}
function markOverlap(){if(sec)bandEls().forEach(function(e){e.classList.toggle("solapa",e.classList.contains("free")&&overlaps(e).length>0)})}
/* corrección (en unidades del ancho) para alinear bordes y centros con la página y con las otras bandas */
function freeSnap(el,x,y,w,u,widthOnly){
 var S=sec.getBoundingClientRect(),h=el.offsetHeight/u,xs=[0,50,100],ys=[0],thr=8/u,out={dx:0,dy:0,gx:null,gy:null};
 bandEls().forEach(function(o){if(o===el)return;var r=o.getBoundingClientRect(),l=(r.left-S.left)/u,t=(r.top-S.top)/u;xs.push(l,l+r.width/u/2,l+r.width/u);ys.push(t,t+r.height/u/2,t+r.height/u)});
 function near(mine,all){var best=thr,d=0,g=null;mine.forEach(function(c){all.forEach(function(t){if(Math.abs(t-c)<best){best=Math.abs(t-c);d=t-c;g=t}})});return {d:d,g:g}}
 var a=near(widthOnly?[x+w]:[x,x+w/2,x+w],xs);out.dx=a.d;out.gx=a.g;
 if(!widthOnly){var b=near([y,y+h/2,y+h],ys);out.dy=b.d;out.gy=b.g}
 return out;
}
function freeGuides(g){
 [].forEach.call(sec.querySelectorAll(":scope>.fg"),function(e){e.remove()});
 if(!g)return;
 [["v",g.gx],["h",g.gy]].forEach(function(p){if(p[1]==null)return;var i=document.createElement("i");i.className="fg fg-"+p[0];i.style[p[0]==="v"?"left":"top"]="calc("+p[1]+" * 1cqw)";sec.appendChild(i)});
}

/* ---------- elegir notas de una lista ---------- */
function pickNotes(){
 var it=cur();if(!it||it.k!=="lista")it=curBand()&&curBand().k==="sec"?curBand():null;if(!it)return;
 var o=document.createElement("div");o.className="cv-pick";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-label","Elegir notas");
 o.innerHTML='<div class="cv-pick-b"><p class="lbl">Notas de la lista, en el orden en que las marques</p><div class="cv-pick-l">'+O.notes.map(function(n){var i=it.ids.indexOf(n.id);return '<label class="check-row"><input type="checkbox" value="'+esc(n.id)+'"'+(i>=0?' checked':'')+'> '+esc(n.titulo)+'</label>'}).join("")+'</div><div class="ok-actions"><button type="button" class="btn btn-dark sm" data-ok>Listo</button><button type="button" class="btn btn-line sm" data-no>Cancelar</button></div></div>';
 document.body.appendChild(o);
 o.addEventListener("click",function(e){
  if(e.target.closest("[data-no]")||e.target===o){o.remove();return}
  if(e.target.closest("[data-ok]")){
   var keep=it.ids.filter(function(id){var c=o.querySelector('input[value="'+id+'"]');return c&&c.checked}),add=[].filter.call(o.querySelectorAll("input:checked"),function(c){return keep.indexOf(c.value)<0}).map(function(c){return c.value});
   it.ids=keep.concat(add);o.remove();if(it.k==="sec")O.fillSec(it,null,true);else refresh(it);commit();renderBar();
  }
 });
}


/* ---------- arrastrar notas dentro de una sección o de una a otra ---------- */
var dragN=null,dragB=null;
function secIds(bandId){var el=sec&&sec.querySelector('.band-sec[data-band="'+bandId+'"]');return el?[].map.call(el.querySelectorAll('a[href^="#nota-"]'),function(a){return a.getAttribute("href").slice(6)}).filter(function(v,i,a){return a.indexOf(v)===i}):[]}
function clearDnd(){if(!sec)return;[].forEach.call(sec.querySelectorAll(".dnd-before,.dnd-after,.dnd-src,.dnd-into,[class*=dnd-b-]"),function(x){x.classList.remove("dnd-before","dnd-after","dnd-src","dnd-into","dnd-b-left","dnd-b-right","dnd-b-before","dnd-b-after")})}
function dndPoint(e){
 var bs=e.target.closest&&e.target.closest(".band-sec");if(!bs)return null;
 var a=e.target.closest('a[href^="#nota-"]');
 if(!a||!bs.contains(a))return {bs:bs,a:null,before:false,head:!!(e.target.closest&&e.target.closest(".sec-h"))};
 var r=a.getBoundingClientRect(),dx=(e.clientX-(r.left+r.width/2))/r.width,dy=(e.clientY-(r.top+r.height/2))/r.height;
 return {bs:bs,a:a,before:Math.abs(dx)>Math.abs(dy)?dx<0:dy<0};
}
function bandZone(e,el){
 var r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
 return x<.25?"left":x>.75?"right":y<.5?"before":"after";
}
function onDragStart(e){
 if(preview||!O)return;
 if(e.target.closest&&e.target.closest(".free")){e.preventDefault();return}
 var st=e.target.closest&&e.target.closest(".bnd-strip");
 if(st){dragB=st.dataset.band;setTimeout(autoScroll,0);st.classList.add("dnd-src");try{e.dataTransfer.setData("text/plain","jr-banda");e.dataTransfer.effectAllowed="move"}catch(x){}return}
 var a=e.target.closest&&e.target.closest('.band-sec a[href^="#nota-"]');if(!a)return;
 dragN={id:a.getAttribute("href").slice(6),band:a.closest(".band-sec").dataset.band};
 setTimeout(autoScroll,0);
 a.classList.add("dnd-src");
 try{e.dataTransfer.setData("text/plain","jr-nota");e.dataTransfer.effectAllowed="move"}catch(x){}
}
function onDragOver(e){
 if(dragB){
  var te=e.target.closest&&e.target.closest("[data-band]");if(!te||te.dataset.band===dragB)return;
  e.preventDefault();clearDnd();
  var tz=te.classList.contains("bnd-strip")?"before":bandZone(e,te);te.classList.add("dnd-b-"+tz);return}
 if(!dragN)return;
 var p=dndPoint(e);if(!p)return;
 e.preventDefault();
 [].forEach.call(sec.querySelectorAll(".dnd-before,.dnd-after,.dnd-into"),function(x){x.classList.remove("dnd-before","dnd-after","dnd-into")});
 if(p.a&&p.a.getAttribute("href").slice(6)!==dragN.id)p.a.classList.add(p.before?"dnd-before":"dnd-after");
 else if(!p.a)p.bs.classList.add("dnd-into");
}
function onDrop(e){
 if(dragB){
  var te=e.target.closest&&e.target.closest("[data-band]"),id=dragB;dragB=null;
  if(!te||te.dataset.band===id){clearDnd();return}
  e.preventDefault();
  var z=te.classList.contains("bnd-strip")?"before":bandZone(e,te),mv=bandById(id),tg=bandById(te.dataset.band);clearDnd();if(!mv||!tg)return;
  cv.bands.splice(bandIndex(id),1);
  var ti=bandIndex(tg.id);cv.bands.splice(z==="after"||z==="right"?ti+1:ti,0,mv);
  if(z==="left"||z==="right"){if((tg.cw||12)===12)tg.cw=6;mv.cw=tg.cw}
  selBand=id;sel=null;commit();redraw();renderBar();return}
 if(!dragN)return;
 var p=dndPoint(e);if(!p){dragN=null;clearDnd();return}
 e.preventDefault();
 var d=dragN;dragN=null;
 var tb=bandById(p.bs.dataset.band),sb=bandById(d.band);if(!tb||!sb){clearDnd();return}
 var tIds=secIds(tb.id).filter(function(x){return x!==d.id}),pos;
 if(p.a){var tid=p.a.getAttribute("href").slice(6);if(tid===d.id){clearDnd();return}pos=tIds.indexOf(tid)+(p.before?0:1)}
 else pos=p.head?0:tIds.length;
 if(sb!==tb){var sIds=secIds(sb.id).filter(function(x){return x!==d.id});if(sb.e!=="texto"){sb.modo="manual";sb.ids=sIds}}
 tIds.splice(pos,0,d.id);
 tb.modo="manual";tb.ids=tIds;
 clearDnd();
 O.fillSec(tb,null,true);if(sb!==tb)O.fillSec(sb,null,true);
 commit();renderBar();
}
function onDragEnd(){dragN=null;dragB=null;dragY=null;clearDnd()}
function onDragAt(e){if(dragN||dragB){dragY=e.clientY;autoScroll()}}

/* ---------- subir una imagen (se achica antes) ---------- */
function shrink(file){
 return new Promise(function(ok,no){
  var img=new Image(),u=URL.createObjectURL(file);
  img.onload=function(){var s=Math.min(1,1800/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement("canvas");c.width=Math.round(img.naturalWidth*s);c.height=Math.round(img.naturalHeight*s);c.getContext("2d").drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);
   c.toBlob(function(b){b?ok(b):no()},"image/webp",.84)};
  img.onerror=function(){URL.revokeObjectURL(u);no()};img.src=u;
 });
}
function upload(f){
 var it=cur();if(!f||!it||it.k!=="img")return;
 O.toast("Subiendo la imagen…");
 shrink(f).then(function(b){return O.upload(b)}).then(function(u){it.url=u;refresh(it);commit();O.toast("Imagen subida.")},function(){O.toast("No se pudo subir la imagen.")});
}

/* ---------- teclado ---------- */
function onKey(e){
 if(!O)return;var t=e.target,typing=t&&(t.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
 if(typing)return;
 var mod=e.ctrlKey||e.metaKey,it=cur(),k=e.key.toLowerCase();
 if(mod&&k==="z"){e.preventDefault();e.shiftKey?redo():undo();return}
 if(mod&&k==="y"){e.preventDefault();redo();return}
 if(mod&&k==="d"){e.preventDefault();dup();return}
 if(mod&&k==="c"&&(it||curBand())&&!String(getSelection())){copy();return}
 if(mod&&k==="v"&&clipGet()){e.preventDefault();paste();return}
 if(!it){
  var pbd=curBand();
  if(pbd&&pbd.free&&selEl==null){var fs=e.shiftKey?2:.5,fm={arrowleft:[-fs,0],arrowright:[fs,0],arrowup:[0,-fs],arrowdown:[0,fs]}[k];if(fm){e.preventDefault();moveFree(pbd,pbd.free.x+fm[0],pbd.free.y+fm[1],pbd.free.w);markOverlap();clearTimeout(onKey.t3);onKey.t3=setTimeout(commit,400)}return}
  if(pbd&&pbd.k==="nat"&&selEl!=null&&elText()){
   var ps=e.shiftKey?2:.5,pm={arrowleft:[-ps,0],arrowright:[ps,0],arrowup:[0,-ps],arrowdown:[0,ps]}[k];
   if(pm){e.preventDefault();var cm=(pbd.mv&&pbd.mv[String(selEl)])||{x:0,y:0};setMove(pbd,selEl,cm.x+pm[0],cm.y+pm[1]);clearTimeout(onKey.t2);onKey.t2=setTimeout(function(){commit();renderBar()},400)}
  }
  return;
 }
 if(k==="delete"||k==="backspace"){e.preventDefault();del();return}
 if(k==="escape"){select(null);return}
 var st=e.shiftKey?2:.5,m={arrowleft:[-st,0],arrowright:[st,0],arrowup:[0,-st],arrowdown:[0,st]}[k];
 if(m){e.preventDefault();selIds().forEach(function(id){var f=find(id);if(!f)return;f.it.x=round(f.it.x+m[0],2);f.it.y=round(f.it.y+m[1],2);refresh(f.it)});markSel();clearTimeout(onKey.t);onKey.t=setTimeout(function(){if(!O)return;settle(selIds());commit();renderBar()},400)}
}

/* ---------- entrada y salida ---------- */
function start(o){
 if(O)return;
 O=o;cv=JSON.parse(JSON.stringify(o.cv));cv.bands.forEach(function(b){if(b.k==="nat"||b.k==="sec"){b.items=b.ov||[];delete b.ov}});cv.rm=cv.rm||[];sel=null;selEl=null;selBand=null;hist=[];fut=[];dirty=false;preview=false;idxOpen=false;
 addOpen=!cv.bands.some(function(b){return b.k==="lienzo"&&b.items.length});last=snap();
 document.body.classList.add("editando");
 redraw();
 var loose=(cv.stk||[]).map(function(i){return i.id});if(loose.length&&reanchor(loose))redraw();
 cv.bands.forEach(function(b){if(overlay(b))(b.items||[]).forEach(function(i){if(i.yr==null)setAnchor(i.id)})});
 last=snap();
 sec.addEventListener("pointerdown",onDown);sec.addEventListener("pointermove",onMove);sec.addEventListener("pointerup",onUp);sec.addEventListener("pointercancel",onUp);sec.addEventListener("click",onClick,true);sec.addEventListener("dblclick",onDbl);
 sec.addEventListener("dragstart",onDragStart);sec.addEventListener("dragover",onDragOver);sec.addEventListener("drop",onDrop);sec.addEventListener("dragend",onDragEnd);
 document.addEventListener("keydown",onKey);document.addEventListener("dragover",onDragAt);
 var b=document.getElementById("adminbar");b.addEventListener("input",onBarInput);b.addEventListener("change",onBarChange);b.addEventListener("click",onBarClick);
 renderBar();
}
function stop(force){
 if(!O)return true;
 if(dirty&&!force&&!window.confirm("Hay cambios sin guardar. ¿Salir igual y descartarlos?"))return false;
 endRich();var o=O;O=null;
 endRich();document.removeEventListener("keydown",onKey);document.removeEventListener("dragover",onDragAt);multi=[];dragY=null;
 if(sec){sec.removeEventListener("pointerdown",onDown);sec.removeEventListener("pointermove",onMove);sec.removeEventListener("pointerup",onUp);sec.removeEventListener("pointercancel",onUp);sec.removeEventListener("click",onClick,true);sec.removeEventListener("dblclick",onDbl);sec.removeEventListener("dragstart",onDragStart);sec.removeEventListener("dragover",onDragOver);sec.removeEventListener("drop",onDrop);sec.removeEventListener("dragend",onDragEnd);sec.classList.remove("cv-preview")}
 var b=document.getElementById("adminbar");b.removeEventListener("input",onBarInput);b.removeEventListener("change",onBarChange);b.removeEventListener("click",onBarClick);b.className="adminbar";
 var pk=document.querySelector(".cv-pick");if(pk)pk.remove();
 sec=box=frame=guides=null;sel=selBand=null;editId=null;drag=null;
 document.body.classList.remove("editando");
 o.close();
 return true;
}
window.JRLienzo={start:start,stop:stop,active:function(){return !!O},page:function(){return O?O.page:""}};
})();
