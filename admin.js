/* Junto Review · panel del equipo (#admin). Solo funciona con backend y con un mail que esté en la tabla admins.
   Envíos (leer, cambiar estado, responder, publicar), notas publicadas (editar, despublicar) y números. */
(function(){
"use strict";
var JR=window.JR;
function $(s,r){return (r||document).querySelector(s)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
var LV=["","Abierto","Editado","Arbitrado"];
var ESTADOS={recibido:"Recibida",en_revision:"En revisión",devuelto:"Devuelta con comentarios",aceptado:"Aceptada",publicado:"Publicada",archivado:"Archivada"};
var S={tab:"envios",filtro:"",subs:[],notes:[],issues:[],suscr:[],cfg:null,sel:null,ed:null,iss:null,msg:"",err:"",hist:null};
function box(){return $("#admin-body")}
function fecha(t){try{return new Date(t).toLocaleDateString("es-AR",{day:"numeric",month:"short",year:"numeric"})}catch(e){return ""}}
function author(s){var a=s.submission_authors;return Array.isArray(a)?a[0]||{}:a||{}}
function slug(t){return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60)||"nota"}
function sure(t){return window.confirm(t)}
function fail(e){S.err=sqlHint(e)||"No se pudo completar. Probá de nuevo.";S.msg="";draw()}

function load(){
 S.err="";
 return Promise.all([JR.adminSubmissions(),JR.adminNotes(),JR.adminIssues(),JR.adminSubscribers().catch(function(){return null}),JR.adminSettings().catch(function(){return null})]).then(function(r){S.subs=r[0]||[];S.notes=r[1]||[];S.issues=r[2]||[];S.suscr=r[3]===null?null:r[3];if(r[4]===null)S.cfg=null;else{S.cfg={};r[4].forEach(function(x){S.cfg[x.key]=x.value})}}).catch(fail);
}
function mount(){
 $("#admin-mail").textContent=JR.user.email||"";
 S.tab="envios";S.sel=null;S.ed=null;S.iss=null;S.msg="";
 box().innerHTML='<p class="note">Cargando…</p>';
 load().then(draw);
}

/* ---------- vistas ---------- */
function tabsHTML(){
 return '<div class="atabs" role="group" aria-label="Secciones">'+[["envios","Envíos ("+S.subs.length+")"],["notas","Notas ("+S.notes.length+")"],["numeros","Números ("+S.issues.length+")"],["suscriptores","Suscriptores ("+(S.suscr?S.suscr.filter(function(x){return x.confirmado}).length:0)+")"],["ajustes","Ajustes"]].map(function(t){return '<button type="button" class="atab" data-tab="'+t[0]+'" aria-pressed="'+(S.tab===t[0])+'">'+t[1]+'</button>'}).join("")+'</div>';
}
function msgHTML(){return (S.err?'<p class="err" role="alert">'+esc(S.err)+'</p>':"")+(S.msg?'<p class="note ok-msg" role="status">'+esc(S.msg)+'</p>':"")}
function enviosHTML(){
 var counts={};S.subs.forEach(function(s){counts[s.estado]=(counts[s.estado]||0)+1});
 var chips='<div class="chips-row"><button class="chip" type="button" data-filtro="" aria-pressed="'+(S.filtro==="")+'">Todas '+S.subs.length+'</button>'+Object.keys(ESTADOS).map(function(k){return '<button class="chip" type="button" data-filtro="'+k+'" aria-pressed="'+(S.filtro===k)+'">'+ESTADOS[k]+' '+(counts[k]||0)+'</button>'}).join("")+'</div>';
 var list=S.subs.filter(function(s){return !S.filtro||s.estado===S.filtro});
 if(!list.length)return chips+'<p class="list-empty">No hay envíos en esta vista.</p>';
 return chips+'<ul class="adm-list">'+list.map(function(s){
  return '<li><button class="adm-row" type="button" data-sub="'+esc(s.id)+'"><span class="ar-t">'+esc(s.titulo)+'</span><span class="ar-m">'+esc(s.track)+' · '+esc(s.linea||s.tipo)+' · '+LV[s.nivel]+' · '+(s.modo==="anonimo"?"Anónimo":"Con nombre")+' · '+fecha(s.created_at)+'</span><span class="ar-s st-'+esc(s.estado)+'">'+esc(ESTADOS[s.estado]||s.estado)+'</span></button></li>';
 }).join("")+'</ul>';
}
function replyLink(s){
 var a=author(s),site=location.origin+location.pathname;
 var body=(a.nombre?"Hola "+a.nombre+":":"Hola:")+"\n\nRecibimos tu pieza «"+s.titulo+"». Tu número de seguimiento es "+s.track+".\n\nPodés ver en qué etapa está entrando a "+site+"#enviar, en «Consultar el estado», con ese número y este mail.\n\nEquipo editorial de Junto\nCírculo de Ciencias Políticas · UCEMA";
 return "https://mail.google.com/mail/?view=cm&fs=1&to="+encodeURIComponent(a.email||"")+"&su="+encodeURIComponent("Junto · Tu pieza · Seguimiento "+s.track)+"&body="+encodeURIComponent(body);
}
function detailHTML(s){
 var a=author(s);
 var texto=s.enlace?'<a href="'+esc(s.enlace)+'" target="_blank" rel="noopener">'+esc(s.enlace)+'</a>':(s.archivo?'<a id="a-file" href="#" target="_blank" rel="noopener">'+esc(s.archivo_nombre||"Archivo adjunto")+' (generando enlace…)</a>':"—");
 return '<button class="back" type="button" data-act="back">← Envíos</button>'+
 '<h2 class="adm-h">'+esc(s.titulo)+'</h2>'+msgHTML()+
 '<dl class="facts"><div><dt>Seguimiento</dt><dd>'+esc(s.track)+'</dd></div><div><dt>Tipo</dt><dd>'+esc(s.tipo)+' · '+esc(s.linea||"")+'</dd></div><div><dt>Sello pedido</dt><dd>'+LV[s.nivel]+'</dd></div>'+
 '<div><dt>Cómo figura</dt><dd>'+(s.modo==="anonimo"?"Anónimo (no mostrar el nombre en la nota)":"Con nombre")+'</dd></div>'+
 '<div><dt>Contacto (solo equipo)</dt><dd>'+(a.nombre?esc(a.nombre)+' · ':"")+esc(a.email||"")+'</dd></div>'+
 '<div><dt>Resumen</dt><dd>'+esc(s.resumen)+'</dd></div><div><dt>Texto</dt><dd>'+texto+'</dd></div><div><dt>Recibida</dt><dd>'+fecha(s.created_at)+'</dd></div></dl>'+
 '<div class="field"><label for="a-estado">Estado</label><select id="a-estado">'+Object.keys(ESTADOS).map(function(k){return '<option value="'+k+'"'+(k===s.estado?" selected":"")+'>'+ESTADOS[k]+'</option>'}).join("")+'</select></div>'+
 '<div class="field"><label for="a-notas">Notas internas (no las ve el autor)</label><textarea id="a-notas">'+esc(s.notas_internas||"")+'</textarea></div>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="button" data-act="save-sub">Guardar estado y notas</button><a class="btn btn-line" href="'+replyLink(s)+'" target="_blank" rel="noopener">Responder al autor</a><button class="btn btn-line" type="button" data-act="publish">Publicar como nota</button></div>'+
 '<h3 class="adm-h">Enviar un mail al autor</h3>'+
 '<p class="note">Sale desde la casilla del club y queda registrado acá abajo. Para: <b>'+esc(a.email||"")+'</b></p>'+
 '<div class="field"><label for="m-tpl">Plantilla</label><select id="m-tpl"><option value="">Escribir desde cero</option>'+Object.keys(TPL).map(function(k){return '<option value="'+k+'">'+TPL[k].n+'</option>'}).join("")+'</select></div>'+
 '<div class="field"><label for="m-asunto">Asunto</label><input id="m-asunto" type="text"></div>'+
 '<div class="field"><label for="m-cuerpo">Mensaje</label><textarea id="m-cuerpo" style="min-height:11rem"></textarea></div>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="button" data-act="send-mail">Enviar mail</button></div>'+
 '<div id="a-hist" class="hist" aria-live="polite"></div>'+
 '<h3 class="adm-h">Zona de riesgo</h3><div class="ok-actions"><button class="btn btn-danger" type="button" data-act="del-sub">Eliminar este envío</button></div>';
}
var TPL={
 recibida:{n:"Recibimos tu pieza",a:function(s,a){return "Junto · Recibimos tu pieza · Seguimiento "+s.track},c:function(s,a){return (a.nombre?"Hola "+a.nombre+":":"Hola:")+"\n\nRecibimos tu pieza «"+s.titulo+"». Tu número de seguimiento es "+s.track+".\n\nPodés ver en qué etapa está entrando a "+location.origin+location.pathname+"#enviar, en «Consultar el estado», con ese número y este mail.\n\nEquipo editorial de Junto\nCírculo de Ciencias Políticas · UCEMA"}},
 devuelta:{n:"Devolución con comentarios",a:function(s,a){return "Junto · Comentarios sobre tu pieza · "+s.track},c:function(s,a){return (a.nombre?"Hola "+a.nombre+":":"Hola:")+"\n\nLeímos «"+s.titulo+"» y te dejamos estos comentarios para que la ajustes:\n\n[COMENTARIOS]\n\nCuando la tengas, respondé a este mail con la nueva versión.\n\nEquipo editorial de Junto"}},
 aceptada:{n:"Pieza aceptada",a:function(s,a){return "Junto · Tu pieza fue aceptada · "+s.track},c:function(s,a){return (a.nombre?"Hola "+a.nombre+":":"Hola:")+"\n\n¡Buenas noticias! «"+s.titulo+"» fue aceptada y va a salir en el número [VOL./N.º].\n\nTe avisamos cuando esté publicada.\n\nEquipo editorial de Junto"}},
 publicada:{n:"Pieza publicada",a:function(s,a){return "Junto · Tu pieza ya está publicada · "+s.track},c:function(s,a){return (a.nombre?"Hola "+a.nombre+":":"Hola:")+"\n\n«"+s.titulo+"» ya está publicada: "+location.origin+location.pathname+"\n\n¡Gracias por escribir!\n\nEquipo editorial de Junto"}}
};
var ESTADO_MAIL={entregado:"Entregado al servicio de mails",sin_configurar:"No salió: falta configurar el servicio de mails",en_cola:"En cola"};
function histHTML(rows){
 if(rows===null)return "";
 if(rows==="off")return '<p class="note">El envío de mails desde el panel todavía no está instalado (Parte F de la guía). Mientras tanto, usá «Responder al autor».</p>';
 if(!rows.length)return '<p class="note">Todavía no se mandó ningún mail por este envío.</p>';
 return '<h4 class="hist-h">Mails enviados</h4><ul class="adm-list">'+rows.map(function(r){return '<li><div class="adm-row" style="cursor:default"><span class="ar-t">'+esc(r.asunto)+'</span><span class="ar-m">'+fecha(r.created_at)+' · por '+esc(r.enviado_por||"")+' · a '+esc(r.para)+'</span><span class="ar-s st-'+(r.estado==="entregado"?"publicado":"recibido")+'">'+esc(ESTADO_MAIL[r.estado]||r.estado)+'</span></div></li>'}).join("")+'</ul>';
}
function loadHist(){
 var s=S.sel;if(!s)return;
 JR.adminOutbox(s.id).then(function(r){S.hist=r}).catch(function(e){S.hist=(e&&(e.code==="42P01"||/outbox/.test(e.message||"")))?"off":null}).then(function(){var h=$("#a-hist");if(h&&S.sel&&S.sel.id===s.id)h.innerHTML=histHTML(S.hist)});
}
function subDocx(n){
 if(!n||!n.submission_id)return null;
 var sb=S.subs.filter(function(x){return x.id===n.submission_id})[0];
 return sb&&sb.archivo&&/\.docx$/i.test(sb.archivo)?sb:null;
}
function pubOrder(){
 return S.notes.filter(function(n){return n.publicada}).sort(function(a,b){
  var ao=a.orden==null?1e9:a.orden,bo=b.orden==null?1e9:b.orden;
  return ao-bo||(new Date(b.publicada_en||0)-new Date(a.publicada_en||0));
 });
}
function notasHTML(){
 var pub=pubOrder(),dr=S.notes.filter(function(n){return !n.publicada});
 function row(n,i,isPub){
  var pos=isPub?(i===0?"Portada":"N.º "+(i+1))+" · ":"";
  var ctl=isPub?'<div class="ord"><button class="btn btn-line sm" type="button" data-mv="up" data-id="'+esc(n.id)+'"'+(i===0?" disabled":"")+' aria-label="Subir «'+esc(n.titulo)+'»">Subir</button><button class="btn btn-line sm" type="button" data-mv="down" data-id="'+esc(n.id)+'"'+(i===pub.length-1?" disabled":"")+' aria-label="Bajar «'+esc(n.titulo)+'»">Bajar</button><button class="btn btn-line sm" type="button" data-mv="top" data-id="'+esc(n.id)+'"'+(i===0?" disabled":"")+' aria-label="Poner «'+esc(n.titulo)+'» en portada">Poner en portada</button></div>':"";
  return '<li><button class="adm-row" type="button" data-note="'+esc(n.id)+'"><span class="ar-t">'+esc(n.titulo)+'</span><span class="ar-m">'+pos+esc(n.linea)+' · '+LV[n.nivel]+' · '+esc(n.autor||"Anónimo")+(n.vol!=null?' · Vol. '+n.vol+' N.º '+n.numero:'')+'</span><span class="ar-s '+(n.publicada?"st-publicado":"st-recibido")+'">'+(n.publicada?"Publicada":"Borrador")+'</span></button>'+ctl+'</li>';
 }
 return '<div class="ok-actions"><button class="btn btn-dark" type="button" data-act="new-note">Nueva nota</button></div>'+
 (pub.length?'<h2 class="adm-h">En el sitio, en este orden</h2><p class="note">La primera es la nota de tapa de la portada y la que abre «Leer las últimas notas».</p><ul class="adm-list">'+pub.map(function(n,i){return row(n,i,true)}).join("")+'</ul>':"")+
 (dr.length?'<h2 class="adm-h">Borradores</h2><ul class="adm-list">'+dr.map(function(n,i){return row(n,i,false)}).join("")+'</ul>':"")+
 (S.notes.length?"":'<p class="list-empty">Todavía no hay notas. Publicá una desde un envío o creá una nueva.</p>');
}
function editorHTML(n){
 var isNew=!n._exists;
 var opts='<option value="">Sin número</option>'+S.issues.map(function(i){var v=i.vol+"-"+i.n;return '<option value="'+v+'"'+((n.vol===i.vol&&n.numero===i.n)?" selected":"")+'>Vol. '+i.vol+' · N.º '+i.n+' · '+esc(i.nombre)+'</option>'}).join("");
 return '<button class="back" type="button" data-act="back">← Notas</button><h2 class="adm-h">'+(isNew?"Nueva nota":"Editar nota")+'</h2>'+msgHTML()+
 '<div class="ed-grid"><form id="note-form" novalidate>'+
 '<div class="field"><label for="n-titulo">Título</label><input id="n-titulo" type="text" value="'+esc(n.titulo)+'"></div>'+
 '<div class="field"><label for="n-id">Dirección de la nota (id)</label><input id="n-id" type="text" value="'+esc(n.id)+'"'+(isNew?"":" readonly")+'><p class="count" style="text-align:left">Queda como #nota-<i>id</i>. No se puede cambiar después.</p></div>'+
 '<div class="field"><label for="n-linea">Línea</label><select id="n-linea"><option'+(n.linea==="Periodismo"?" selected":"")+'>Periodismo</option><option'+(n.linea==="Académico"?" selected":"")+'>Académico</option></select></div>'+
 '<div class="field"><label for="n-nivel">Sello</label><select id="n-nivel">'+[1,2,3].map(function(k){return '<option value="'+k+'"'+(+n.nivel===k?" selected":"")+'>'+LV[k]+'</option>'}).join("")+'</select></div>'+
 '<div class="field"><label for="n-autor">Autor/a (vacío = Anónimo)</label><input id="n-autor" type="text" value="'+esc(n.autor||"")+'"></div>'+
 '<div class="field"><label for="n-tags">Temas, separados por coma</label><input id="n-tags" type="text" value="'+esc((n.tags||[]).join(", "))+'"></div>'+
 '<div class="field"><label for="n-min">Minutos de lectura</label><input id="n-min" type="text" inputmode="numeric" value="'+esc(n.min||"")+'"></div>'+
 '<div class="field"><label for="n-resumen">Resumen</label><textarea id="n-resumen">'+esc(n.resumen||"")+'</textarea></div>'+
 '<div class="field"><label for="n-portada">Imagen de portada (enlace https, opcional)</label><input id="n-portada" type="text" inputmode="url" value="'+esc(n.portada_img||"")+'"><div class="ok-actions" style="margin-top:var(--s2)"><button class="btn btn-line sm" type="button" data-act="img-cover">Subir imagen de portada</button></div></div>'+
 '<div class="field"><label for="n-cuerpo">Texto</label><div class="ok-actions fmtbar" role="group" aria-label="Formato" style="margin:0 0 var(--s2)"><button class="btn btn-line sm" type="button" data-fmt="b" aria-label="Negrita"><b>N</b></button><button class="btn btn-line sm" type="button" data-fmt="i" aria-label="Cursiva"><i>C</i></button><button class="btn btn-line sm" type="button" data-fmt="u" aria-label="Subrayado"><u>S</u></button><button class="btn btn-line sm" type="button" data-fmt="s" aria-label="Tachado"><s>T</s></button><button class="btn btn-line sm" type="button" data-fmt="a">Enlace</button><button class="btn btn-line sm" type="button" data-fmt="h">Intertítulo</button><button class="btn btn-line sm" type="button" data-fmt="q">Cita</button><button class="btn btn-line sm" type="button" data-fmt="l">Lista</button></div><div class="ok-actions" style="margin:0 0 var(--s2)"><button class="btn btn-line sm" type="button" data-act="img-body">Insertar imagen</button><button class="btn btn-line sm" type="button" data-act="video">Insertar video</button><button class="btn btn-line sm" type="button" data-act="tuit">Insertar tuit</button><button class="btn btn-line sm" type="button" data-act="docx">Importar desde Word</button>'+(subDocx(n)?'<button class="btn btn-line sm" type="button" data-act="import-sub">Importar el Word del envío</button>':'')+'</div><textarea id="n-cuerpo" style="min-height:18rem">'+esc(n.cuerpo||"")+'</textarea><p class="count" style="text-align:left">Párrafos separados por una línea en blanco. Dentro del texto: <code>**negrita**</code>, <code>*cursiva*</code>, <code>++subrayado++</code>, <code>~~tachado~~</code> y <code>[texto](https://enlace)</code>. Al principio de un párrafo: «## » intertítulo, «&gt; » cita destacada, «- » lista. Aparte: <code>![pie de foto](https://…)</code> una imagen , <code>@video https://…</code> un video de YouTube o Vimeo y <code>@tuit https://x.com/…/status/…</code> un tuit. Atajos: Ctrl+B, Ctrl+I, Ctrl+U, Ctrl+K.</p><p class="note" id="img-msg" role="status"></p><input id="img-file" type="file" accept="image/*" hidden><input id="docx-file" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden></div>'+
 '<div class="field"><label for="n-num">Número</label><select id="n-num">'+opts+'</select></div>'+
 '<label class="check-row"><input id="n-pub" type="checkbox"'+(n.publicada?" checked":"")+'> Publicada (visible para todos)</label>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="submit">Guardar</button>'+(isNew?'':'<button class="btn btn-danger" type="button" data-act="del-note">Eliminar nota</button>')+'<button class="btn btn-line only-m" type="button" data-act="toggle-prev">Ver vista previa</button></div></form>'+
 '<aside class="ed-prev" id="ed-prev" aria-label="Vista previa"><p class="lbl">Vista previa</p><div id="prev-body"></div></aside></div>';
}
function numerosHTML(){
 var i=S.iss||{vol:"",anio:new Date().getFullYear(),n:"",nombre:"",fecha:"",pdf:""};
 return (S.issues.length?'<ul class="adm-list">'+S.issues.map(function(x){return '<li><button class="adm-row" type="button" data-iss="'+x.vol+'-'+x.n+'"><span class="ar-t">Vol. '+x.vol+' · N.º '+x.n+' · '+esc(x.nombre)+'</span><span class="ar-m">'+x.anio+(x.fecha?' · '+esc(x.fecha):'')+'</span></button></li>'}).join("")+'</ul>':'<p class="list-empty">Todavía no hay números.</p>')+
 msgHTML()+'<h2 class="adm-h">'+(S.iss&&S.iss._exists?"Editar número":"Agregar número")+'</h2><form id="iss-form" novalidate>'+
 [["vol","Volumen","i-vol"],["n","Número","i-n"],["anio","Año","i-anio"],["nombre","Nombre","i-nombre"],["fecha","Fecha (texto)","i-fecha"],["pdf","Enlace al PDF (opcional)","i-pdf"]].map(function(f){return '<div class="field"><label for="'+f[2]+'">'+f[1]+'</label><input id="'+f[2]+'" type="text" value="'+esc(i[f[0]]==null?"":i[f[0]])+'"'+((S.iss&&S.iss._exists&&(f[0]==="vol"||f[0]==="n"))?" readonly":"")+'></div>'}).join("")+
 '<fieldset class="pick"><legend>Notas de este número</legend>'+(S.notes.length?S.notes.map(function(x){var inThis=S.iss&&S.iss._exists&&x.vol===S.iss.vol&&x.numero===S.iss.n,other=x.vol!=null&&!inThis;return '<label class="check-row"><input type="checkbox" data-nn="'+esc(x.id)+'"'+(inThis?" checked":"")+'> '+esc(x.titulo)+(other?' <span class="note" style="display:inline">(hoy en Vol. '+x.vol+' N.º '+x.numero+')</span>':'')+(x.publicada?'':' <span class="note" style="display:inline">(borrador)</span>')+'</label>'}).join(""):'<p class="note">Todavía no hay notas para sumar.</p>')+'</fieldset>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="submit">Guardar número</button>'+(S.iss?'<button class="btn btn-line" type="button" data-act="iss-new">Cancelar</button>':'')+(S.iss&&S.iss._exists?'<button class="btn btn-danger" type="button" data-act="del-iss">Eliminar número</button>':'')+'</div></form>'+(S.iss&&S.iss._exists?avisoHTML(S.iss):'');
}
function ajustesHTML(){
 if(S.cfg===null)return '<p class="note">Los ajustes todavía no están instalados: corré <code>supabase/v9-muestra.sql</code> en el SQL Editor de Supabase.</p>';
 var on=S.cfg.muestra!=="off";
 return '<h2 class="adm-h">Modo de muestra</h2>'+
 '<p class="note">Ahora está <b>'+(on?"encendido":"apagado")+'</b>.</p>'+
 '<p class="note">'+(on?'Encendido: si todavía no hay notas publicadas se ven las de ejemplo, y los textos entre corchetes (fechas, ISSN, nombres, plazos) aparecen como recordatorio.':'Apagado: el sitio muestra solo lo que está publicado. Los textos entre corchetes y los bloques de ejemplo se ocultan, y la cita bibliográfica no se muestra hasta que se decida el nombre de la revista. Si no hay notas, la portada lo dice.')+'</p>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="button" data-act="toggle-muestra">'+(on?"Apagar el modo de muestra":"Encender el modo de muestra")+'</button></div>'+
 '<p class="note">El cambio lo ve todo el mundo al recargar la página.</p>'+biosHTML();
}
function biosHTML(){
 var names=[];S.notes.forEach(function(n){if(n.autor&&!/^\[/.test(n.autor)&&names.indexOf(n.autor)<0)names.push(n.autor)});
 if(!names.length)return "";
 return '<h2 class="adm-h">Biografías de autores</h2><p class="note">Aparecen en la página de cada autor/a. Dejalo vacío si no querés biografía.</p>'+names.map(function(nm,i){
  return '<div class="field"><label for="bio-'+i+'">'+esc(nm)+'</label><textarea id="bio-'+i+'" data-biof="'+esc(nm)+'" maxlength="600" style="min-height:5rem">'+esc((S.cfg&&S.cfg["bio:"+nm])||"")+'</textarea><div class="ok-actions" style="margin-top:var(--s2)"><button class="btn btn-line sm" type="button" data-bio="'+esc(nm)+'" data-i="'+i+'">Guardar biografía</button></div></div>';
 }).join("");
}
function avisoHTML(i){
 var site=location.origin+location.pathname;
 var ok=S.suscr?S.suscr.filter(function(x){return x.confirmado}).length:0;
 if(S.suscr===null)return '<h3 class="adm-h">Avisar a los suscriptores</h3><p class="note">Las suscripciones todavía no están instaladas (corré <code>supabase/schema.sql</code>).</p>';
 return '<h3 class="adm-h">Avisar a los suscriptores</h3>'+
 '<p class="note">Manda un mail personal a cada suscriptor confirmado ('+ok+'), con su enlace propio para darse de baja. Sale desde la casilla del club. Gmail permite unos 100 mails por día: si hay más, se mandan de a 80 y al volver a tocar el botón siguen con quienes faltan (el panel recuerda a quién ya le llegó).</p>'+
 '<div class="field"><label for="av-asunto">Asunto</label><input id="av-asunto" type="text" value="'+esc("Junto · Ya salió «"+i.nombre+"»")+'"></div>'+
 '<div class="field"><label for="av-cuerpo">Mensaje (al final se agrega el enlace para darse de baja)</label><textarea id="av-cuerpo" style="min-height:8rem">'+esc("Salió el número «"+i.nombre+"» (Vol. "+i.vol+" · N.º "+i.n+").\n\nLeelo acá: "+site+"#numero-"+i.vol+"-"+i.n+"\n\nEquipo editorial de Junto\nCírculo de Ciencias Políticas · UCEMA")+'</textarea></div>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="button" data-act="aviso-subs">Avisar a los suscriptores</button></div>'+
 '<p class="note" id="av-msg" role="status"></p>';
}
function suscriptoresHTML(){
 if(S.suscr===null)return '<p class="note">Las suscripciones todavía no están instaladas: volvé a correr <code>supabase/schema.sql</code> en Supabase.</p>';
 var ok=S.suscr.filter(function(x){return x.confirmado}),pend=S.suscr.length-ok.length;
 return '<p class="note">'+ok.length+' confirmados · '+pend+' pendientes de confirmar. Solo los confirmados aceptaron recibir mails.</p>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="button" data-act="copy-subs">Copiar mails confirmados</button><button class="btn btn-line" type="button" data-act="csv-subs">Descargar CSV</button></div>'+
 '<p class="note">Para avisar de un número nuevo: pegá los mails copiados en «CCO» de un mail desde la casilla del club (Gmail permite unos 500 por día). Gmail no deja personalizar la baja: pedí que respondan «baja» y borralos acá.</p>'+
 '<p class="note" id="subs-msg" role="status"></p>'+
 (S.suscr.length?'<ul class="adm-list">'+S.suscr.map(function(x){return '<li><div class="adm-row" style="cursor:default"><span class="ar-t">'+esc(x.email)+'</span><span class="ar-m">'+fecha(x.created_at)+'</span><span class="ar-s st-'+(x.confirmado?"publicado":"recibido")+'">'+(x.confirmado?"Confirmado":"Pendiente")+'</span></div><button class="btn btn-danger" type="button" style="min-height:2.25rem;margin:0 0 var(--s3)" data-delsub="'+esc(x.email)+'">Eliminar</button></li>'}).join("")+'</ul>':'<p class="list-empty">Todavía no hay suscriptores.</p>');
}
function draw(){
 var b=box();if(!b)return;
 if(S.tab==="notas"&&S.ed)syncEd();
 var h="";
 if(S.tab==="envios"&&S.sel){h=detailHTML(S.sel)}
 else if(S.tab==="notas"&&S.ed){h=editorHTML(S.ed)}
 else{h=tabsHTML()+(S.tab==="envios"?msgHTML()+enviosHTML():S.tab==="notas"?msgHTML()+notasHTML():S.tab==="suscriptores"?msgHTML()+suscriptoresHTML():S.tab==="ajustes"?msgHTML()+ajustesHTML():numerosHTML())}
 b.innerHTML=h;
 if(S.tab==="notas"&&S.ed)updatePrev();
 if(S.tab==="envios"&&S.sel){$("#a-hist").innerHTML=histHTML(S.hist);if(S.hist===null||S.hist===undefined)loadHist()}
 if(S.tab==="envios"&&S.sel&&S.sel.archivo&&!S.sel.enlace){
  var id=S.sel.id;JR.adminFileUrl(S.sel.archivo).then(function(u){var a=$("#a-file");if(a&&S.sel&&S.sel.id===id){a.href=u;a.textContent=S.sel.archivo_nombre||"Archivo adjunto"}}).catch(function(){var a=$("#a-file");if(a)a.textContent="No se pudo generar el enlace al archivo"});
 }
}

/* ---------- acciones ---------- */
function say(t){S.msg=t;S.err="";draw();window.scrollTo(0,0)}
function parseIssue(v){var p=String(v).split("-");return p.length===2?{vol:+p[0],numero:+p[1]}:{vol:null,numero:null}}
function noteFromForm(){
 var num=parseIssue($("#n-num").value),body=$("#n-cuerpo").value,words=body.trim()?body.trim().split(/\s+/).length:0;
 var mins=parseInt($("#n-min").value,10)||Math.max(1,Math.ceil(words/200));
 return {id:$("#n-id").value.trim()||slug($("#n-titulo").value),linea:$("#n-linea").value,nivel:+$("#n-nivel").value,titulo:$("#n-titulo").value.trim(),
  autor:$("#n-autor").value.trim()||null,tags:$("#n-tags").value.split(",").map(function(t){return t.trim()}).filter(Boolean),min:mins,
  resumen:$("#n-resumen").value.trim(),cuerpo:body.replace(/\r/g,""),vol:num.vol,numero:num.numero,publicada:$("#n-pub").checked,submission_id:S.ed&&S.ed.submission_id||null,portada_img:($("#n-portada").value.trim()||null),orden:S.ed?S.ed.orden:undefined};
}
function syncEd(){if(S.ed&&$("#note-form")){var keep=S.ed,v=noteFromForm();S.ed=Object.assign({},keep,v,{_exists:keep._exists})}}
function frontOrder(){var os=S.notes.map(function(n){return n.orden}).filter(function(o){return o!=null});return os.length?Math.min.apply(null,os)-10:0}
var prevT=0;
function updatePrev(){
 clearTimeout(prevT);prevT=setTimeout(function(){
  var b=$("#prev-body");if(!b||!$("#note-form")||!window.JRPreview)return;
  var n=noteFromForm();b.innerHTML=window.JRPreview({titulo:n.titulo||"Sin título",linea:n.linea,nivel:n.nivel,autor:n.autor,tags:n.tags,min:n.min,resumen:n.resumen,cuerpo:n.cuerpo,img:n.portada_img});
 },120);
}
/* Achica sin degradar: lado largo hasta 2400 px (alcanza para pantallas de alta densidad), WebP si el navegador lo sabe (si no, JPG),
   calidad alta y nunca agranda una imagen chica. Si pesa más de 1,8 MB baja la calidad de a poco y, si hace falta, el tamaño. */
function compress(file){return new Promise(function(res,rej){
 var img=new Image,u=URL.createObjectURL(file);
 img.onload=function(){
  URL.revokeObjectURL(u);
  var sw=img.naturalWidth,sh=img.naturalHeight,k=Math.min(1,2400/Math.max(sw,sh)),q=.88,tries=0;
  function once(){
   var c=document.createElement("canvas");c.width=Math.max(1,Math.round(sw*k));c.height=Math.max(1,Math.round(sh*k));
   var x=c.getContext("2d");x.imageSmoothingQuality="high";x.drawImage(img,0,0,c.width,c.height);
   c.toBlob(function(bl){
    if(!bl)return rej(new Error("No se pudo procesar la imagen."));
    if(bl.type!=="image/webp"&&bl.type!=="image/jpeg"){ /* el navegador no sabe WebP: JPG con fondo blanco */
     var c2=document.createElement("canvas");c2.width=c.width;c2.height=c.height;var x2=c2.getContext("2d");x2.fillStyle="#fff";x2.fillRect(0,0,c2.width,c2.height);x2.drawImage(c,0,0);
     return c2.toBlob(function(b2){b2?fin(b2,c):rej(new Error("No se pudo procesar la imagen."))},"image/jpeg",q);
    }
    fin(bl,c);
   },"image/webp",q);
  }
  function fin(bl,c){
   if(bl.size>1800*1024&&tries<5){tries++;if(q>.7)q-=.06;else k*=.85;return once()}
   res({blob:bl,w:c.width,h:c.height,srcW:sw,srcH:sh});
  }
  once();
 };
 img.onerror=function(){URL.revokeObjectURL(u);rej(new Error("Ese archivo no parece una imagen."))};
 img.src=u;
})}
function wrapSel(ta,k){
 var a=ta.selectionStart,b=ta.selectionEnd,v=ta.value,sel=v.slice(a,b),pre="",post="",txt=sel;
 var inl={b:["**","**"],i:["*","*"],u:["++","++"],s:["~~","~~"]};
 if(inl[k]){pre=inl[k][0];post=inl[k][1];if(!sel){txt="texto"}}
 else if(k==="a"){
  var url=(window.prompt("Pegá el enlace (https://…):")||"").trim();if(!url)return;
  if(!/^(https?:\/\/|mailto:)/.test(url)){var m=$("#img-msg");if(m)m.textContent="El enlace tiene que empezar con https:// o mailto:";return}
  if(!sel){txt=(window.prompt("Texto del enlace:")||"").trim();if(!txt)return}
  pre="[";post="]("+url+")";
 }else{ /* formatos de línea: se aplican al principio de cada línea elegida */
  var mark={h:"## ",q:"> ",l:"- "}[k];if(!mark)return;
  var ls=a-(v.lastIndexOf("\n",a-1)+1),from=a-ls,lines=v.slice(from,b).split("\n").map(function(l){return l.replace(/^(## |> |- )/,"")});
  var out=(k==="l"?lines.map(function(l){return mark+l}).join("\n"):mark+lines.join(" "));
  ta.value=v.slice(0,from)+out+v.slice(b);ta.focus();ta.selectionStart=from;ta.selectionEnd=from+out.length;updatePrev();return;
 }
 ta.value=v.slice(0,a)+pre+txt+post+v.slice(b);ta.focus();ta.selectionStart=a+pre.length;ta.selectionEnd=a+pre.length+txt.length;updatePrev();
}
/* ---------- Importar un Word (.docx) como texto de la nota ----------
   Usa mammoth.js (assets/vendor, solo se carga acá). Convierte títulos, negrita, cursiva, subrayado, enlaces, listas, citas e imágenes
   al formato de la nota; las imágenes se achican y se suben igual que las del editor. */
var mammothP=null;
function loadMammoth(){
 if(window.mammoth)return Promise.resolve(window.mammoth);
 if(mammothP)return mammothP;
 mammothP=new Promise(function(res,rej){
  var s=document.createElement("script");s.src="assets/vendor/mammoth.browser.min.js";
  s.onload=function(){window.mammoth?res(window.mammoth):rej(new Error("No se pudo cargar el lector de Word."))};
  s.onerror=function(){rej(new Error("No se pudo cargar el lector de Word."))};
  document.head.appendChild(s);
 });
 mammothP.catch(function(){mammothP=null});
 return mammothP;
}
function mdWrap(s,m){var lead=s.match(/^\s*/)[0],trail=s.match(/\s*$/)[0],core=s.trim();return core?lead+m+core+m+trail:s}
function mdInline(n){
 if(n.nodeType===3)return n.nodeValue.replace(/\s+/g," ");
 if(n.nodeType!==1)return "";
 var t=n.tagName.toLowerCase();
 if(t==="img")return "\u0001IMG:"+(n.getAttribute("src")||"")+"\u0001";
 if(t==="br")return " ";
 var inner=[].map.call(n.childNodes,mdInline).join("");
 if(t==="strong"||t==="b")return mdWrap(inner,"**");
 if(t==="em"||t==="i")return mdWrap(inner,"*");
 if(t==="u")return mdWrap(inner,"++");
 if(t==="s"||t==="strike")return mdWrap(inner,"~~");
 if(t==="a"){var h=n.getAttribute("href")||"";return /^(https?:\/\/|mailto:)/.test(h)&&inner.trim()?"["+inner.trim()+"]("+h+")":inner}
 return inner;
}
function ownText(li){var c=li.cloneNode(true);[].forEach.call(c.querySelectorAll("ul,ol"),function(x){x.remove()});return mdInline(c).replace(/\s+/g," ").trim()}
/* devuelve {titulo, blocks:[texto | {img:src}]} */
function htmlToBlocks(html){
 var d=new DOMParser().parseFromString("<body>"+html+"</body>","text/html"),out=[],titulo="";
 function pushText(s){
  s=String(s).replace(/\s+/g," ").trim();if(!s)return;
  s.split(/\u0001IMG:([^\u0001]*)\u0001/).forEach(function(part,i){
   if(i%2===1){if(part)out.push({img:part})}else{part=part.trim();if(part)out.push(part)}
  });
 }
 [].forEach.call(d.body.children,function(el,idx){
  var t=el.tagName.toLowerCase();
  if(/^h[1-6]$/.test(t)){
   var x=mdInline(el).replace(/\*\*|\+\+|~~/g,"").replace(/\s+/g," ").trim();if(!x)return;
   if(!titulo&&!out.length&&(t==="h1"))titulo=x.replace(/\*/g,"");else out.push("## "+x);
  }else if(t==="ul"||t==="ol"){
   var items=[].map.call(el.querySelectorAll("li"),ownText).filter(Boolean);
   if(items.length)out.push(items.map(function(x,i){return t==="ol"?(i+1)+". "+x:"- "+x}).join("\n"));
  }else if(t==="blockquote"){
   var q=mdInline(el).replace(/\s+/g," ").trim();if(q)out.push("> "+q);
  }else if(t==="table"){
   [].forEach.call(el.querySelectorAll("tr"),function(tr){pushText([].map.call(tr.children,function(c){return mdInline(c).trim()}).filter(Boolean).join(" · "))});
  }else{pushText(mdInline(el))}
 });
 return {titulo:titulo,blocks:out};
}
function b64Blob(b64,type){var bin=atob(b64),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:type||"image/png"})}
function importDocx(buf,say){
 var imgs=[];
 return loadMammoth().then(function(M){
  say("Leyendo el Word…");
  return M.convertToHtml({arrayBuffer:buf},{
   styleMap:["u => u","strike => s","p[style-name='Title'] => h1:fresh","p[style-name='Título'] => h1:fresh","p[style-name='Quote'] => blockquote:fresh","p[style-name='Cita'] => blockquote:fresh","p[style-name='Intense Quote'] => blockquote:fresh","p[style-name='Subtitle'] => h2:fresh"],
   convertImage:M.images.imgElement(function(im){return im.read("base64").then(function(b){var id="jr-img-"+imgs.length;imgs.push({id:id,b:b,ct:im.contentType});return {src:id}})})
  });
 }).then(function(r){
  var res=htmlToBlocks(r.value),urls={},skipped=0,chain=Promise.resolve();
  imgs.forEach(function(im,i){
   chain=chain.then(function(){say("Subiendo imagen "+(i+1)+" de "+imgs.length+"…");return compress(b64Blob(im.b,im.ct))}).then(function(o){return JR.uploadImage(o.blob)}).then(function(u){urls[im.id]=u},function(){skipped++});
  });
  return chain.then(function(){
   var body=res.blocks.map(function(b){
    if(typeof b==="string")return b;
    return urls[b.img]?"![]("+urls[b.img]+")":"";
   }).filter(Boolean).join("\n\n");
   return {titulo:res.titulo,cuerpo:body,imgs:imgs.length-skipped,skipped:skipped,avisos:(r.messages||[]).length};
  });
 });
}
function insertAtCursor(ta,txt){var p=ta.selectionStart==null?ta.value.length:ta.selectionStart;ta.value=ta.value.slice(0,p)+txt+ta.value.slice(ta.selectionEnd==null?p:ta.selectionEnd);ta.focus();ta.selectionStart=ta.selectionEnd=p+txt.length}
function sqlHint(e){var m=(e&&e.message)||"";return /portada_img|orden|imagenes|bucket/i.test(m)?"Falta instalar lo nuevo en Supabase: corré supabase/v7-imagenes-orden.sql en el SQL Editor y probá de nuevo.":m}
function uniqueId(base){var id=base,k=2;while(S.notes.some(function(n){return n.id===id}))id=base+"-"+k++;return id}
document.addEventListener("click",function(e){
 var b=box();if(!b||!b.contains(e.target))return;
 var t=e.target.closest("button,a");if(!t)return;
 if(t.dataset.delsub){if(!sure("¿Eliminar a "+t.dataset.delsub+" de la lista?"))return;JR.adminDeleteSubscriber(t.dataset.delsub).then(function(){return load()}).then(function(){say("Suscriptor eliminado.")}).catch(fail);return}
 if(t.dataset.act==="copy-subs"||t.dataset.act==="csv-subs"){
  var okm=(S.suscr||[]).filter(function(x){return x.confirmado}).map(function(x){return x.email});
  var mm=$("#subs-msg");
  if(!okm.length){mm.textContent="No hay suscriptores confirmados.";return}
  if(t.dataset.act==="csv-subs"){var bl=new Blob(["email,confirmado,fecha\n"+(S.suscr||[]).map(function(x){return x.email+","+x.confirmado+","+x.created_at}).join("\n")],{type:"text/csv"}),u=URL.createObjectURL(bl),an=document.createElement("a");an.href=u;an.download="suscriptores.csv";document.body.appendChild(an);an.click();an.remove();setTimeout(function(){URL.revokeObjectURL(u)},1000);mm.textContent="Descargado.";return}
  var txt=okm.join(", ");
  (navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(function(){mm.textContent=okm.length+" mails copiados."},function(){mm.textContent="Tu navegador no dejó copiar solo: copiá los mails de la ventana que se abrió.";window.prompt("Copiá los mails:",txt)});return}
 if(t.dataset.tab){S.tab=t.dataset.tab;S.sel=null;S.ed=null;S.iss=null;S.msg="";S.err="";draw();return}
 if(t.dataset.filtro!==undefined&&t.classList.contains("chip")){S.filtro=t.dataset.filtro;draw();return}
 if(t.dataset.sub){S.hist=null;S.sel=S.subs.filter(function(s){return s.id===t.dataset.sub})[0]||null;S.msg="";S.err="";draw();window.scrollTo(0,0);return}
 if(t.dataset.note){var n=S.notes.filter(function(x){return x.id===t.dataset.note})[0];if(n){S.ed=Object.assign({_exists:true},n);S.msg="";S.err="";draw();window.scrollTo(0,0)}return}
 if(t.dataset.iss){var p=parseIssue(t.dataset.iss),i=S.issues.filter(function(x){return x.vol===p.vol&&x.n===p.numero})[0];if(i){S.iss=Object.assign({_exists:true},i);S.msg="";draw()}return}
 if(t.dataset.mv){
  var ids=pubOrder().map(function(n){return n.id}),ix=ids.indexOf(t.dataset.id);if(ix<0)return;
  var it=ids.splice(ix,1)[0];
  if(t.dataset.mv==="up")ids.splice(Math.max(0,ix-1),0,it);else if(t.dataset.mv==="down")ids.splice(ix+1,0,it);else ids.unshift(it);
  t.disabled=true;JR.adminReorder(ids).then(function(){return load()}).then(function(){S.msg=t.dataset.mv==="top"?"Ahora es la nota de tapa.":"Orden actualizado.";draw()}).catch(fail);return}
 if(t.dataset.bio){
  var bt=$("#bio-"+t.dataset.i);if(!bt)return;
  JR.adminSetting("bio:"+t.dataset.bio,bt.value.trim()).then(function(){return load()}).then(function(){say("Biografía guardada.")}).catch(fail);return}
 if(t.dataset.fmt){wrapSel($("#n-cuerpo"),t.dataset.fmt);return}
 var act=t.dataset.act;if(!act)return;
 if(act==="aviso-subs"){
  var asu=$("#av-asunto").value.trim(),cue=$("#av-cuerpo").value.trim(),am=$("#av-msg");
  if(!asu||cue.length<10){am.textContent="Completá el asunto y el mensaje.";return}
  var confirmed=(S.suscr||[]).filter(function(x){return x.confirmado});
  if(!confirmed.length){am.textContent="Todavía no hay suscriptores confirmados.";return}
  t.disabled=true;am.textContent="Buscando a quién falta avisar…";
  JR.adminOutboxBySubject(asu).then(function(done){
   var sent={};(done||[]).forEach(function(r){if(r.estado==="entregado")sent[String(r.para).toLowerCase()]=1});
   var pend=confirmed.filter(function(x){return !sent[x.email.toLowerCase()]}),lote=pend.slice(0,80);
   if(!pend.length){am.textContent="A todos los suscriptores confirmados ya les llegó este aviso.";t.disabled=false;return}
   if(!sure("Se va a mandar este mail a "+lote.length+" suscriptor"+(lote.length>1?"es":"")+(pend.length>lote.length?" (faltan "+(pend.length-lote.length)+" para otra tanda)":"")+". ¿Enviar?")){t.disabled=false;am.textContent="";return}
   var site=location.origin+location.pathname,n=0,stop=null,chain=Promise.resolve();
   lote.forEach(function(sub){
    chain=chain.then(function(){
     if(stop)return;
     am.textContent="Enviando "+(n+1)+" de "+lote.length+"…";
     return JR.adminSendMail({para:sub.email,asunto:asu,cuerpo:cue+"\n\n—\nSi no querés recibir más avisos: "+site+"#baja/"+sub.token}).then(function(r){
      if(r&&r[0]&&r[0].estado==="sin_configurar"){stop="El servicio de mails todavía no está instalado (Parte F de la guía).";return}
      n++;
     });
    });
   });
   return chain.then(function(){
    t.disabled=false;
    am.textContent=stop?stop:("Listo: "+n+" aviso"+(n===1?"":"s")+" enviado"+(n===1?"":"s")+"."+(pend.length>lote.length?" Faltan "+(pend.length-lote.length)+": volvé a tocar el botón para seguir.":""));
   });
  }).catch(function(e){t.disabled=false;am.textContent=(e&&e.code==="42P01")?"El envío de mails todavía no está instalado (Parte F de la guía).":((e&&e.message)||"No se pudo enviar. Probá de nuevo.")});
  return}
 if(act==="docx"){$("#docx-file").value="";$("#docx-file").click();return}
 if(act==="import-sub"){
  var sbm=subDocx(S.ed);if(!sbm)return;
  var im=$("#img-msg");im.textContent="Bajando el archivo del envío…";
  JR.adminFileUrl(sbm.archivo).then(function(u){return fetch(u)}).then(function(r){if(!r.ok)throw new Error("No se pudo bajar el archivo.");return r.arrayBuffer()}).then(function(buf){return runImport(buf)}).catch(function(e){im.textContent=(e&&e.message)||"No se pudo importar el archivo."});
  return}
 if(act==="toggle-muestra"){
  var nxt=(S.cfg&&S.cfg.muestra==="off")?"on":"off";
  t.disabled=true;JR.adminSetting("muestra",nxt).then(function(){return load()}).then(function(){say(nxt==="off"?"Modo de muestra apagado. Recargá el sitio para verlo.":"Modo de muestra encendido.")}).catch(fail);return}
 if(act==="tuit"){
  var tu=(window.prompt("Pegá el enlace del tuit (x.com o twitter.com, con /status/):")||"").trim();if(!tu)return;
  if(!/^https:\/\/(www\.|mobile\.)?(twitter|x)\.com\/\w{1,15}\/status\/\d{5,25}/.test(tu)){$("#img-msg").textContent="Ese enlace no parece un tuit. Tiene que ser así: https://x.com/usuario/status/123…";return}
  insertAtCursor($("#n-cuerpo"),"\n\n@tuit "+tu+"\n\n");$("#img-msg").textContent="Tuit insertado. Se carga desde X: en la vista previa puede tardar un momento.";updatePrev();return}
 if(act==="toggle-prev"){var pv=$("#ed-prev");pv.classList.toggle("show");t.textContent=pv.classList.contains("show")?"Ocultar vista previa":"Ver vista previa";if(pv.classList.contains("show"))pv.scrollIntoView({behavior:"smooth",block:"start"});return}
 if(act==="img-body"||act==="img-cover"){S.imgMode=act;$("#img-file").value="";$("#img-file").click();return}
 if(act==="video"){
  var vu=(window.prompt("Pegá el enlace del video (YouTube o Vimeo):")||"").trim();if(!vu)return;
  if(!/^https:\/\/((www\.|m\.)?youtube\.com\/|youtu\.be\/|(www\.)?vimeo\.com\/)/.test(vu)){$("#img-msg").textContent="Ese enlace no es de YouTube ni de Vimeo, o no empieza con https.";return}
  insertAtCursor($("#n-cuerpo"),"\n\n@video "+vu+"\n\n");$("#img-msg").textContent="Video insertado. Mirá la vista previa.";updatePrev();return}
 if(act==="back"){S.sel=null;S.ed=null;S.msg="";S.err="";draw();return}
 if(act==="iss-new"){S.iss=null;S.msg="";draw();return}
 if(act==="new-note"){S.ed={_exists:false,id:"",titulo:"",linea:"Periodismo",nivel:1,autor:"",tags:[],min:"",resumen:"",cuerpo:"",vol:null,numero:null,publicada:false,orden:null,portada_img:null};S.msg="";draw();return}
 if(act==="save-sub"&&S.sel){
  var s=S.sel,patch={estado:$("#a-estado").value,notas_internas:$("#a-notas").value};
  JR.adminUpdateSubmission(s.id,patch).then(function(){s.estado=patch.estado;s.notas_internas=patch.notas_internas;say("Guardado.")}).catch(fail);return}
 if(act==="del-sub"&&S.sel){
  if(!sure("¿Eliminar para siempre este envío, su contacto y su archivo? Esto no se puede deshacer."))return;
  var ds=S.sel;JR.adminDeleteSubmission(ds).then(function(){return load()}).then(function(){S.sel=null;say("Envío eliminado.")}).catch(fail);return}
 if(act==="del-note"&&S.ed){
  if(!sure("¿Eliminar la nota «"+S.ed.titulo+"»? Deja de verse en el sitio y se borra de las guardadas de los lectores. No se puede deshacer."))return;
  var dn=S.ed.id;JR.adminDeleteNote(dn).then(function(){return load()}).then(function(){S.ed=null;say("Nota eliminada.")}).catch(fail);return}
 if(act==="del-iss"&&S.iss){
  if(!sure("¿Eliminar el número «"+S.iss.nombre+"»? Sus notas no se borran: quedan sin número."))return;
  var di=S.iss;JR.adminDeleteIssue(di.vol,di.n).then(function(){return load()}).then(function(){S.iss=null;say("Número eliminado.")}).catch(fail);return}
 if(act==="send-mail"&&S.sel){
  var ms=S.sel,au=author(ms),subj=$("#m-asunto").value.trim(),body=$("#m-cuerpo").value.trim();
  if(!au.email){S.err="Este envío no tiene mail de contacto.";draw();return}
  if(!subj||body.length<10){var hh=$("#a-hist");hh.innerHTML='<p class="err" role="alert">Completá el asunto y el mensaje.</p>';return}
  if(/\[[A-ZÁÉÍÓÚ\/\.º ]+\]/.test(body)&&!sure("El mensaje todavía tiene algo entre corchetes sin completar. ¿Enviarlo igual?"))return;
  if(!sure("¿Enviar este mail a "+au.email+"?"))return;
  t.disabled=true;
  JR.adminSendMail({para:au.email,asunto:subj,cuerpo:body,submission_id:ms.id}).then(function(){S.hist=null;return JR.adminOutbox(ms.id)}).then(function(r){S.hist=r;var h=$("#a-hist");if(h)h.innerHTML=histHTML(r);t.disabled=false}).catch(function(e){t.disabled=false;var h=$("#a-hist");if(h)h.innerHTML='<p class="err" role="alert">'+((e&&(e.code==="42P01"||/outbox/.test(e.message||"")))?"El envío de mails todavía no está instalado (Parte F de la guía).":"No se pudo enviar. Probá de nuevo.")+'</p>'});
  return}
 if(act==="publish"&&S.sel){
  var s2=S.sel,a=author(s2);
  S.tab="notas";S.sel=null;
  S.ed={_exists:false,id:uniqueId(slug(s2.titulo)),titulo:s2.titulo,linea:s2.linea||"Periodismo",nivel:s2.nivel,autor:s2.modo==="nombre"?(a.nombre||""):"",tags:[],min:"",resumen:s2.resumen,cuerpo:"",vol:null,numero:null,publicada:false,submission_id:s2.id};
  S.msg="Revisá los campos, pegá el texto final y guardá. Al guardar, el envío pasa a «Publicada» si marcás la nota como publicada.";draw();window.scrollTo(0,0);return}
});
document.addEventListener("submit",function(e){
 if(e.target.id==="note-form"){
  e.preventDefault();var n=noteFromForm();
  if(n.titulo.length<4){S.err="Falta el título.";draw();return}
  if(!/^[a-z0-9-]+$/.test(n.id)){S.err="La dirección solo puede tener minúsculas, números y guiones.";draw();return}
  if(!S.ed._exists&&S.notes.some(function(x){return x.id===n.id})){S.err="Ya hay una nota con esa dirección.";draw();return}
  var sub=n.submission_id;
  if(n.publicada&&n.orden==null)n.orden=frontOrder();
  JR.adminSaveNote(n).then(function(){return sub&&n.publicada?JR.adminUpdateSubmission(sub,{estado:"publicado"}):null}).then(function(){return load()}).then(function(){S.ed=null;S.tab="notas";say(n.publicada?"Nota guardada y publicada.":"Nota guardada como borrador.")}).catch(fail);
 }
 if(e.target.id==="iss-form"){
  e.preventDefault();
  var r={vol:parseInt($("#i-vol").value,10),n:parseInt($("#i-n").value,10),anio:parseInt($("#i-anio").value,10),nombre:$("#i-nombre").value.trim(),fecha:$("#i-fecha").value.trim()||null,pdf:$("#i-pdf").value.trim()||null};
  if(isNaN(r.vol)||isNaN(r.n)||isNaN(r.anio)||!r.nombre){S.err="Completá volumen, número, año y nombre.";draw();return}
  var checked=[].slice.call(document.querySelectorAll("#iss-form [data-nn]:checked")).map(function(x){return x.dataset.nn});
  var current=S.notes.filter(function(x){return x.vol===r.vol&&x.numero===r.n}).map(function(x){return x.id});
  var add=checked.filter(function(id){return current.indexOf(id)<0}),rem=current.filter(function(id){return checked.indexOf(id)<0});
  JR.adminSaveIssue(r).then(function(){return JR.adminAssign(r.vol,r.n,add,rem)}).then(function(){return load()}).then(function(){S.iss=null;say("Número guardado"+(add.length||rem.length?" con sus notas.":"."))}).catch(fail);
 }
});
document.addEventListener("change",function(e){
 if(e.target.id!=="m-tpl"||!S.sel)return;
 var t=TPL[e.target.value];if(!t)return;var au=author(S.sel);
 $("#m-asunto").value=t.a(S.sel,au);$("#m-cuerpo").value=t.c(S.sel,au);
});
document.addEventListener("input",function(e){if(e.target.closest&&e.target.closest("#note-form"))updatePrev()});
document.addEventListener("change",function(e){
 if(e.target.id!=="img-file"||!e.target.files||!e.target.files[0])return;
 var f=e.target.files[0],m=$("#img-msg"),mode=S.imgMode;
 m.textContent="Achicando y subiendo…";
 compress(f).then(function(o){return JR.uploadImage(o.blob).then(function(u){return {u:u,kb:Math.round(o.blob.size/1024),o:o}})}).then(function(r){
  if(mode==="img-cover"){$("#n-portada").value=r.u}else insertAtCursor($("#n-cuerpo"),"\n\n![]("+r.u+")\n\n");
  m.textContent="Imagen subida ("+r.o.w+"×"+r.o.h+" px, "+r.kb+" KB)."+(mode==="img-cover"?"":" Escribí el pie de foto entre los corchetes, o dejalo vacío.")+(r.o.srcW<1200?" Atención: el original es chico ("+r.o.srcW+" px de ancho) y puede verse pixelada en pantallas grandes. Conviene una de al menos 1600 px.":"");updatePrev();
 }).catch(function(err){m.textContent=sqlHint(err)||"No se pudo subir la imagen."});
});
document.addEventListener("keydown",function(e){
 if(e.target.id!=="n-cuerpo"||!(e.ctrlKey||e.metaKey)||e.altKey)return;
 var k={b:"b",i:"i",u:"u",k:"a"}[e.key.toLowerCase()];if(!k)return;
 e.preventDefault();wrapSel(e.target,k);
});
function runImport(buf){
 var m=$("#img-msg"),ta=$("#n-cuerpo");
 if(ta.value.trim()&&!sure("Esto reemplaza el texto que ya está en el editor. ¿Seguir?"))return Promise.resolve();
 return importDocx(buf,function(t){m.textContent=t}).then(function(r){
  if(!r.cuerpo.trim()){m.textContent="No se encontró texto en el archivo.";return}
  ta.value=r.cuerpo;
  if(r.titulo&&!$("#n-titulo").value.trim()){$("#n-titulo").value=r.titulo;if(!$("#n-id").readOnly&&!$("#n-id").value.trim())$("#n-id").value=slug(r.titulo)}
  var words=r.cuerpo.split(/\s+/).length;if(!$("#n-min").value.trim())$("#n-min").value=Math.max(1,Math.ceil(words/200));
  m.textContent="Importado: "+words+" palabras"+(r.imgs?", "+r.imgs+" imagen"+(r.imgs>1?"es":""):"")+"."+(r.skipped?" "+r.skipped+" imagen"+(r.skipped>1?"es no se pudieron":" no se pudo")+" importar (formato no compatible).":"")+(r.titulo?" El título salió del documento.":"")+" Revisá la vista previa.";
  updatePrev();
 });
}
document.addEventListener("change",function(e){
 if(e.target.id!=="docx-file"||!e.target.files||!e.target.files[0])return;
 var f=e.target.files[0],m=$("#img-msg");
 if(!/\.docx$/i.test(f.name)){m.textContent="Tiene que ser un archivo .docx (en Word: Guardar como → Documento de Word).";return}
 f.arrayBuffer().then(runImport).catch(function(err){m.textContent=(err&&err.message)||"No se pudo importar el archivo."});
});
window.JRAdmin={mount:mount};
})();
