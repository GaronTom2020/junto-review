/* Lienzo: editor en el lugar, al estilo de un programa de diseño. Se escribe sobre la misma página que ve el lector:
   se elige un elemento, se arrastra, se estira desde las manijas, se gira, se copia, se cambia su color o su texto, y
   todo se ve al instante. Lo carga app.js solo cuando el equipo pide «Editar esta página». Sin dependencias. */
(function(){
"use strict";
var O=null,cv=null,sel=null,hist=[],fut=[],last="",dirty=false,preview=false,box=null,frame=null,guides=null,clipb=null,editId=null,addOpen=false,drag=null,lastTap={id:"",t:0};
var DECOS=["arcos-marca","hebras-esquina-tinta","hebras-tinta","hebras-papel","hemiciclo-secretarias","sello-tinta","sello-papel","comillas-cuero","comillas-papel","icono-agenda-tinta","icono-analisis-tinta","icono-ciencia-politica-tinta","icono-contacto-tinta","icono-debate-tinta","icono-equipo-tinta","icono-inscripciones-tinta","icono-lecturas-tinta","icono-votacion-tinta"];
var COLS=["papel","papel2","salvia","musgo","nogal","cuero","lacre","ocre","mar"];
var CNAME={papel:"Papel",papel2:"Papel alto",salvia:"Salvia",musgo:"Musgo",nogal:"Nogal",cuero:"Cuero",lacre:"Lacre",ocre:"Ocre",mar:"Verde mar"};
function $(s,r){return (r||document).querySelector(s)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function clamp(v,a,b){return Math.min(b,Math.max(a,v))}
function round(v,d){var m=Math.pow(10,d||1);return Math.round(v*m)/m}
function snap(){return JSON.stringify(cv)}
function byIdItem(id){for(var i=0;i<cv.items.length;i++)if(cv.items[i].id===id)return cv.items[i];return null}
function cur(){return sel?byIdItem(sel):null}
function unit(){return box.getBoundingClientRect().width/100}
function uid(){return Math.random().toString(36).slice(2,8)}

/* ---------- historial ---------- */
function commit(){hist.push(last);if(hist.length>80)hist.shift();last=snap();fut=[];dirty=true;renderBar()}
function restore(s){cv=JSON.parse(s);if(sel&&!byIdItem(sel))sel=null;redraw();renderBar()}
function undo(){if(!hist.length)return;fut.push(last);last=hist.pop();dirty=true;restore(last)}
function redo(){if(!fut.length)return;hist.push(last);last=fut.pop();restore(last)}

/* ---------- dibujo ---------- */
function redraw(){
 var z=O.zone();if(!z)return;
 z.innerHTML=O.render(cv,true);
 box=$(".cv",z);box.classList.toggle("preview",preview);
 guides=document.createElement("div");guides.className="cv-guides";box.appendChild(guides);
 frame=document.createElement("div");frame.className="cv-sel";frame.hidden=true;
 frame.innerHTML=["nw","n","ne","e","se","s","sw","w"].map(function(h){return '<i data-h="'+h+'" class="h h-'+h+'"></i>'}).join("")+'<i data-h="rot" class="h h-rot" title="Girar"></i><b class="cv-deg" hidden></b>';
 box.appendChild(frame);
 if(!cv.items.length){var m=document.createElement("p");m.className="cv-vacio";m.textContent="Lienzo vacío. Usá «+ Agregar» para poner notas, imágenes, textos y formas.";box.appendChild(m)}
 if(O.hasAuto){var h=document.getElementById("secs");if(h)h.hidden=!cv.auto}
 syncFrame();
}
function itemEl(id){return box&&box.querySelector('.ci[data-id="'+id+'"]')}
function refresh(it){
 var el=itemEl(it.id),h=O.itemHTML(it,true);
 if(el){var t=document.createElement("div");t.innerHTML=h;var n=t.firstChild;if(n)el.replaceWith(n);else el.remove()}
 else if(h){box.insertBefore(htmlNode(h),guides)}
 box.style.setProperty("--H",O.height(cv.items,30));
 syncFrame();
}
function htmlNode(h){var t=document.createElement("div");t.innerHTML=h;return t.firstChild}
function syncFrame(){
 var it=cur();
 if(!frame)return;
 if(!it||preview){frame.hidden=true;return}
 frame.hidden=false;
 frame.style.cssText="--x:"+it.x+";--y:"+it.y+";--w:"+it.w+";--h:"+it.h+";--r:"+it.r+"deg";
 box.querySelectorAll(".ci.sel").forEach(function(e){e.classList.remove("sel")});
 var el=itemEl(it.id);if(el)el.classList.add("sel");
}
function select(id){
 if(sel===id)return;
 if(editId)endText();
 sel=id;box.querySelectorAll(".ci.sel").forEach(function(e){e.classList.remove("sel")});
 syncFrame();renderBar();
}

/* ---------- altas, copias y borrado ---------- */
function visibleY(){var r=box.getBoundingClientRect(),u=unit();return clamp((Math.max(0,(O.headroom||70)-r.top))/u,0,cv.items.length?9999:0)}
function add(kind){
 var d={id:uid(),k:kind,x:8,y:round(visibleY()+3+(cv.items.length%6)*4),r:0,o:1};
 if(kind==="nota"){var n=O.notes[0];d.w=46;d.h=42;d.nid=n?n.id:"";d.m="arriba";d.dek=false;d.x=27}
 else if(kind==="img"){d.w=50;d.h=34;d.url="";d.fit="cover";d.x=25}
 else if(kind==="txt"){d.w=70;d.h=14;d.tx="Escribí acá";d.fs=6;d.fw="400";d.ff="display";d.al="left";d.x=15}
 else if(kind==="lista"){d.w=70;d.h=38;d.t="Para leer";d.ids=O.notes.slice(0,4).map(function(n){return n.id});d.bg="papel2";d.x=15}
 else if(kind==="deco"){d.w=26;d.h=26;d.nm="arcos-marca";d.x=37}
 else{d.k="forma";d.w=44;d.h=22;d.bg="salvia";d.sh="rect";d.x=28}
 var it=O.norm({v:2,items:[d]}).items[0];
 cv.items.push(it);commit();refresh(it);select(it.id);
 var el=itemEl(it.id);if(el&&el.scrollIntoView&&!inView(el))el.scrollIntoView({block:"center",behavior:"smooth"});
}
function inView(el){var r=el.getBoundingClientRect();return r.top>60&&r.bottom<innerHeight-150}
function dup(){var it=cur();if(!it)return;var c=JSON.parse(JSON.stringify(it));c.id=uid();c.x=round(it.x+3);c.y=round(it.y+3);var n=O.norm({v:2,items:[c]}).items[0];cv.items.push(n);commit();refresh(n);select(n.id)}
function del(){var it=cur();if(!it)return;cv.items=cv.items.filter(function(x){return x!==it});sel=null;commit();var el=itemEl(it.id);if(el)el.remove();syncFrame();box.style.setProperty("--H",O.height(cv.items,30))}
function order(dir){
 var it=cur();if(!it)return;var a=cv.items,i=a.indexOf(it),j=dir==="front"?a.length-1:(dir==="back"?0:clamp(i+(dir==="up"?1:-1),0,a.length-1));
 if(i===j)return;a.splice(i,1);a.splice(j,0,it);commit();redrawKeep();
}
function redrawKeep(){redraw();syncFrame()}

/* ---------- puntero: mover, estirar, girar ---------- */
function ptr(e){var r=box.getBoundingClientRect();return {x:e.clientX,y:e.clientY,r:r}}
function onDown(e){
 if(preview||editId&&e.target.closest(".ci")&&e.target.closest(".ci").dataset.id===editId)return;
 if(e.button!=null&&e.button!==0&&e.pointerType==="mouse")return;
 var h=e.target.closest&&e.target.closest("[data-h]");
 if(h&&cur()){startDrag(e,h.dataset.h);return}
 var el=e.target.closest&&e.target.closest(".ci");
 if(!el){select(null);return}
 var id=el.dataset.id,it=byIdItem(id);if(!it)return;
 var now=Date.now(),dbl=lastTap.id===id&&now-lastTap.t<380;lastTap={id:id,t:now};
 select(id);
 if(dbl&&it.k==="txt"){startText(id);return}
 startDrag(e,"move");
}
function startDrag(e,mode){
 var it=cur();if(!it)return;
 e.preventDefault();
 var r=box.getBoundingClientRect(),u=r.width/100;
 drag={mode:mode,id:it.id,sx:e.clientX,sy:e.clientY,u:u,o:JSON.parse(JSON.stringify(it)),moved:false,pid:e.pointerId,cx:r.left+(it.x+it.w/2)*u,cy:r.top+(it.y+it.h/2)*u};
 try{box.setPointerCapture(e.pointerId)}catch(x){}
}
function guideLines(it,nx,ny,w,h,noSnap){
 var xs=[0,50,100],ys=[],gx=null,gy=null;
 cv.items.forEach(function(o){if(o===it)return;xs.push(o.x,o.x+o.w/2,o.x+o.w);ys.push(o.y,o.y+o.h/2,o.y+o.h)});
 ys.push(0);
 var thr=6/unit(),best=thr,dx=0,dy=0;
 [nx,nx+w/2,nx+w].forEach(function(c){xs.forEach(function(t){var d=t-c;if(Math.abs(d)<best){best=Math.abs(d);dx=d;gx=t}})});
 best=thr;
 [ny,ny+h/2,ny+h].forEach(function(c){ys.forEach(function(t){var d=t-c;if(Math.abs(d)<best){best=Math.abs(d);dy=d;gy=t}})});
 return noSnap?{dx:0,dy:0}:{dx:dx,dy:dy,gx:gx,gy:gy};
}
function showGuides(g){guides.innerHTML=(g&&g.gx!=null?'<i class="gv" style="left:'+g.gx+'%"></i>':'')+(g&&g.gy!=null?'<i class="gh" style="top:calc('+g.gy+'*1cqw)"></i>':'')}
function onMove(e){
 if(!drag||e.pointerId!==drag.pid)return;
 var it=byIdItem(drag.id);if(!it)return;
 var o=drag.o,dxp=e.clientX-drag.sx,dyp=e.clientY-drag.sy;
 if(!drag.moved&&Math.abs(dxp)+Math.abs(dyp)<3)return;
 drag.moved=true;
 var u=drag.u,dx=dxp/u,dy=dyp/u,mode=drag.mode;
 if(mode==="move"){
  var nx=o.x+dx,ny=Math.max(0,o.y+dy),g=guideLines(it,nx,ny,o.w,o.h,e.altKey);
  it.x=round(nx+g.dx,2);it.y=round(Math.max(0,ny+g.dy),2);showGuides(e.altKey?null:g);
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
 box.style.setProperty("--H",O.height(cv.items,30));
 syncFrame();
}
function onUp(e){
 if(!drag||e.pointerId!==drag.pid)return;
 var moved=drag.moved;drag=null;showGuides(null);var b=$(".cv-deg",frame);if(b)b.hidden=true;
 try{box.releasePointerCapture(e.pointerId)}catch(x){}
 if(moved)commit();
}

/* ---------- texto en el lugar ---------- */
function startText(id){
 var el=itemEl(id);if(!el)return;var t=$("[data-tx]",el);if(!t)return;
 editId=id;t.setAttribute("contenteditable","plaintext-only");if(t.contentEditable!=="plaintext-only")t.setAttribute("contenteditable","true");
 t.focus();var r=document.createRange();r.selectNodeContents(t);var s=getSelection();s.removeAllRanges();s.addRange(r);
 t.addEventListener("blur",endText,{once:true});
}
function endText(){
 if(!editId)return;var id=editId;editId=null;
 var it=byIdItem(id),el=itemEl(id),t=el&&$("[data-tx]",el);
 if(t){t.removeAttribute("contenteditable");var v=t.innerText.replace(/\u00a0/g," ").replace(/\n{3,}/g,"\n\n").trim();if(it&&v!==it.tx){it.tx=v.slice(0,2000);commit()}if(it)refresh(it)}
}

/* ---------- barra de herramientas (fija abajo: no se pierde al desplazarse) ---------- */
var NUM={fs:1,r:1,o:1,zm:1,fx:1,fy:1};
function rng(l,p,min,max,step,val,u){return '<label class="cb"><span>'+l+'</span><input type="range" data-p="'+p+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+val+'"><output>'+Math.round(val*(p==="o"?1:1))+(u||"")+'</output></label>'}
function sw(l,p,val,none){return '<span class="cb"><span>'+l+'</span><span class="sws" role="group" aria-label="'+l+'">'+(none?'<button type="button" class="sw none" data-p="'+p+'" data-v="" aria-pressed="'+(!val)+'" title="Sin color">–</button>':'')+COLS.map(function(c){return '<button type="button" class="sw" style="background:var(--'+c+')" data-p="'+p+'" data-v="'+c+'" aria-pressed="'+(val===c)+'" aria-label="'+CNAME[c]+'" title="'+CNAME[c]+'"></button>'}).join("")+'</span></span>'}
function seg(l,p,opts,val){return '<span class="cb"><span>'+l+'</span><span class="seg" role="group" aria-label="'+l+'">'+opts.map(function(o){return '<button type="button" data-p="'+p+'" data-v="'+o[0]+'" aria-pressed="'+(val===o[0])+'">'+o[1]+'</button>'}).join("")+'</span></span>'}
function selectH(l,p,opts,val){return '<label class="cb"><span>'+l+'</span><select data-p="'+p+'">'+opts.map(function(o){return '<option value="'+esc(o[0])+'"'+(o[0]===val?' selected':'')+'>'+esc(o[1])+'</option>'}).join("")+'</select></label>'}
function ctxHTML(it){
 var h='<button type="button" class="b" data-a="dup">Duplicar</button><button type="button" class="b" data-a="del">Borrar</button>';
 if(it.k==="nota"){
  h+=selectH("Nota","nid",O.notes.map(function(n){return [n.id,n.titulo.slice(0,60)]}),it.nid)+seg("Estilo","m",[["arriba","Imagen arriba"],["fondo","Imagen de fondo"],["texto","Solo texto"]],it.m)+
   '<label class="cb ck"><input type="checkbox" data-p="dek"'+(it.dek?' checked':'')+'> Resumen</label>'+rng("Letra","fs",2,8,.1,it.fs)+sw("Fondo","bg",it.bg,true)+sw("Letra","fg",it.fg,true);
 }else if(it.k==="img"){
  h+='<label class="b file">Subir imagen<input type="file" accept="image/*" data-a="file" hidden></label>'+
   '<label class="cb"><span>Enlace de la imagen</span><input type="url" data-p="url" value="'+esc(it.url)+'" placeholder="https://…"></label>'+
   seg("Ajuste","fit",[["cover","Rellenar"],["contain","Entera"]],it.fit)+rng("Zoom","zm",1,3,.05,it.zm,"×")+rng("Encuadre ↔","fx",0,100,1,it.fx,"%")+rng("Encuadre ↕","fy",0,100,1,it.fy,"%")+
   '<label class="cb"><span>Texto alternativo</span><input type="text" data-p="alt" value="'+esc(it.alt)+'" maxlength="160"></label>'+sw("Fondo","bg",it.bg,true);
 }else if(it.k==="txt"){
  h+='<button type="button" class="b" data-a="text">Editar texto</button>'+rng("Tamaño","fs",1.5,16,.1,it.fs)+seg("Peso","fw",[["400","Normal"],["700","Negrita"]],it.fw)+seg("Alinear","al",[["left","Izq."],["center","Centro"],["right","Der."]],it.al)+
   selectH("Letra","ff",[["display","Titular"],["text","Lectura"],["ui","Etiqueta"]],it.ff)+sw("Color","fg",it.fg,true)+sw("Fondo","bg",it.bg,true);
 }else if(it.k==="lista"){
  h+='<label class="cb"><span>Título</span><input type="text" data-p="t" value="'+esc(it.t)+'" maxlength="80"></label><button type="button" class="b" data-a="pick">Elegir notas ('+it.ids.length+')</button>'+rng("Letra","fs",2,8,.1,it.fs)+sw("Fondo","bg",it.bg,true)+sw("Letra","fg",it.fg,true);
 }else if(it.k==="deco"){
  h+=selectH("Adorno","nm",DECOS.map(function(d){return [d,d.replace(/-/g," ")]}),it.nm);
 }else{
  h+=seg("Forma","sh",[["rect","Rectángulo"],["circ","Círculo"]],it.sh)+'<button type="button" class="b" data-a="linea">Hacerla línea</button>'+sw("Relleno","bg",it.bg,true)+sw("Borde","bd",it.bd,true);
 }
 h+=rng("Giro","r",-180,180,1,it.r,"°")+rng("Opacidad","o",10,100,1,Math.round(it.o*100),"%")+
  '<button type="button" class="b" data-a="front">Al frente</button><button type="button" class="b" data-a="up">Subir un nivel</button><button type="button" class="b" data-a="down">Bajar un nivel</button><button type="button" class="b" data-a="back">Al fondo</button>';
 return h;
}
function renderBar(){
 var b=document.getElementById("adminbar");if(!b)return;
 var it=cur(),h='<div class="ab-row"><span class="lbl">Editando '+esc(O.title||"la página")+'</span><button type="button" class="btn btn-dark sm" data-a="save"'+(dirty?'':' data-clean="1"')+'>Guardar</button><button type="button" class="btn btn-line sm" data-a="add" aria-expanded="'+addOpen+'">+ Agregar</button>'+
  '<button type="button" class="btn btn-line sm" data-a="undo"'+(hist.length?'':' disabled')+'>Deshacer</button><button type="button" class="btn btn-line sm" data-a="redo"'+(fut.length?'':' disabled')+'>Rehacer</button>'+
  '<button type="button" class="btn btn-line sm" data-a="prev" aria-pressed="'+preview+'">'+(preview?'Seguir editando':'Vista previa')+'</button><button type="button" class="btn btn-line sm" data-a="exit">Salir</button></div>';
 if(addOpen)h+='<div class="ab-row ab-add">'+[["nota","Nota"],["img","Imagen"],["txt","Texto"],["lista","Lista de notas"],["deco","Adorno"],["forma","Forma"]].map(function(k){return '<button type="button" class="btn btn-line sm" data-add="'+k[0]+'">'+k[1]+'</button>'}).join("")+(O.hasAuto?'<label class="cb ck"><input type="checkbox" data-pg="auto"'+(cv.auto?' checked':'')+'> Mostrar también las secciones automáticas</label>':'')+'</div>';
 if(it&&!preview)h+='<div class="ab-row ab-ctx" data-for="'+it.id+'">'+ctxHTML(it)+'</div>';
 else if(!preview&&!addOpen&&cv.items.length)h+='<p class="ab-hint">Tocá un elemento para editarlo. Arrastrá para moverlo; las manijas lo estiran y la de arriba lo gira. Doble toque en un texto para escribir.</p>';
 b.className="adminbar lienzo-bar";b.hidden=false;b.innerHTML=h;
}
function setProp(p,v){
 var it=cur();if(!it)return;
 if(p==="o")v=clamp(+v/100,.1,1);else if(NUM[p])v=+v;
 else if(p==="dek")v=!!v;
 it[p]=v;
 if(p==="url"&&v&&!/^https:\/\/[^\s"'<>]+$/.test(v)){it.url="";return}
 refresh(it);
}
function onBarInput(e){
 var t=e.target;
 if(t.dataset&&t.dataset.p&&t.type==="range"){setProp(t.dataset.p,t.value);var o=t.nextElementSibling;if(o)o.textContent=Math.round(+t.value)+((o.textContent.match(/[×%°]$/)||[""])[0])}
}
function onBarChange(e){
 var t=e.target;if(!t||!t.dataset)return;
 if(t.dataset.pg==="auto"){cv.auto=t.checked;commit();var h=document.getElementById("secs");if(h)h.hidden=!cv.auto;return}
 if(t.dataset.a==="file"){upload(t.files&&t.files[0]);t.value="";return}
 if(!t.dataset.p)return;
 if(t.type==="checkbox")setProp(t.dataset.p,t.checked);
 else if(t.type!=="range")setProp(t.dataset.p,t.value);
 commit();
}
function onBarClick(e){
 var t=e.target.closest&&e.target.closest("button,[data-a]");if(!t)return;
 if(t.dataset.add){add(t.dataset.add);return}
 if(t.dataset.p&&t.dataset.v!==undefined){setProp(t.dataset.p,t.dataset.v);commit();return}
 var a=t.dataset.a;if(!a)return;
 if(a==="save")save(t);else if(a==="exit")stop(false);
 else if(a==="add"){addOpen=!addOpen;renderBar()}
 else if(a==="undo")undo();else if(a==="redo")redo();
 else if(a==="prev"){preview=!preview;if(preview)select(null);box.classList.toggle("preview",preview);syncFrame();renderBar()}
 else if(a==="dup")dup();else if(a==="del")del();
 else if(a==="front"||a==="back"||a==="up"||a==="down")order(a);
 else if(a==="text"){var it=cur();if(it)startText(it.id)}
 else if(a==="pick")pickNotes();
 else if(a==="linea"){var l=cur();if(l){l.h=.5;l.sh="rect";if(!l.bg)l.bg="nogal";refresh(l);commit()}}
}
function save(btn){
 btn.disabled=true;btn.textContent="Guardando…";
 var out=JSON.parse(JSON.stringify(cv));
 O.save(out).then(function(){dirty=false;last=snap();hist=[];fut=[];O.toast("Página guardada.");renderBar()},function(){O.toast("No se pudo guardar. Probá de nuevo.");btn.disabled=false;btn.textContent="Guardar"});
}

/* ---------- elegir notas de una lista ---------- */
function pickNotes(){
 var it=cur();if(!it||it.k!=="lista")return;
 var o=document.createElement("div");o.className="cv-pick";o.setAttribute("role","dialog");o.setAttribute("aria-modal","true");o.setAttribute("aria-label","Elegir notas");
 o.innerHTML='<div class="cv-pick-b"><p class="lbl">Notas de la lista, en el orden en que las marques</p><div class="cv-pick-l">'+O.notes.map(function(n){var i=it.ids.indexOf(n.id);return '<label class="check-row"><input type="checkbox" value="'+esc(n.id)+'"'+(i>=0?' checked':'')+'> '+esc(n.titulo)+'</label>'}).join("")+'</div><div class="ok-actions"><button type="button" class="btn btn-dark sm" data-ok>Listo</button><button type="button" class="btn btn-line sm" data-no>Cancelar</button></div></div>';
 document.body.appendChild(o);
 o.addEventListener("click",function(e){
  if(e.target.closest("[data-no]")||e.target===o){o.remove();return}
  if(e.target.closest("[data-ok]")){
   var keep=it.ids.filter(function(id){var c=o.querySelector('input[value="'+id+'"]');return c&&c.checked}),add=[].filter.call(o.querySelectorAll("input:checked"),function(c){return keep.indexOf(c.value)<0}).map(function(c){return c.value});
   it.ids=keep.concat(add);o.remove();refresh(it);commit();
  }
 });
}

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
 if(typing){if(editId&&e.key==="Escape"){e.preventDefault();endText()}return}
 var mod=e.ctrlKey||e.metaKey,it=cur(),k=e.key.toLowerCase();
 if(mod&&k==="z"){e.preventDefault();e.shiftKey?redo():undo();return}
 if(mod&&k==="y"){e.preventDefault();redo();return}
 if(mod&&k==="d"){e.preventDefault();dup();return}
 if(mod&&k==="c"&&it){clipb=JSON.parse(JSON.stringify(it));return}
 if(mod&&k==="v"&&clipb){e.preventDefault();var c=JSON.parse(JSON.stringify(clipb));c.id=uid();c.x+=3;c.y+=3;var n=O.norm({v:2,items:[c]}).items[0];cv.items.push(n);commit();refresh(n);select(n.id);return}
 if(!it)return;
 if(k==="delete"||k==="backspace"){e.preventDefault();del();return}
 if(k==="escape"){select(null);return}
 var st=e.shiftKey?2:.5,m={arrowleft:[-st,0],arrowright:[st,0],arrowup:[0,-st],arrowdown:[0,st]}[k];
 if(m){e.preventDefault();it.x=round(it.x+m[0],2);it.y=round(Math.max(0,it.y+m[1]),2);refresh(it);clearTimeout(onKey.t);onKey.t=setTimeout(commit,400)}
}

/* ---------- entrada y salida ---------- */
function start(o){
 if(O)return;
 O=o;cv=JSON.parse(JSON.stringify(o.cv));sel=null;hist=[];fut=[];dirty=false;preview=false;addOpen=!cv.items.length;last=snap();O.title=o.title;
 redraw();
 document.body.classList.add("editando");
 box.addEventListener("pointerdown",onDown);box.addEventListener("pointermove",onMove);box.addEventListener("pointerup",onUp);box.addEventListener("pointercancel",onUp);
 document.addEventListener("keydown",onKey);
 var b=document.getElementById("adminbar");b.addEventListener("input",onBarInput);b.addEventListener("change",onBarChange);b.addEventListener("click",onBarClick);
 renderBar();
 setTimeout(function(){var z=O&&O.zone();if(z&&z.scrollIntoView&&z.getBoundingClientRect().top>innerHeight*.7)z.scrollIntoView({block:"start",behavior:"smooth"})},60);
}
function stop(force){
 if(!O)return true;
 if(dirty&&!force&&!window.confirm("Hay cambios sin guardar. ¿Salir igual y descartarlos?"))return false;
 var o=O;O=null;
 document.removeEventListener("keydown",onKey);
 var b=document.getElementById("adminbar");b.removeEventListener("input",onBarInput);b.removeEventListener("change",onBarChange);b.removeEventListener("click",onBarClick);b.className="adminbar";
 var pk=document.querySelector(".cv-pick");if(pk)pk.remove();
 box=frame=guides=null;sel=null;editId=null;drag=null;
 document.body.classList.remove("editando");
 o.close();
 return true;
}
window.JRLienzo={start:start,stop:stop,active:function(){return !!O},page:function(){return O?O.page:""}};
})();
