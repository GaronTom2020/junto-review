/* Junto Review · panel del equipo (#admin). Solo funciona con backend y con un mail que esté en la tabla admins.
   Envíos (leer, cambiar estado, responder, publicar), notas publicadas (editar, despublicar) y números. */
(function(){
"use strict";
var JR=window.JR;
function $(s,r){return (r||document).querySelector(s)}
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
var LV=["","Abierto","Editado","Simple ciego"];
var ESTADOS={recibido:"Recibida",en_revision:"En revisión",devuelto:"Devuelta con comentarios",aceptado:"Aceptada",publicado:"Publicada",archivado:"Archivada"};
var S={pick:{},tab:"envios",filtro:"",subs:[],notes:[],issues:[],suscr:[],cfg:null,sel:null,ed:null,iss:null,msg:"",err:"",hist:null};
var ROOT=null;
function box(){return ROOT||$("#admin-body")}
function fecha(t){try{return new Date(t).toLocaleDateString("es-AR",{day:"numeric",month:"short",year:"numeric"})}catch(e){return ""}}
function author(s){var a=s.submission_authors;return Array.isArray(a)?a[0]||{}:a||{}}
function slug(t){return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-+|-+$/g,"").slice(0,60)||"nota"}
function sure(t){return window.confirm(t)}
function fail(e){S.err=sqlHint(e)||"No se pudo completar. Probá de nuevo.";S.msg="";draw()}

function load(){
 S.err="";
 return Promise.all([JR.adminSubmissions(),JR.adminNotes(),JR.adminIssues(),JR.adminSubscribers().catch(function(){return null}),JR.adminSettings().catch(function(){return null})]).then(function(r){S.subs=r[0]||[];S.notes=r[1]||[];S.issues=r[2]||[];S.suscr=r[3]===null?null:r[3];if(r[4]===null)S.cfg=null;else{S.cfg={};r[4].forEach(function(x){S.cfg[x.key]=x.value})}}).catch(fail);
}
function mount(editId,root){
 var again=S.mounted&&ROOT===(root||null)&&S.who===JR.user.email&&!editId;
 ROOT=root||null;
 $("#admin-mail").textContent=JR.user.email||"";
 /* ya montado (por ejemplo, la sesión se refrescó): no se pierde la pestaña, el scroll ni lo que se está editando */
 if(again){if(!S.ed&&!S.sel&&!S.iss)load().then(draw);else draw();return}
 S.mounted=true;S.who=JR.user.email;
 S.tab="envios";S.sel=null;S.ed=null;S.iss=null;S.msg="";
 box().innerHTML='<p class="note">Cargando…</p>';
 load().then(function(){
  var n=editId&&S.notes.filter(function(x){return x.id===editId})[0];
  if(n){S.tab="notas";S.ed=Object.assign({_exists:true},n)}
  draw();
 });
}

/* ---------- vistas ---------- */
function tabsHTML(){
 return '<div class="atabs" role="group" aria-label="Secciones">'+[["envios","Envíos ("+S.subs.length+")"],["notas","Notas ("+S.notes.length+")"],["numeros","Números ("+S.issues.length+")"],["lectores","Lectores"],["ajustes","Ajustes"]].map(function(t){return '<button type="button" class="atab" data-tab="'+t[0]+'" aria-pressed="'+(S.tab===t[0])+'">'+t[1]+'</button>'}).join("")+'</div>';
}
function msgHTML(){return (S.err||S.msg)?'<div class="adm-msg">'+(S.err?'<p class="err" role="alert">'+esc(S.err)+'</p>':"")+(S.msg?'<p class="note ok-msg" role="status">'+esc(S.msg)+'</p>':"")+'</div>':""}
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
 var m=s.material||{},mat="";
 if(m.texto)mat+='<div><b>Texto:</b> '+esc(m.texto)+'</div>';
 if(m.portada)mat+='<div><b>Portada:</b> <a class="a-mat" data-path="'+esc(m.portada.path)+'" href="#" target="_blank" rel="noopener">'+esc(m.portada.nombre||"portada")+'</a>'+(m.portada.etiqueta?' · '+esc(m.portada.etiqueta):'')+'</div>';
 (m.imagenes||[]).forEach(function(i,k){mat+='<div><b>Figura '+(i.n||k+1)+':</b> <a class="a-mat" data-path="'+esc(i.path)+'" href="#" target="_blank" rel="noopener">'+esc(i.nombre||"imagen")+'</a>'+(i.etiqueta?' · '+esc(i.etiqueta):'')+'</div>'});
 (m.enlaces||[]).forEach(function(l){var u=typeof l==="string"?((l.match(/https?:\/\/\S+/)||[""])[0]):l.url,t=typeof l==="string"?l:l.url;mat+='<div>'+(u?'<a href="'+esc(u)+'" target="_blank" rel="noopener">'+esc(t)+'</a>':esc(t))+(l.etiqueta?' · '+esc(l.etiqueta):'')+'</div>'});
 if(m.donde)mat+='<div><b>Dónde va cada una:</b> '+esc(m.donde)+'</div>';
 var texto=s.enlace?'<a href="'+esc(s.enlace)+'" target="_blank" rel="noopener">'+esc(s.enlace)+'</a>':(s.archivo?'<a id="a-file" href="#" target="_blank" rel="noopener">'+esc(s.archivo_nombre||"Archivo adjunto")+' (generando enlace…)</a>':"—");
 return '<button class="back" type="button" data-act="back">← Envíos</button>'+
 '<h2 class="adm-h">'+esc(s.titulo)+'</h2>'+msgHTML()+
 '<dl class="facts"><div><dt>Seguimiento</dt><dd>'+esc(s.track)+'</dd></div><div><dt>Tipo</dt><dd>'+esc(s.tipo)+' · '+esc(s.linea||"")+'</dd></div><div><dt>Sello pedido</dt><dd>'+LV[s.nivel]+'</dd></div>'+
 '<div><dt>Cómo figura</dt><dd>'+(s.modo==="anonimo"?"Anónimo (no mostrar el nombre en la nota)":"Con nombre")+'</dd></div>'+
 '<div><dt>Contacto (solo equipo)</dt><dd>'+(a.nombre?esc(a.nombre)+' · ':"")+esc(a.email||"")+'</dd></div>'+
 '<div><dt>Resumen</dt><dd>'+esc(s.resumen)+'</dd></div><div><dt>Texto</dt><dd>'+texto+'</dd></div>'+(mat?'<div><dt>Material</dt><dd>'+mat+'</dd></div>':'')+'<div><dt>Recibida</dt><dd>'+fecha(s.created_at)+'</dd></div></dl>'+
 '<h3 class="adm-h">Chequeos del texto</h3>'+
 '<p class="note">Apoyo para quien coordina, no un veredicto. El análisis corre en este aparato: el texto no sale de acá.</p>'+
 '<details class="chk-paste"><summary>Pegar el texto a mano (si el envío es un enlace o no es un Word)</summary><div class="field"><label for="chk-paste">Texto completo</label><textarea id="chk-paste" style="min-height:8rem"></textarea></div></details>'+
 '<div class="ok-actions"><button class="btn btn-line" type="button" data-act="chk-run">Analizar texto</button></div><p class="note" id="chk-msg" role="status"></p><div id="chk-out" aria-live="polite"></div>'+
 '<div class="field"><label for="a-estado">Estado</label><select id="a-estado">'+Object.keys(ESTADOS).map(function(k){return '<option value="'+k+'"'+(k===s.estado?" selected":"")+'>'+ESTADOS[k]+'</option>'}).join("")+'</select></div>'+
 '<div class="field"><label for="a-notas">Notas internas (no las ve el autor)</label><textarea id="a-notas">'+esc(s.notas_internas||"")+'</textarea></div>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="button" data-act="save-sub">Guardar estado y notas</button><a class="btn btn-line" href="'+replyLink(s)+'" target="_blank" rel="noopener">Responder al autor</a><button class="btn btn-line" type="button" data-act="publish">Publicar como nota</button></div>'+
 '<h3 class="adm-h">Enviar un mail al autor</h3>'+
 '<p class="note">Sale desde revista@juntoucema.com.ar y queda registrado acá abajo. Para: <b>'+esc(a.email||"")+'</b></p>'+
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
var ESTADO_MAIL={enviado:"Enviado",entregado:"Pasado al servicio de mails (sin confirmar)",sin_configurar:"No salió: falta configurar el servicio de mails",en_cola:"En cola: confirmando…",sin_confirmar:"Sin confirmar: revisá el registro de envíos en Brevo"};
function estadoMail(e){return ESTADO_MAIL[e]||(/^fallo/.test(e)?"No salió ("+String(e).replace(/^fallo:\s*/,"")+")":e)}
function histHTML(rows){
 if(rows===null)return "";
 if(rows==="off")return '<p class="note">El envío de mails desde el panel todavía no está instalado (Parte F de la guía). Mientras tanto, usá «Responder al autor».</p>';
 if(!rows.length)return '<p class="note">Todavía no se mandó ningún mail por este envío.</p>';
 return '<h4 class="hist-h">Mails enviados</h4><ul class="adm-list">'+rows.map(function(r){return '<li><div class="adm-row" style="cursor:default"><span class="ar-t">'+esc(r.asunto)+'</span><span class="ar-m">'+fecha(r.created_at)+' · por '+esc(r.enviado_por||"")+' · a '+esc(r.para)+'</span><span class="ar-s st-'+(r.estado==="enviado"||r.estado==="entregado"?"publicado":"recibido")+'">'+esc(estadoMail(r.estado))+'</span></div></li>'}).join("")+'</ul>';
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
function subFigs(n){
 if(!n||!n.submission_id)return null;
 var sb=S.subs.filter(function(x){return x.id===n.submission_id})[0];
 return sb&&sb.material&&(sb.material.imagenes||[]).length?sb:null;
}
/* Convierte las marcas {Figura N, pie de la foto} en imágenes: baja cada figura del envío, la achica y la sube al bucket público */
var FIG_RE=/\{\s*Figura\s+(\d+)\s*(?:[,:;]\s*([^}]*))?\}/gi;
function placeFigures(text,sb,say){
 var imgs=(sb&&sb.material&&sb.material.imagenes)||[],cache={},nums=[];
 text.replace(FIG_RE,function(m,n){if(nums.indexOf(+n)<0)nums.push(+n);return m});
 var byN=function(n){return imgs.filter(function(i,k){return (i.n||k+1)===n})[0]};
 var seq=Promise.resolve(),done=0;
 nums.forEach(function(n){
  var im=byN(n);if(!im)return;
  seq=seq.then(function(){
   say("Subiendo la figura "+n+" ("+(++done)+" de "+nums.filter(byN).length+")…");
   return JR.adminFileUrl(im.path).then(function(u){return fetch(u)}).then(function(r){if(!r.ok)throw new Error("No se pudo bajar la figura "+n+".");return r.blob()})
    .then(function(b){return compress(b)}).then(function(o){return JR.uploadImage(o.blob)}).then(function(url){cache[n]=url;S.matCache=S.matCache||{};S.matCache[im.path]=url});
  });
 });
 return seq.then(function(){
  var missing=[],placed=0;
  var out=text.replace(FIG_RE,function(m,n,c){
   n=+n;var u=cache[n];if(!u){if(missing.indexOf(n)<0)missing.push(n);return m}
   var cap=(c||"").trim()||(byN(n)||{}).etiqueta||"";placed++;
   return "\n\n!["+cap.replace(/[\[\]\n]/g," ").trim()+"]("+u+")\n\n";
  }).replace(/\n{3,}/g,"\n\n").trim();
  return {text:out,placed:placed,missing:missing,total:nums.length};
 });
}
function linkKind(u){return /(youtube\.com|youtu\.be|vimeo\.com)/i.test(u)?"video":/(x|twitter)\.com\/[^\s]+\/status\//i.test(u)?"tweet":"otro"}
var EMB_RE=/\{\s*(Video|Tweet|Tuit|Enlace)\s+(\d+)\s*(?:[,:;]\s*([^}]*))?\}/gi;
function subLinks(sb){return ((sb&&sb.material&&sb.material.enlaces)||[]).map(function(l){return typeof l==="string"?{url:(l.match(/https?:\/\/\S+/)||[""])[0],etiqueta:""}:l}).filter(function(l){return /^https:\/\//.test(l.url||"")})}
/* {Video N, pie} y {Tweet N, pie}: el N cuenta por separado entre los videos y los tuits del envío, en el orden en que se cargaron */
function placeEmbeds(text,sb){
 var L=subLinks(sb),vids=L.filter(function(l){return linkKind(l.url)==="video"}),tws=L.filter(function(l){return linkKind(l.url)==="tweet"}),oth=L.filter(function(l){return linkKind(l.url)==="otro"}),used={},missing=[],placed=0;
 var out=text.replace(EMB_RE,function(m,k,n,c){
  var kk=/^(tweet|tuit)$/i.test(k)?"tweet":/^enlace$/i.test(k)?"otro":"video",l=(kk==="tweet"?tws:kk==="otro"?oth:vids)[+n-1];
  if(!l){missing.push((kk==="tweet"?"Tweet ":kk==="otro"?"Enlace ":"Video ")+n);return m}
  used[l.url]=1;placed++;
  var cap=((c||"").trim()||l.etiqueta||"").replace(/\n/g," ");
  if(kk==="otro")return "["+(cap||l.url).replace(/[\[\]]/g," ")+"]("+l.url+")";
  return "\n\n"+(cap?cap+"\n\n":"")+(kk==="tweet"?"@tuit ":"@video ")+l.url+"\n\n";
 }).replace(/\n{3,}/g,"\n\n").trim();
 return {text:out,placed:placed,missing:missing,used:used};
}
function placeNow(){
 var m=$("#img-msg"),sb=S.subs.filter(function(x){return S.ed&&x.id===S.ed.submission_id})[0],txt=bodyNow();
 if(!sb||!(subFigs(S.ed)||subLinks(sb).length)){m.textContent="Esta nota no viene de un envío con figuras, videos o enlaces.";return Promise.resolve()}
 FIG_RE.lastIndex=0;EMB_RE.lastIndex=0;
 var hasF=FIG_RE.test(txt);FIG_RE.lastIndex=0;var hasE=EMB_RE.test(txt);EMB_RE.lastIndex=0;
 if(!hasF&&!hasE){m.textContent="No hay marcas {Figura N, pie}, {Video N, pie}, {Tweet N, pie} o {Enlace N, texto} en el texto.";return Promise.resolve()}
 return placeFigures(txt,sb,function(t){m.textContent=t}).then(function(r){
  var e=placeEmbeds(r.text,sb);setBody(e.text);updatePrev();
  var miss=r.missing.map(function(n){return "Figura "+n}).concat(e.missing);
  m.textContent="Colocadas: "+r.placed+" figura(s), "+e.placed+" video(s), tuit(s) o enlace(s)"+(miss.length?". Sin material en el envío para: "+miss.join(", ")+" (esas marcas quedaron como estaban).":".");
 }).catch(function(e){m.textContent=(e&&e.message)||"No se pudieron colocar las marcas."});
}
/* ---------- Chequeos del texto (plagio interno, señales de IA, referencias, proceso) ----------
   La lógica vive en chequeos.js, que se carga recién cuando se usa; acá solo se consigue el texto y se dibuja el informe. */
function chkMsg(t){var m=$("#chk-msg");if(m)m.textContent=t||""}
function loadChk(){
 if(window.JRChk)return Promise.resolve(window.JRChk);
 return new Promise(function(res,rej){var sc=document.createElement("script");sc.src="chequeos.js";
  sc.onload=function(){window.JRChk?res(window.JRChk):rej(new Error("No se pudieron cargar los chequeos."))};
  sc.onerror=function(){rej(new Error("No se pudieron cargar los chequeos."))};document.head.appendChild(sc)});
}
function chkText(s){
 var pasted=(($("#chk-paste")||{}).value||"");
 if(pasted.trim().length>=150)return Promise.resolve(pasted);
 if(s.archivo&&/\.docx$/i.test(s.archivo))return Promise.all([JR.adminFileUrl(s.archivo).then(function(u){return fetch(u)}).then(function(r){if(!r.ok)throw new Error("No se pudo bajar el archivo del envío.");return r.arrayBuffer()}),loadMammoth()])
  .then(function(r){return r[1].extractRawText({arrayBuffer:r[0]})}).then(function(x){return x.value||""});
 var d=$(".chk-paste");if(d)d.open=true;
 return Promise.reject(new Error("Este envío no trae un Word (.docx). Pegá el texto en el recuadro y volvé a tocar «Analizar texto»."));
}
function chkDraw(){
 var o=$("#chk-out");if(!(o&&S.chk&&S.sel&&S.chk.id===S.sel.id&&window.JRChk))return;
 var abiertos=[].map.call(o.querySelectorAll("details"),function(d){return d.open});   /* se conserva lo que estaba desplegado */
 o.innerHTML=window.JRChk.html(S.chk.rep,S.chk.v);
 [].forEach.call(o.querySelectorAll("details"),function(d,i){if(abiertos[i])d.open=true});
}
function chkRun(s){
 chkMsg("Analizando…");var a=author(s);
 Promise.all([loadChk(),chkText(s)]).then(function(r){
  var rep=r[0].analizar({texto:r[1],titulo:s.titulo,linea:s.linea,nombre:a.nombre,email:a.email,notas:S.notes,submissionId:s.id,
   otros:S.subs.map(function(x){return {id:x.id,track:x.track,titulo:x.titulo,email:author(x).email}})});
  S.chk={id:s.id,rep:rep,v:null};chkDraw();chkMsg("");
 }).catch(function(e){chkMsg((e&&e.message)||"No se pudo analizar el texto.")});
}
function chkRefs(){
 var c=S.chk;if(!c)return;chkMsg("Consultando Crossref…");
 window.JRChk.verificar(c.rep.refs.items,function(d,t){chkMsg("Consultando Crossref… "+d+" de "+t)}).then(function(v){c.v=v;chkDraw();chkMsg("")});
}
function chkCopy(){
 var c=S.chk,n=$("#a-notas");if(!c||!n)return;
 n.value=(n.value.trim()?n.value.trim()+"\n\n":"")+window.JRChk.texto(c.rep,c.v,fecha(new Date().toISOString()));
 chkMsg("Resumen agregado a las notas internas. Tocá «Guardar estado y notas» para conservarlo.");
}
/* Al publicar un envío como nota: importa el Word, pone la portada, convierte las figuras con marca y suma videos y enlaces */
function autoNote(s2,ed){
 var m=s2.material||{},log=[],p=Promise.resolve();
 var blobOf=function(path){return JR.adminFileUrl(path).then(function(u){return fetch(u)}).then(function(r){if(!r.ok)throw new Error("no se pudo bajar el archivo");return r.blob()})};
 if(s2.archivo&&/\.docx$/i.test(s2.archivo)){
  p=p.then(function(){return JR.adminFileUrl(s2.archivo)}).then(function(u){return fetch(u)}).then(function(r){if(!r.ok)throw new Error("no se pudo bajar el archivo");return r.arrayBuffer()})
   .then(function(buf){return importDocx(buf,function(){})}).then(function(r){
    if(!r.cuerpo.trim()){log.push("el Word no trajo texto");return}
    ed.cuerpo=r.cuerpo;var w=r.cuerpo.split(/\s+/).length;ed.min=Math.max(1,Math.ceil(w/200));
    log.push("texto del Word ("+w+" palabras"+(r.imgs?", "+r.imgs+" imagen"+(r.imgs>1?"es":""):"")+")");
   }).catch(function(e){log.push("no se pudo importar el Word ("+((e&&e.message)||"error")+")")});
 }
 if(m.portada&&m.portada.path){
  p=p.then(function(){return blobOf(m.portada.path)}).then(function(b){return compress(b)}).then(function(o){return JR.uploadImage(o.blob)}).then(function(url){ed.portada_img=url;log.push("portada")})
   .catch(function(e){log.push("no se pudo subir la portada ("+((e&&e.message)||"error")+")")});
 }
 p=p.then(function(){
  FIG_RE.lastIndex=0;if(!(subFigs({submission_id:s2.id})&&FIG_RE.test(ed.cuerpo||"")))return;FIG_RE.lastIndex=0;
  return placeFigures(ed.cuerpo,s2,function(){}).then(function(r){ed.cuerpo=r.text;log.push(r.placed+" figura"+(r.placed===1?"":"s")+" colocada"+(r.placed===1?"":"s")+(r.missing.length?" (sin imagen para Figura "+r.missing.join(", ")+")":""))})
   .catch(function(e){log.push("no se pudieron colocar las figuras ("+((e&&e.message)||"error")+")")});
 });
 p=p.then(function(){
  var en=(m.enlaces||[]).map(function(l){return typeof l==="string"?{url:(l.match(/https?:\/\/\S+/)||[""])[0],etiqueta:""}:l}).filter(function(l){return /^https:\/\//.test(l.url||"")});
  var pe=placeEmbeds(ed.cuerpo||"",s2);ed.cuerpo=pe.text;if(pe.placed)log.push(pe.placed+" video(s), tuit(s) o enlace(s) en su lugar");
  var vids=[],tuits=[],otros=[],body=ed.cuerpo||"";
  en.forEach(function(l){if(pe.used[l.url]||body.indexOf(l.url)>=0)return;if(linkKind(l.url)==="video")vids.push(l);else if(linkKind(l.url)==="tweet")tuits.push(l);else otros.push(l)});
  var add=[];
  vids.forEach(function(l){if(l.etiqueta)add.push(l.etiqueta.replace(/\n/g," "));add.push("@video "+l.url)});
  tuits.forEach(function(l){add.push("@tuit "+l.url)});
  if(otros.length){add.push("## Enlaces");otros.forEach(function(l){add.push("["+((l.etiqueta||l.url).replace(/[\[\]\n]/g," "))+"]("+l.url+")")})}
  if(add.length){ed.cuerpo=((ed.cuerpo||"").trim()?ed.cuerpo.trim()+"\n\n":"")+add.join("\n\n");log.push((vids.length+tuits.length)+" video(s) o tuit(s) y "+otros.length+" enlace(s) al final")}
 });
 return p.then(function(){
  if(S.ed!==ed)return;
  S.msg="Nota armada con el material del envío"+(log.length?": "+log.join("; "):"")+". Revisá dónde va cada video o enlace, ajustá y guardá. Al guardar, el envío pasa a «Publicada» si marcás la nota como publicada.";
  draw();
 });
}

/* ---- Material del envío: pestaña junto a «Datos de la nota», con inserción de un toque ---- */
function matSub(){return S.ed?S.subs.filter(function(x){return x.id===S.ed.submission_id})[0]:null}
function matItems(sb){
 var m=sb.material||{},out=[],nv=0,nt=0,ne=0;
 if(m.portada&&m.portada.path)out.push({k:"p",key:"p",title:"Portada",sub:m.portada.etiqueta||m.portada.nombre||"",path:m.portada.path});
 (m.imagenes||[]).forEach(function(i,k){var n=i.n||k+1;out.push({k:"f",key:"f"+n,title:"Figura "+n,sub:i.etiqueta||i.nombre||"",path:i.path,cap:i.etiqueta||""})});
 subLinks(sb).forEach(function(l){
  var t=linkKind(l.url);
  if(t==="video")out.push({k:"v",key:"v"+(++nv),title:"Video "+nv,sub:l.etiqueta||l.url,url:l.url,cap:l.etiqueta||""});
  else if(t==="tweet")out.push({k:"t",key:"t"+(++nt),title:"Tweet "+nt,sub:l.etiqueta||l.url,url:l.url,cap:l.etiqueta||""});
  else out.push({k:"e",key:"e"+(++ne),title:"Enlace "+ne,sub:l.etiqueta||l.url,url:l.url,cap:l.etiqueta||""});
 });
 return out;
}
function matDone(it,body){
 if(it.k==="p")return !!(($("#n-portada")||{}).value||"").trim();
 if(it.k==="f"){var u=(S.matCache||{})[it.path];return !!u&&body.indexOf(u)>=0}
 return body.indexOf(it.url)>=0;
}
var MATG={p:"Portada",f:"Figuras",v:"Videos",t:"Tweets",e:"Enlaces"};
function matRefresh(){
 var host=$(".mat-panel"),sb=matSub();if(!host||!sb)return;
 var items=matItems(sb),body=bodyNow()||"",pend=0,h="",last="";
 items.forEach(function(it){
  var done=matDone(it,body);if(!done)pend++;
  if(it.k!==last){h+='<div class="mat-g">'+MATG[it.k]+'</div>';last=it.k}
  h+='<div class="mat-r"><span class="mat-th'+(it.k==="v"?" v":it.k==="t"?" t":"")+'"'+(it.path?' data-path="'+esc(it.path)+'"':'')+'></span><span class="mat-t">'+esc(it.title)+'<small>'+esc(it.sub)+'</small></span>'+
   (done?'<span class="mat-s">'+(it.k==="p"?"puesta":"en el texto")+'</span>':'<button type="button" class="mat-i" data-mat="'+it.key+'">'+(it.k==="p"?"Usar":"Insertar")+'</button>')+'</div>';
 });
 host.innerHTML=h+'<p class="mat-f">«Insertar» pone el material donde está el cursor. Con texto seleccionado, un enlace lo usa como texto.</p>';
 var bd=$(".st-badge");if(bd){bd.textContent=pend;bd.hidden=!pend}
 [].forEach.call(host.querySelectorAll(".mat-th[data-path]"),function(el){
  JR.adminFileUrl(el.dataset.path).then(function(u){el.style.backgroundImage='url("'+u+'")'}).catch(function(){});
 });
}
function setupSide(){
 var aside=$(".ed-side"),sb=matSub();if(!aside||!sb||aside.dataset.tabs)return;
 var items=matItems(sb);if(!items.length)return;
 aside.dataset.tabs="1";
 var datos=document.createElement("div");datos.className="st-datos";while(aside.firstChild)datos.appendChild(aside.firstChild);
 var tabs=document.createElement("div");tabs.className="stabs";tabs.setAttribute("role","tablist");
 tabs.innerHTML='<button type="button" role="tab" data-st="mat">Material del envío <i class="st-badge"></i></button><button type="button" role="tab" data-st="datos">Datos de la nota</button>';
 var panel=document.createElement("div");panel.className="mat-panel";
 aside.appendChild(tabs);aside.appendChild(panel);aside.appendChild(datos);
 matRefresh();
 if(S.sideFor!==S.ed){S.sideFor=S.ed;S.sideTab=undefined}
 if(!S.sideTab)S.sideTab=items.some(function(it){return !matDone(it,bodyNow()||"")})?"mat":"datos";
 sideShow(S.sideTab);
 var w=$("#wys");if(w){var tm=null;w.addEventListener("input",function(){clearTimeout(tm);tm=setTimeout(matRefresh,500)})}
 var ta=$("#n-cuerpo");if(ta)ta.addEventListener("input",function(){matRefresh()});
}
function sideShow(t){
 S.sideTab=t;
 [].forEach.call(document.querySelectorAll(".stabs button"),function(b){b.classList.toggle("on",b.dataset.st===t);b.setAttribute("aria-selected",String(b.dataset.st===t))});
 var m=$(".mat-panel"),d=$(".st-datos");if(m)m.hidden=t!=="mat";if(d)d.hidden=t!=="datos";
}
function matInsert(key){
 var sb=matSub();if(!sb)return;
 var it=matItems(sb).filter(function(x){return x.key===key})[0];if(!it)return;
 var msg=$("#img-msg");
 var done=function(t){if(msg)msg.textContent=t||"";matRefresh()};
 if(it.k==="v"){putBody((it.cap?it.cap+"\n\n":"")+"@video "+it.url);return done()}
 if(it.k==="t"){putBody("@tuit "+it.url);return done()}
 if(it.k==="e"){
  var tx=it.cap||it.url;
  if(S.textMode){var ta=$("#n-cuerpo"),sel=ta.value.slice(ta.selectionStart,ta.selectionEnd);insertAtCursor(ta,"["+(sel||tx).replace(/[\[\]]/g," ")+"]("+it.url+")");updatePrev();return done()}
  var sl=getSelection(),collapsed=!sl.rangeCount||sl.getRangeAt(0).collapsed;
  if(collapsed)JRWys.insertInline('<a href="'+esc(it.url)+'">'+esc(tx)+'</a>');else JRWys.exec("createLink",it.url);
  return done();
 }
 var cache=S.matCache=S.matCache||{};
 var up=cache[it.path]?Promise.resolve(cache[it.path]):(msg&&(msg.textContent="Subiendo "+it.title.toLowerCase()+"…"),JR.adminFileUrl(it.path).then(function(u){return fetch(u)}).then(function(r){if(!r.ok)throw new Error("no se pudo bajar la imagen");return r.blob()}).then(function(b){return compress(b)}).then(function(o){return JR.uploadImage(o.blob)}).then(function(url){cache[it.path]=url;return url}));
 up.then(function(url){
  if(it.k==="p"){var np=$("#n-portada");if(np){np.value=url;coverPrev()}return done("Portada puesta.")}
  putBody("!["+(it.cap||"").replace(/[\[\]\n]/g," ")+"]("+url+")");done();
 }).catch(function(e){done((e&&e.message)||"No se pudo insertar.")});
}
function pubOrder(){
 return S.notes.filter(function(n){return n.publicada}).sort(function(a,b){
  var ao=a.orden==null?1e9:a.orden,bo=b.orden==null?1e9:b.orden;
  return ao-bo||(new Date(b.publicada_en||0)-new Date(a.publicada_en||0));
 });
}
function bulkHTML(){
 var ids=Object.keys(S.pick).filter(function(k){return S.pick[k]&&S.notes.some(function(n){return n.id===k})}),c=ids.length;
 var iss=S.issues.map(function(x){return '<option value="'+x.vol+'-'+x.n+'">Vol. '+x.vol+' · N.º '+x.n+' · '+esc(x.nombre)+'</option>'}).join("");
 return '<fieldset class="pick bulk"><legend>Selección múltiple</legend>'+
 '<p class="note">Tildá las notas de la lista (casilla a la izquierda) y aplicá un cambio a todas juntas. '+(c?'<b>'+c+' elegida'+(c>1?'s':'')+'.</b>':'Todavía no elegiste ninguna.')+'</p>'+
 '<div class="ok-actions"><button class="btn btn-line sm" type="button" data-bk="all">Elegir todas</button><button class="btn btn-line sm" type="button" data-bk="pubs">Elegir las publicadas</button><button class="btn btn-line sm" type="button" data-bk="drafts">Elegir los borradores</button><button class="btn btn-line sm" type="button" data-bk="none">Ninguna</button></div>'+
 (c?'<div class="ok-actions"><button class="btn btn-dark sm" type="button" data-bk="publish">Publicar las elegidas</button><button class="btn btn-line sm" type="button" data-bk="unpublish">Pasar a borrador</button></div>'+
 '<div class="bulk-row"><label for="bk-iss">Número</label><select id="bk-iss"><option value="">Elegí un número</option>'+iss+'</select><button class="btn btn-line sm" type="button" data-bk="assign">Asignar</button><button class="btn btn-line sm" type="button" data-bk="unassign">Quitar del número</button></div>'+
 '<div class="bulk-row"><label for="bk-lin">Línea</label><select id="bk-lin"><option>Periodismo</option><option>Académico</option></select><button class="btn btn-line sm" type="button" data-bk="linea">Aplicar</button></div>'+
 '<div class="bulk-row"><label for="bk-niv">Sello</label><select id="bk-niv"><option value="1">Abierto</option><option value="2">Editado</option><option value="3">Simple ciego</option></select><button class="btn btn-line sm" type="button" data-bk="nivel">Aplicar</button></div>':'')+
 '</fieldset>';
}
function notasHTML(){
 var pub=pubOrder(),dr=S.notes.filter(function(n){return !n.publicada});
 function row(n,i,isPub){
  var pos=isPub?(i===0?"Portada":"N.º "+(i+1))+" · ":"";
  var ctl=isPub?'<div class="ord"><button class="btn btn-line sm" type="button" data-mv="up" data-id="'+esc(n.id)+'"'+(i===0?" disabled":"")+' aria-label="Subir «'+esc(n.titulo)+'»">Subir</button><button class="btn btn-line sm" type="button" data-mv="down" data-id="'+esc(n.id)+'"'+(i===pub.length-1?" disabled":"")+' aria-label="Bajar «'+esc(n.titulo)+'»">Bajar</button><button class="btn btn-line sm" type="button" data-mv="top" data-id="'+esc(n.id)+'"'+(i===0?" disabled":"")+' aria-label="Poner «'+esc(n.titulo)+'» en portada">Portada</button></div>':"";
  return '<li'+(isPub?' draggable="true" data-dnd="'+esc(n.id)+'"':'')+'><label class="pick-c" title="Elegir para cambios en masa"><input type="checkbox" data-pick="'+esc(n.id)+'"'+(S.pick[n.id]?" checked":"")+' aria-label="Elegir «'+esc(n.titulo)+'»"></label><button class="adm-row" type="button" data-note="'+esc(n.id)+'"><span class="ar-t">'+esc(n.titulo)+'</span><span class="ar-m">'+pos+esc(n.linea)+' · '+LV[n.nivel]+' · '+esc(n.autor||"Anónimo")+(n.vol!=null?' · Vol. '+n.vol+' N.º '+n.numero:'')+'</span><span class="ar-s '+(n.publicada?"st-publicado":"st-recibido")+'">'+(n.publicada?"Publicada":"Borrador")+'</span></button>'+ctl+'</li>';
 }
 return '<div class="ok-actions"><button class="btn btn-dark" type="button" data-act="new-note">Nueva nota</button></div>'+bulkHTML()+
 (pub.length?'<h2 class="adm-h">En el sitio, en este orden</h2><p class="note">La primera es la nota de tapa de la portada y la que abre «Leer las últimas notas».</p><ul class="adm-list">'+pub.map(function(n,i){return row(n,i,true)}).join("")+'</ul>':"")+
 (dr.length?'<h2 class="adm-h">Borradores</h2><ul class="adm-list">'+dr.map(function(n,i){return row(n,i,false)}).join("")+'</ul>':"")+
 (S.notes.length?"":'<p class="list-empty">Todavía no hay notas. Publicá una desde un envío o creá una nueva.</p>');
}
var HELP={
 ins:"Abre la lista de cosas que se pueden agregar al texto: imágenes, videos, tuits, tablas, ecuaciones, notas al pie y adornos.",
 b:"Negrita: resalta lo seleccionado. Atajo: Ctrl+B.",
 i:"Cursiva (bastardilla): para títulos de obras, palabras extranjeras o énfasis. Atajo: Ctrl+I.",
 u:"Subrayado. Atajo: Ctrl+U.",
 s:"Tachado.",
 a:"Enlace: convierte lo seleccionado en un link. Atajo: Ctrl+K.",
 h:"Título 1: el intertítulo más grande, para las secciones principales. Volvé a tocarlo para deshacerlo.",
 h3:"Título 2: divide una sección en partes. Volvé a tocarlo para deshacerlo.",
 h4:"Título 3: divide una parte en apartados. Volvé a tocarlo para deshacerlo.",
 h5:"Título 4: el nivel más chico, para apartados dentro de un apartado. Volvé a tocarlo para deshacerlo.",
 eqref:"Referencia a una ecuación numerada: escribís el número y queda un «(n)» que los lectores pueden tocar para ir a la ecuación.",
 q:"Cita destacada: una frase grande, como en las revistas. Volvé a tocarlo para deshacerla.",
 l:"Lista con viñetas.",
 o:"Lista numerada.",
 img:"Imagen: elegís un archivo y se achica sola sin perder calidad. Después tocá la imagen para moverla o quitarla, y escribí el pie de foto debajo.",
 video:"Video: pegás el enlace de YouTube o Vimeo y se ve dentro de la nota.",
 tuit:"Tuit: pegás el enlace de una publicación de X y se muestra incrustada.",
 tabla:"Tabla: elegís cuántas columnas y filas, y escribís adentro de cada celda. Al tocar una celda aparecen los botones para agregar o quitar filas y columnas.",
 eq:"Ecuación dentro de un párrafo, escrita en LaTeX (por ejemplo x_1^2 o \\frac{a}{b}). Tocala después para corregirla.",
 eqb:"Ecuación en su propia línea, centrada y más grande. También se escribe en LaTeX.",
 nota:"Nota al pie: pone un número en el texto y abajo, al final, un lugar para escribir la nota. Los lectores pueden tocar el número para ir a ella y volver.",
 deco:"Elemento decorativo: un adorno gráfico de la marca (hebras, arcos, sello…) entre párrafos. Después tocalo para moverlo o quitarlo.",
 word:"Importar un Word: reemplaza el texto por el de un archivo .docx, con sus títulos, listas, tablas, imágenes, notas al pie y ecuaciones.",
 modo:"Ver como texto: muestra la nota en texto plano con sus marcas, para quien prefiera escribir así. Es la misma nota."
};
var DECO=[["hebras-tinta","Hebras (línea)"],["hebras-esquina-tinta","Hebras de esquina"],["arcos-marca","Arcos"],["hemiciclo-secretarias","Hemiciclo"],["sello-tinta","Sello"],["comillas-cuero","Comillas"],["icono-ciencia-politica-tinta","Ciencia política"],["icono-debate-tinta","Debate"],["icono-votacion-tinta","Votación"],["icono-analisis-tinta","Análisis"],["icono-lecturas-tinta","Lecturas"],["icono-agenda-tinta","Agenda"],["icono-equipo-tinta","Equipo"],["icono-contacto-tinta","Contacto"],["icono-inscripciones-tinta","Inscripciones"]];
function tb(cmd,label,aria){return '<button class="btn btn-line sm" type="button" data-cmd="'+cmd+'" data-help="'+esc(HELP[cmd])+'" title="'+esc(HELP[cmd])+'"'+(aria?' aria-label="'+esc(aria)+'"':'')+'>'+label+'</button>'}
function tbGroup(name,inner){return '<div class="tb-g" role="group" aria-label="'+name+'"><span class="tb-l">'+name+'</span><div class="tb-b">'+inner+'</div></div>'}
function editorHTML(n){
 var isNew=!n._exists;
 var opts='<option value="">Sin número</option>'+S.issues.map(function(i){var v=i.vol+"-"+i.n;return '<option value="'+v+'"'+((n.vol===i.vol&&n.numero===i.n)?" selected":"")+'>Vol. '+i.vol+' · N.º '+i.n+' · '+esc(i.nombre)+'</option>'}).join("");
 var toolbar='<div class="wys-tb" id="wys-tb">'+
  tbGroup("Texto",tb("b","<b>N</b>","Negrita")+tb("i","<i>C</i>","Cursiva")+tb("u","<u>S</u>","Subrayado")+tb("s","<s>T</s>","Tachado")+tb("a","Enlace"))+
  tbGroup("Párrafo",tb("h","Título 1")+tb("h3","Título 2")+tb("h4","Título 3")+tb("h5","Título 4")+tb("q","Cita")+tb("l","Lista")+tb("o","Lista numerada"))+
  tbGroup("Insertar",'<button class="btn btn-line sm" type="button" data-cmd="ins" aria-expanded="false" aria-controls="ins-panel" data-help="'+esc(HELP.ins)+'" title="'+esc(HELP.ins)+'">Insertar ▾</button>')+
  tbGroup("Word",tb("word","Importar un Word")+(subDocx(n)?'<button class="btn btn-line sm" type="button" data-act="import-sub" data-help="Trae el texto del archivo que mandó la persona en su envío." title="Trae el texto del archivo que mandó la persona en su envío.">Importar el Word del envío</button>':'')+(subFigs(n)||subLinks(S.subs.filter(function(x){return n&&x.id===n.submission_id})[0]).length?'<button class="btn btn-line sm" type="button" data-act="place-figs" data-help="Reemplaza las marcas {Figura N, pie}, {Video N, pie}, {Tweet N, pie} y {Enlace N, texto} por el material que mandó la persona en su envío." title="Reemplaza las marcas {Figura N}, {Video N} y {Tweet N} por el material del envío.">Colocar figuras, videos y tuits del envío</button>':''))+
  tbGroup("Vista",tb("modo","Ver como texto"))+
  '</div>'+
  '<p class="wys-hint" id="wys-hint" role="status" aria-live="polite">Acá abajo escribís la nota tal como la va a ver el lector. Pasá el mouse por un botón para ver qué hace.</p>'+
  '<div class="wys-ctx" id="wys-ctx" role="group" aria-label="Acciones sobre lo seleccionado" hidden></div>'+
  '<div class="ins-panel" id="ins-panel" hidden><p class="lbl">Insertar en el punto donde está el cursor</p><div class="tb-b">'+tb("img","Imagen")+tb("video","Video")+tb("tuit","Tuit")+tb("tabla","Tabla")+tb("eq","Ecuación")+tb("eqb","Ecuación aparte")+tb("eqref","Referencia a ecuación")+tb("nota","Nota al pie")+tb("deco","Decoración")+'</div></div>'+
  '<div class="deco-panel" id="deco-panel" hidden><p class="lbl">Elegí un adorno</p><div class="deco-grid">'+DECO.map(function(d){return '<button class="deco-pick" type="button" data-deco-pick="'+d[0]+'"><img src="assets/svg/'+d[0]+'.svg" alt="" width="64" height="48"><span>'+d[1]+'</span></button>'}).join("")+'</div></div>'+
  '<details class="wys-help"><summary>Ayuda del editor</summary><div class="wys-help-b"><ul>'+
  '<li><b>Escribir:</b> escribí directamente sobre la nota. Se ve igual que en el sitio. Para un título de sección, un párrafo en cita o una lista, ubicá el cursor en la línea y tocá el botón.</li>'+
  '<li><b>Imágenes, videos, tablas, ecuaciones y adornos</b> son bloques: tocalos para que aparezcan los botones <i>Subir</i>, <i>Bajar</i> y <i>Quitar</i>. Los adornos y las ecuaciones en bloque también se pueden <b>arrastrar</b> a otro lugar y <b>alinear</b> a la izquierda, al centro o a la derecha; los adornos además cambian de tamaño.</li>'+
  '<li><b>Ecuaciones:</b> se escriben en LaTeX, entre signos $. Si venís de Word, importá el .docx y las ecuaciones pasan solas.</li>'+
  '<li><b>Notas al pie:</b> el botón pone el número donde está el cursor y abre el lugar para escribirla al final. Se numeran solas en el orden en que aparecen.</li>'+
  '<li><b>Pegar:</b> al pegar se conserva solo el texto, sin colores ni tipografías raras.</li>'+
  '<li><b>Ver como texto:</b> muestra la misma nota con sus marcas (<code>**negrita**</code>, <code>## título</code>, <code>$ecuación$</code>, <code>[^1]</code>…), por si preferís escribir así.</li>'+
  '</ul></div></details>';
 return '<button class="back" type="button" data-act="back">← Notas</button><h2 class="adm-h">'+(isNew?"Nueva nota":"Editar nota")+'</h2>'+msgHTML()+
 '<form id="note-form" novalidate class="ed2"><div class="ed-main">'+toolbar+
 '<div class="art ed-art">'+
  '<figure class="fig cover-img" id="ed-cover"'+(n.portada_img?'':' hidden')+'><img src="'+esc(n.portada_img||"")+'" alt=""></figure>'+
  '<label class="sr" for="n-titulo">Título</label><textarea id="n-titulo" class="title-in grow" rows="1" placeholder="Título de la nota" maxlength="200">'+esc(n.titulo)+'</textarea>'+
  '<div class="dek"><label class="lbl" for="n-resumen">Resumen</label><textarea id="n-resumen" class="dek-in grow" rows="2" placeholder="Dos o tres líneas que cuenten de qué trata">'+esc(n.resumen||"")+'</textarea></div>'+
  '<div id="wys" class="body wys" data-ph="Empezá a escribir acá…"></div>'+
  '<textarea id="n-cuerpo" class="txt-mode" hidden aria-label="Texto de la nota en formato de texto">'+esc(n.cuerpo||"")+'</textarea>'+
  '<p class="count" id="ed-count" style="text-align:left"></p><p class="note" id="img-msg" role="status"></p>'+
  '<input id="img-file" type="file" accept="image/*" hidden><input id="docx-file" type="file" accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden>'+
 '</div></div>'+
 '<aside class="ed-side" aria-label="Datos de la nota"><h3 class="adm-h">Datos de la nota</h3>'+
 '<div class="field"><label for="n-id">Dirección de la nota (id)</label><input id="n-id" type="text" value="'+esc(n.id)+'"'+(isNew?"":" readonly")+'><p class="count" style="text-align:left">Queda como #nota-<i>id</i>. No se puede cambiar después.</p></div>'+
 '<div class="field"><label for="n-linea">Línea</label><select id="n-linea"><option'+(n.linea==="Periodismo"?" selected":"")+'>Periodismo</option><option'+(n.linea==="Académico"?" selected":"")+'>Académico</option></select></div>'+
 '<div class="field"><label for="n-nivel">Sello</label><select id="n-nivel">'+[1,2,3].map(function(k){return '<option value="'+k+'"'+(+n.nivel===k?" selected":"")+'>'+LV[k]+'</option>'}).join("")+'</select></div>'+
 '<div class="field"><label class="check" for="n-rda"><input id="n-rda" type="checkbox"'+(n.rda?" checked":"")+'><span>Marca RDA: el autor declinó alguna sugerencia del informe</span></label></div>'+
 '<div class="field"><label for="n-autor">Autor/a (vacío = Anónimo)</label><input id="n-autor" type="text" value="'+esc(n.autor||"")+'"></div>'+
 '<div class="field"><label for="n-tags">Temas, separados por coma</label><input id="n-tags" type="text" value="'+esc((n.tags||[]).join(", "))+'"></div>'+
 '<div class="field"><label for="n-min">Minutos de lectura</label><input id="n-min" type="text" inputmode="numeric" value="'+esc(n.min||"")+'"></div>'+
 '<div class="field"><label for="n-portada">Imagen de portada (enlace https, opcional)</label><input id="n-portada" type="text" inputmode="url" value="'+esc(n.portada_img||"")+'"><div class="ok-actions" style="margin-top:var(--s2)"><button class="btn btn-line sm" type="button" data-act="img-cover">Subir imagen de portada</button></div></div>'+
 '<div class="field" id="enc-box"><span class="lbl">Encuadre de la portada</span><div class="enc-view" title="Tocá la parte que tiene que verse"><img alt=""><i aria-hidden="true"></i></div><div class="enc-ctl"><label>Horizontal <input type="range" id="enc-x" min="0" max="100"></label><label>Vertical <input type="range" id="enc-y" min="0" max="100"></label><label class="check"><input type="checkbox" id="enc-fit"> <span>Mostrar entera (sin recortar)</span></label></div></div>'+
 '<div class="field"><label for="n-num">Número</label><select id="n-num">'+opts+'</select></div>'+
 '<label class="check-row"><input id="n-pub" type="checkbox"'+(n.publicada?" checked":"")+'> Publicada (visible para todos)</label>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="submit">Guardar</button>'+(isNew?'':'<button class="btn btn-danger" type="button" data-act="del-note">Eliminar nota</button>')+'</div></aside></form>';
}
function parseD(v){try{var d=JSON.parse(v||"null");return d&&typeof d==="object"?d:{}}catch(e){return {}}}
function dNorm(d){d=d||{};d.apos=d.apos||[];d.secs=d.secs||[];d.asig=d.asig||{};d.extras=d.extras||[];return d}
/* lee el formulario del número y lo guarda en S.iss, para no perder lo escrito al agregar o quitar filas */
function issCollect(){
 var f=$("#iss-form");if(!f||!S.iss)return;
 ["vol","n","anio","nombre","fecha","pdf"].forEach(function(k){var el=$("#i-"+k);if(el&&!el.readOnly)S.iss[k]=el.value});
 var d=dNorm(S.iss.d);
 if($("#i-cover")){d.cover=$("#i-cover").value.trim();d.covt=$("#i-covt").value.trim();d.covs=$("#i-covs").value.trim();d.covd=+$("#i-covd").value}
 d.secs=[].map.call(f.querySelectorAll("[data-sec]"),function(r){return r.querySelector("input").value});
 d.extras=[].map.call(f.querySelectorAll("[data-extra]"),function(r){return {t:r.querySelector("input").value,x:r.querySelector("textarea").value}});
 d.asig={};[].forEach.call(f.querySelectorAll("[data-asig]"),function(s){if(s.value!=="")d.asig[s.dataset.asig]=+s.value});
 S.iss.d=d;S.iss._chk=[].map.call(f.querySelectorAll("[data-nn]:checked"),function(x){return x.dataset.nn});
}
function numerosHTML(){
 var i=S.iss||{vol:"",anio:new Date().getFullYear(),n:"",nombre:"",fecha:"",pdf:""},d=dNorm(i.d),cfgOk=S.cfg!==null;
 var chk=i._chk;
 var design=cfgOk?(
  '<fieldset class="pick dz"><legend>Tapa del número (hoja A4)</legend>'+
  '<p class="note">La tapa se imprime a página completa en A4, sin márgenes. Una imagen vertical (proporción 210 × 297) queda mejor. Si no cargás imagen, se usa el dibujo de arcos del manual.</p>'+
  '<div class="cv-a4"><div class="cv-a4-in'+(d.cover?' has-img':'')+'" id="cv-prev"'+(d.cover?' style="background-image:url(\''+esc(d.cover)+'\')"':'')+'><span class="k">Volumen '+esc(i.vol||"–")+' · Número '+esc(i.n===""||i.n==null?"–":i.n)+'</span><span class="t">'+esc(d.covt||i.nombre||"Nombre del número")+'</span><span class="s">'+esc(d.covs==null||d.covs===""?"Círculo de Ciencias Políticas UCEMA":d.covs)+'</span></div></div>'+
  '<div class="field"><label for="i-cover">Imagen de tapa (enlace https)</label><input id="i-cover" type="text" inputmode="url" value="'+esc(d.cover||"")+'"></div>'+
  '<div class="ok-actions"><button class="btn btn-line sm" type="button" data-act="iss-cover">Subir imagen de tapa</button><button class="btn btn-line sm" type="button" data-act="iss-cover-off">Quitar imagen</button></div><p class="note" id="img-msg" role="status"></p><input id="img-file" type="file" accept="image/*" hidden>'+
  '<div class="field"><label for="i-covt">Título en la tapa (si es distinto del nombre)</label><input id="i-covt" type="text" value="'+esc(d.covt||"")+'"></div>'+
  '<div class="field"><label for="i-covs">Texto bajo el título</label><input id="i-covs" type="text" value="'+esc(d.covs==null?"":d.covs)+'" placeholder="Círculo de Ciencias Políticas UCEMA"></div>'+
  '<div class="field"><label for="i-covd">Oscurecer la imagen para que se lea el texto</label><select id="i-covd">'+[["58","Bastante (recomendado)"],["30","Poco"],["0","Nada"],["75","Mucho"]].map(function(o){return '<option value="'+o[0]+'"'+(String(d.covd==null?58:d.covd)===o[0]?" selected":"")+'>'+o[1]+'</option>'}).join("")+'</select></div>'+
  '</fieldset>'+
  '<fieldset class="pick dz"><legend>Secciones del número</legend>'+
  '<p class="note">Agrupan las notas en el índice y en el libro (por ejemplo «Dossier» o «Entrevistas»). Después elegís la sección de cada nota en la lista de abajo.</p>'+d.secs.map(function(nm,k){return '<div class="dz-row" data-sec="'+k+'"><input type="text" value="'+esc(nm)+'" placeholder="Nombre de la sección" aria-label="Nombre de la sección"><button class="btn btn-line sm" type="button" data-d="sec-'+k+'">Quitar</button></div>'}).join("")+'<div class="ok-actions"><button class="btn btn-line sm" type="button" data-d="sec+">Agregar sección</button></div>'+
  '</fieldset>'):'<p class="note">Para armar secciones en el número hace falta instalar los ajustes: corré <code>supabase/v9-muestra.sql</code> en el SQL Editor de Supabase.</p>';
 return (S.issues.length?'<ul class="adm-list">'+S.issues.map(function(x){return '<li><button class="adm-row" type="button" data-iss="'+x.vol+'-'+x.n+'"><span class="ar-t">Vol. '+x.vol+' · N.º '+x.n+' · '+esc(x.nombre)+'</span><span class="ar-m">'+x.anio+(x.fecha?' · '+esc(x.fecha):'')+'</span></button></li>'}).join("")+'</ul>':'<p class="list-empty">Todavía no hay números.</p>')+
 msgHTML()+'<h2 class="adm-h">'+(S.iss&&S.iss._exists?"Editar número":"Agregar número")+'</h2><form id="iss-form" novalidate>'+
 [["vol","Volumen","i-vol"],["n","Número","i-n"],["anio","Año","i-anio"],["nombre","Nombre","i-nombre"],["fecha","Fecha (texto)","i-fecha"],["pdf","Enlace al PDF (opcional)","i-pdf"]].map(function(f){return '<div class="field"><label for="'+f[2]+'">'+f[1]+'</label><input id="'+f[2]+'" type="text" value="'+esc(i[f[0]]==null?"":i[f[0]])+'"'+((S.iss&&S.iss._exists&&(f[0]==="vol"||f[0]==="n"))?" readonly":"")+'></div>'}).join("")+
 design+
 '<fieldset class="pick"><legend>Notas de este número</legend>'+(S.notes.length?S.notes.map(function(x){var inThis=S.iss&&S.iss._exists&&x.vol===S.iss.vol&&x.numero===S.iss.n,other=x.vol!=null&&!inThis,on=chk?chk.indexOf(x.id)>-1:inThis;
  var sel=(cfgOk&&d.secs.length)?'<select class="sec-pick" data-asig="'+esc(x.id)+'" aria-label="Sección de «'+esc(x.titulo)+'»"><option value="">Sin sección</option>'+d.secs.map(function(nm,k){return nm?'<option value="'+k+'"'+(d.asig[x.id]===k?" selected":"")+'>'+esc(nm)+'</option>':''}).join("")+'</select>':'';
  return '<label class="check-row"><input type="checkbox" data-nn="'+esc(x.id)+'"'+(on?" checked":"")+'> '+esc(x.titulo)+(other?' <span class="note" style="display:inline">(hoy en Vol. '+x.vol+' N.º '+x.numero+')</span>':'')+(x.publicada?'':' <span class="note" style="display:inline">(borrador)</span>')+'</label>'+sel}).join(""):'<p class="note">Todavía no hay notas para sumar.</p>')+'</fieldset>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="submit">Guardar número</button>'+(S.iss?'<button class="btn btn-line" type="button" data-act="iss-new">Cancelar</button>':'')+(S.iss&&S.iss._exists?'<button class="btn btn-danger" type="button" data-act="del-iss">Eliminar número</button>':'')+'</div></form>'+(S.iss&&S.iss._exists?avisoHTML(S.iss):'');
}
function ajustesHTML(){
 if(S.cfg===null)return '<p class="note">Los ajustes todavía no están instalados: corré <code>supabase/v9-muestra.sql</code> en el SQL Editor de Supabase.</p>';
 var on=S.cfg.muestra!=="off";
 return '<h2 class="adm-h">Modo de muestra</h2>'+
 '<p class="note">Ahora está <b>'+(on?"encendido":"apagado")+'</b>.</p>'+
 '<p class="note">'+(on?'Encendido: las notas de ejemplo se ven siempre, sumadas a las publicadas (cualquiera sea su cantidad), y los textos entre corchetes (fechas, ISSN, nombres, plazos) aparecen como recordatorio.':'Apagado: el sitio muestra solo lo que está publicado. Los textos entre corchetes y los bloques de ejemplo se ocultan. Si no hay notas, la portada lo dice.')+'</p>'+
 '<div class="ok-actions"><button class="btn btn-dark" type="button" data-act="toggle-muestra">'+(on?"Apagar el modo de muestra":"Encender el modo de muestra")+'</button></div>'+
 '<p class="note">El cambio lo ve todo el mundo al recargar la página.</p>'+teamHTML()+biosHTML();
}
/* equipo que figura en Nosotros: borrador en S.team hasta que se guarda */
function teamDraft(){
 if(!S.team){var l=null;try{l=JSON.parse((S.cfg&&S.cfg.equipo)||"null")}catch(e){}
  S.team=(Array.isArray(l)?l:(window.JR_TEAM?window.JR_TEAM.get():[])).map(function(x){return {rol:x.rol||"",nombre:x.nombre||"",email:x.email||""}})}
 return S.team;
}
function teamRead(){[].forEach.call(document.querySelectorAll("[data-eqrow]"),function(r){var x=S.team[+r.dataset.eqrow];if(!x)return;x.open=r.open;[].forEach.call(r.querySelectorAll("[data-eqf]"),function(i){x[i.dataset.eqf]=i.value.trim()})})}
/* una línea por persona; los campos se ven al abrirla */
function teamHTML(){
 var l=teamDraft(),roles=l.map(function(x){return x.rol}).filter(function(r,i,a){return r&&a.indexOf(r)===i});
 return '<h2 class="adm-h">Equipo</h2><p class="note">Se ve en «Nosotros». Con la misma función, aparecen juntas.</p>'+
 '<datalist id="eq-roles">'+roles.map(function(r){return '<option value="'+esc(r)+'">'}).join("")+'</datalist><div class="eq-list">'+
 l.map(function(x,i){return '<details class="eq-row" data-eqrow="'+i+'"'+(x.open?' open':'')+'><summary><span class="eq-n">'+esc(x.nombre||"Persona nueva")+'</span><span class="eq-r">'+esc(x.rol)+'</span></summary>'+
  [["rol","Función","text"],["nombre","Nombre","text"],["email","Email (opcional, queda público)","email"]].map(function(f){return '<div class="field"><label for="eq-'+f[0]+'-'+i+'">'+f[1]+'</label><input id="eq-'+f[0]+'-'+i+'" type="'+f[2]+'" data-eqf="'+f[0]+'" value="'+esc(x[f[0]])+'"'+(f[0]==="rol"?' list="eq-roles"':'')+'></div>'}).join("")+
  '<div class="ok-actions">'+(i?'<button class="btn btn-line sm" type="button" data-eq="up" data-i="'+i+'">Subir</button>':'')+'<button class="btn btn-line sm" type="button" data-eq="del" data-i="'+i+'">Quitar</button></div></details>'}).join("")+
 '</div><div class="ok-actions"><button class="btn btn-line sm" type="button" data-eq="add">Agregar persona</button><button class="btn btn-dark sm" type="button" data-eq="save">Guardar equipo</button></div>';
}
function teamAct(act,i){
 teamRead();var l=S.team;S.msg="";S.err="";
 if(act==="add"){l.push({rol:"",nombre:"",email:"",open:true});draw();var f=document.getElementById("eq-rol-"+(l.length-1));if(f)f.focus();return}
 if(act==="del"){l.splice(i,1);draw();return}
 if(act==="up"){l.splice(i-1,0,l.splice(i,1)[0]);draw();return}
 var keep=l.filter(function(x){return x.rol||x.nombre||x.email}).map(function(x){return {rol:x.rol,nombre:x.nombre,email:x.email}});
 var bad=keep.some(function(x){return !x.rol||!x.nombre})?"Cada persona necesita función y nombre.":keep.some(function(x){return x.email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x.email)})?"Revisá el email: no parece válido.":"";
 if(bad){S.err=bad;draw();var m=document.querySelector(".adm-msg");if(m)m.scrollIntoView({block:"center"});return}
 JR.adminSetting("equipo",JSON.stringify(keep)).then(function(){return load()}).then(function(){S.team=null;if(window.JR_TEAM)window.JR_TEAM.set(keep);say("Equipo guardado.")}).catch(fail);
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
 '<p class="note">Manda un mail personal a cada suscriptor confirmado ('+ok+'), con su enlace propio para darse de baja. Sale desde revista@juntoucema.com.ar. El plan gratis de Brevo permite 300 mails por día entre todos los envíos: si hay más, se mandan de a 80 y al volver a tocar el botón siguen con quienes faltan (el panel recuerda a quién ya le llegó).</p>'+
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
 '<p class="note">Para avisar de un número nuevo: pegá los mails copiados en «CCO» de un mail desde revista@ en Zoho, solo si son muy pocos (Zoho no permite boletines). Así no se personaliza la baja: pedí que respondan «baja» y borralos acá.</p>'+
 '<p class="note" id="subs-msg" role="status"></p>'+
 (S.suscr.length?'<details class="subs-det"'+(S.subsOpen?' open':'')+'><summary>Ver la lista ('+S.suscr.length+')</summary><ul class="adm-list">'+S.suscr.map(function(x){return '<li><div class="adm-row" style="cursor:default"><span class="ar-t">'+esc(x.email)+'</span><span class="ar-m">'+fecha(x.created_at)+'</span><span class="ar-s st-'+(x.confirmado?"publicado":"recibido")+'">'+(x.confirmado?"Confirmado":"Pendiente")+'</span></div><button class="btn btn-danger" type="button" style="min-height:2.25rem;margin:0 0 var(--s3)" data-delsub="'+esc(x.email)+'">Eliminar</button></li>'}).join("")+'</ul></details>':'<p class="list-empty">Todavía no hay suscriptores.</p>');
}
/* lectores: métricas de lectura y, debajo, suscriptores por mail */
function lectoresHTML(){
 return '<h2 class="adm-h">Lectura</h2>'+metricasHTML()+'<h2 class="adm-h">Suscriptores</h2>'+suscriptoresHTML();
}
document.addEventListener("toggle",function(e){if(e.target.classList&&e.target.classList.contains("subs-det"))S.subsOpen=e.target.open},true);
function metricasHTML(){
 if(S.stats===undefined)return '<p class="note">Cargando métricas…</p>';
 if(S.stats===null)return '<p class="note">Las métricas todavía no están instaladas: corré <code>supabase/v13-metricas.sql</code> en Supabase (SQL Editor).</p>';
 var tl=0,tk=0,tc=0;S.stats.forEach(function(x){tl+=+x.lectores;tk+=+x.likes;tc+=+x.completas});
 var rows=S.stats.length?'<div class="tbl-wrap" style="overflow-x:auto"><table class="adm-table" style="width:100%;border-collapse:collapse;font:400 .9375rem/1.4 var(--f-ui)"><thead><tr><th style="text-align:left;padding:.5rem">Nota</th><th style="padding:.5rem">Lectores</th><th style="padding:.5rem">Visitas</th><th style="padding:.5rem">Leídas completas (con cuenta)</th><th style="padding:.5rem">Me gusta</th></tr></thead><tbody>'+S.stats.map(function(x){return '<tr style="border-top:1px solid var(--linea)"><td style="padding:.5rem">'+esc(x.titulo)+'</td><td style="padding:.5rem;text-align:center">'+x.lectores+'</td><td style="padding:.5rem;text-align:center">'+x.visitas+'</td><td style="padding:.5rem;text-align:center">'+x.completas+'</td><td style="padding:.5rem;text-align:center">'+x.likes+'</td></tr>'}).join("")+'</tbody></table></div>':'<p class="note">Todavía no hay notas publicadas.</p>';
 return '<p class="note">'+tl+' lectores en total (un aparato cuenta una vez por nota y por día) · '+tc+' lecturas completas con cuenta · '+tk+' me gusta.</p>'+rows+
  '<h2 class="sec-head" style="margin-top:2rem">Resumen para el equipo</h2><div class="ok-actions"><button class="btn btn-line" type="button" data-act="dg" data-d="7">Últimos 7 días</button><button class="btn btn-line" type="button" data-act="dg" data-d="30">Últimos 30 días</button><button class="btn btn-dark" type="button" data-act="dg-send">Mandarme este resumen por mail</button></div>'+
  '<pre id="dg-out" style="white-space:pre-wrap;font:400 .9375rem/1.5 var(--f-ui);background:var(--papel2);padding:var(--s4)">'+esc(S.digest||"Elegí un período.")+'</pre><p class="note">Cada lunes llega solo si <code>pg_cron</code> está activado (ver <code>supabase/README.md</code>). El ranking de lectores usa los nombres de usuario; el mail nunca aparece.</p>';
}
function loadStats(){
 S.stats=undefined;draw();
 return JR.adminNoteStats().then(function(r){S.stats=r||[]},function(){S.stats=null}).then(draw);
}
/* pantalla actual (lista, detalle o editor): al cambiar de una a otra se va al tope; al seguir en la misma se conserva la posición */
function screenKey(){return S.tab+(S.tab==="envios"&&S.sel?":sub:"+S.sel.id:"")+(S.tab==="notas"&&S.ed?":ed:"+(S.ed.id||"nueva"):"")+(S.tab==="numeros"&&S.iss?":iss":"")}
function draw(){
 var b=box();if(!b)return;
 var y=window.pageYOffset,key=screenKey(),inList=!(S.sel||S.ed);
 if(S.lastKey!==undefined&&S.lastKey!==key){
  /* entrar a un detalle guarda dónde estabas; volver a la lista lo restaura */
  var wasList=S.lastList;
  if(!inList&&wasList){S.ret={tab:S.tab,y:y}}
  y=inList&&S.ret&&S.ret.tab===S.tab?S.ret.y:(inList?y:0);if(inList)S.ret=null;
 }
 S.lastKey=key;S.lastList=inList;
 if(S.tab==="notas"&&S.ed)syncEd();
 var h="";
 if(S.tab==="envios"&&S.sel){h=detailHTML(S.sel)}
 else if(S.tab==="notas"&&S.ed){h=editorHTML(S.ed)}
 else{h=tabsHTML()+(S.tab==="envios"?msgHTML()+enviosHTML():S.tab==="notas"?msgHTML()+notasHTML():S.tab==="lectores"?msgHTML()+lectoresHTML():S.tab==="ajustes"?msgHTML()+ajustesHTML():numerosHTML())}
 b.innerHTML=h;
 if(S.tab==="notas"&&S.ed)setupEditor();
 if(S.tab==="envios"&&S.sel)chkDraw();
 if(S.tab==="envios"&&S.sel){$("#a-hist").innerHTML=histHTML(S.hist);if(S.hist===null||S.hist===undefined)loadHist()}
 window.scrollTo(0,y);
 if(S.tab==="envios"&&S.sel){$$(".a-mat").forEach(function(a){JR.adminFileUrl(a.dataset.path).then(function(u){a.href=u}).catch(function(){a.textContent+=" (sin enlace)"})})}
 if(S.tab==="envios"&&S.sel&&S.sel.archivo&&!S.sel.enlace){
  var id=S.sel.id;JR.adminFileUrl(S.sel.archivo).then(function(u){var a=$("#a-file");if(a&&S.sel&&S.sel.id===id){a.href=u;a.textContent=S.sel.archivo_nombre||"Archivo adjunto"}}).catch(function(){var a=$("#a-file");if(a)a.textContent="No se pudo generar el enlace al archivo"});
 }
}

/* ---------- acciones ---------- */
function say(t){S.msg=t;S.err="";draw()}
function parseIssue(v){var p=String(v).split("-");return p.length===2?{vol:+p[0],numero:+p[1]}:{vol:null,numero:null}}
function noteFromForm(){
 var num=parseIssue($("#n-num").value),body=bodyNow(),words=body.trim()?body.trim().split(/\s+/).length:0;
 var mins=parseInt($("#n-min").value,10)||Math.max(1,Math.ceil(words/200));
 return {id:$("#n-id").value.trim()||slug($("#n-titulo").value),linea:$("#n-linea").value,nivel:+$("#n-nivel").value,rda:!!($("#n-rda")&&$("#n-rda").checked),titulo:$("#n-titulo").value.trim(),
  autor:$("#n-autor").value.trim()||null,tags:$("#n-tags").value.split(",").map(function(t){return t.trim()}).filter(Boolean),min:mins,
  resumen:$("#n-resumen").value.trim(),cuerpo:body.replace(/\r/g,""),vol:num.vol,numero:num.numero,publicada:$("#n-pub").checked,submission_id:S.ed&&S.ed.submission_id||null,portada_img:($("#n-portada").value.trim()||null),orden:S.ed?S.ed.orden:undefined};
}
function syncEd(){if(S.ed&&$("#note-form")){var keep=S.ed,v=noteFromForm();S.ed=Object.assign({},keep,v,{_exists:keep._exists})}}
function frontOrder(){var os=S.notes.map(function(n){return n.orden}).filter(function(o){return o!=null});return os.length?Math.min.apply(null,os)-10:0}
var prevT=0;
function updatePrev(){
 clearTimeout(prevT);prevT=setTimeout(function(){
  var c=$("#ed-count"),t=bodyNow();if(!c)return;
  var w=t.trim()?t.trim().split(/\s+/).length:0;
  c.textContent=w+" palabra"+(w===1?"":"s")+" · unos "+Math.max(1,Math.ceil(w/200))+" min de lectura";
 },150);
}
function bodyNow(){
 var ta=$("#n-cuerpo");if(!ta)return "";
 if(!S.textMode&&window.JRWys&&JRWys.isMounted()){JRWys.renumber();JRWys.sync()}
 return ta.value;
}
function setBody(t){
 var ta=$("#n-cuerpo");if(!ta)return;ta.value=t;
 if(!S.textMode&&window.JRWys&&JRWys.isMounted())JRWys.setText(t);
 updatePrev();
}
function putBody(text){
 if(!S.textMode&&window.JRWys&&JRWys.isMounted())JRWys.insertText(text);
 else insertAtCursor($("#n-cuerpo"),"\n\n"+text+"\n\n");
 updatePrev();
}
function grow(el){el.style.height="auto";el.style.height=el.scrollHeight+"px"}
function setupEditor(){
 var w=$("#wys");if(!w)return;
 setupSide();
 S.textMode=false;
 JRWys.mount(w,$("#n-cuerpo"),function(){updatePrev()});
 $$(".grow").forEach(grow);
 updatePrev();
 if(S.focusBody){S.focusBody=false}
}
function $$(s,r){return [].slice.call((r||document).querySelectorAll(s))}
function setHint(t){var h=$("#wys-hint");if(h)h.textContent=t||"Acá abajo escribís la nota tal como la va a ver el lector. Pasá el mouse por un botón para ver qué hace."}
function say2(t){var m=$("#img-msg");if(m)m.textContent=t}
function tableText(c,r){
 var head="|"+Array(c+1).join(" Título |"),sep="|"+Array(c+1).join(" --- |"),row="|"+Array(c+1).join("   |");
 return [head,sep].concat(Array(r).fill(row)).join("\n");
}
function mathHTML(tex,disp){var e=esc(tex);return disp?'<div class="jr-math blk" data-tex="'+e+'" data-display="1" contenteditable="false">'+e+'</div>':'<span class="jr-math" data-tex="'+e+'" contenteditable="false">'+e+'</span>'}
function setMode(text){
 var ta=$("#n-cuerpo"),w=$("#wys"),bt=$('[data-cmd="modo"]');if(!ta||!w)return;
 if(!S.textMode){bodyNow();w.hidden=true;ta.hidden=false;S.textMode=true;ta.style.minHeight="22rem";if(bt)bt.textContent="Volver al editor visual";var c=$("#wys-ctx");if(c)c.hidden=true;setHint("Estás viendo la nota en texto. Tocá «Volver al editor visual» para seguir escribiendo como se ve.")}
 else{JRWys.setText(ta.value);ta.hidden=true;w.hidden=false;S.textMode=false;if(bt)bt.textContent="Ver como texto";setHint()}
}
function editMath(el){
 var cur=el.getAttribute("data-tex")||"",v=ask("Ecuación en LaTeX (por ejemplo \\frac{a}{b}). Vacío = no cambiar:",cur);
 if(v==null)return;v=v.trim();if(!v)return;
 el.setAttribute("data-tex",v);el.textContent=v;el.removeAttribute("data-ok");el.classList.remove("err");
 JRWys.sync();window.JRRenderMath&&window.JRRenderMath();
}
function ctxUpdate(){
 var c=$("#wys-ctx");if(!c||S.textMode||!window.JRWys||!JRWys.isMounted())return;
 var w=$("#wys"),el=$(".wys-sel",w),tbl=JRWys.inside(".tbl"),h="";
 var target=el||(tbl&&(tbl.closest(".tblfig")||tbl));
 if(!target){c.hidden=true;c.innerHTML="";return}
 var cl=target.classList,isMath=cl.contains("jr-math"),blk=cl.contains("blk"),isDeco=cl.contains("deco-w");
 var label=isMath?"Ecuación":cl.contains("fig")?"Imagen":cl.contains("video")?"Video":cl.contains("tuit")?"Tuit":isDeco?"Adorno":(cl.contains("tblfig")||cl.contains("tbl"))?"Tabla":cl.contains("fnref")?"Nota al pie":"Bloque";
 function grp(prefix,cur,opts){return '<span class="ctx-g" role="group" aria-label="'+(prefix==="al"?"Alineación":"Tamaño")+'">'+opts.map(function(o){return '<button class="btn btn-line sm" type="button" data-ctx="'+prefix+':'+o[0]+'" aria-pressed="'+(cur===o[0])+'">'+o[1]+'</button>'}).join("")+'</span>'}
 h='<span class="tb-l">'+label+'</span>';
 if(isMath)h+='<button class="btn btn-line sm" type="button" data-ctx="mathedit">Editar ecuación</button>';
 if(isMath&&blk)h+='<button class="btn btn-line sm" type="button" data-ctx="eqn">'+(target.getAttribute("data-eq")?"Número: ("+target.getAttribute("data-eq")+")":"Numerar")+'</button>';
 if(isDeco||(isMath&&blk))h+=grp("al",target.getAttribute("data-align")||"centro",[["izquierda","Izquierda"],["centro","Centro"],["derecha","Derecha"]]);
 if(cl.contains("fig")){var cw=+target.getAttribute("data-w")||100;
  h+='<span class="tb-l" aria-live="polite">Ancho '+cw+'% · tirá de las esquinas</span>'+grp("fw",String(cw),[["30","30%"],["50","50%"],["75","75%"],["100","Ancho completo"]])+
  grp("al",target.getAttribute("data-align")||"centro",[["izquierda","Izquierda"],["centro","Centro"],["derecha","Derecha"]]);}
 if(isDeco)h+=grp("sz",target.getAttribute("data-size")||"mediano",[["chico","Chico"],["mediano","Mediano"],["grande","Grande"]]);
 if(tbl&&JRWys.inside("td,th"))h+='<button class="btn btn-line sm" type="button" data-ctx="row+">Agregar fila</button><button class="btn btn-line sm" type="button" data-ctx="row-">Quitar fila</button><button class="btn btn-line sm" type="button" data-ctx="col+">Agregar columna</button><button class="btn btn-line sm" type="button" data-ctx="col-">Quitar columna</button>';
 if(!cl.contains("fnref")){
  if(target.parentNode===w)h+='<button class="btn btn-line sm" type="button" data-ctx="up">Subir</button><button class="btn btn-line sm" type="button" data-ctx="down">Bajar</button>';
  h+='<button class="btn btn-line sm" type="button" data-ctx="del">Quitar</button>';
 }
 if(isDeco||(isMath&&blk)||cl.contains("video")||cl.contains("tuit"))h+='<span class="tb-l" style="margin-left:var(--s3)">También podés arrastrarlo</span>';
 c.innerHTML=h;c.hidden=false;c.__t=target;
}
window.JRWysEvents=function(k){
 if(k==="ctx")return ctxUpdate();
 if(k==="link")return runCmd("a");
};
function ask(m,d){if(window.JRWys&&JRWys.isMounted()&&!S.textMode)JRWys.hold();var v=window.prompt(m,d);if(window.JRWys)JRWys.release();return v}
function linkCmd(){
 if(S.textMode){wrapSel($("#n-cuerpo"),"a");return}
 var url=(ask("Pegá el enlace (https://…):")||"").trim();if(!url)return;
 if(!/^(https?:\/\/|mailto:)/.test(url)){say2("El enlace tiene que empezar con https:// o mailto:");return}
 var s=getSelection(),collapsed=!s.rangeCount||s.getRangeAt(0).collapsed;
 if(collapsed){var tx=(ask("Texto del enlace:")||"").trim();if(!tx)return;JRWys.insertInline('<a href="'+esc(url)+'">'+esc(tx)+'</a>')}
 else JRWys.exec("createLink",url);
}
function runCmd(c){
 var tm=S.textMode;
 if(c==="modo")return setMode();
 if(c==="a")return linkCmd();
 if(c==="word"){$("#docx-file").value="";$("#docx-file").click();return}
 if(c==="ins"){var ip=$("#ins-panel");ip.hidden=!ip.hidden;var ib=$('[data-cmd="ins"]');if(ib)ib.setAttribute("aria-expanded",String(!ip.hidden));return}
 if(c==="deco"){var dp=$("#deco-panel");dp.hidden=!dp.hidden;return}
 if(["b","i","u","s","h","h3","h4","h5","q","l"].indexOf(c)>-1&&tm){wrapSel($("#n-cuerpo"),({h3:"t",h4:"t3",h5:"t4"})[c]||c);return}
 if(c==="b")return JRWys.exec("bold");
 if(c==="i")return JRWys.exec("italic");
 if(c==="u")return JRWys.exec("underline");
 if(c==="s")return JRWys.exec("strikeThrough");
 if(c==="h"){JRWys.restore();return JRWys.exec("formatBlock",JRWys.inside("h1,h2")?"<p>":"<h2>")}
 if(c==="h3"||c==="h4"||c==="h5"){JRWys.restore();return JRWys.exec("formatBlock",JRWys.inside(c)?"<p>":"<"+c+">")}
 if(c==="q"){JRWys.restore();return JRWys.exec("formatBlock",JRWys.inside("blockquote")?"<p>":"<blockquote>")}
 if(c==="l")return JRWys.exec("insertUnorderedList");
 if(c==="o"){if(tm){putBody("1. ");return}return JRWys.exec("insertOrderedList")}
 if(c==="img"){S.imgMode="img-body";$("#img-file").value="";$("#img-file").click();return}
 if(c==="video"){
  var vu=(ask("Pegá el enlace del video (YouTube o Vimeo):")||"").trim();if(!vu)return;
  if(!/^https:\/\/((www\.|m\.)?youtube\.com\/|youtu\.be\/|(www\.)?vimeo\.com\/)/.test(vu)){say2("Ese enlace no es de YouTube ni de Vimeo, o no empieza con https.");return}
  putBody("@video "+vu);say2("Video insertado.");return}
 if(c==="tuit"){
  var tu=(ask("Pegá el enlace del tuit (x.com o twitter.com, con /status/):")||"").trim();if(!tu)return;
  if(!/^https:\/\/(www\.|mobile\.)?(twitter|x)\.com\/\w{1,15}\/status\/\d{5,25}/.test(tu)){say2("Ese enlace no parece un tuit. Tiene que ser así: https://x.com/usuario/status/123…");return}
  putBody("@tuit "+tu);say2("Tuit insertado. En el sitio se carga desde X.");return}
 if(c==="tabla"){
  var q=(ask("¿Cuántas columnas y filas? Escribí por ejemplo 3x4 (3 columnas, 4 filas de datos).","3x3")||"").trim();if(!q)return;
  var m=/^(\d{1,2})\s*[x×]\s*(\d{1,2})$/i.exec(q);
  if(!m||+m[1]<1||+m[1]>8||+m[2]<1||+m[2]>30){say2("Escribilo así: 3x4. Hasta 8 columnas y 30 filas.");return}
  putBody(tableText(+m[1],+m[2]));return}
 if(c==="eq"||c==="eqb"){
  var tex=(ask("Escribí la ecuación en LaTeX. Ejemplos: x_1^2 + y^2   ·   \\frac{a}{b}   ·   \\sum_{i=1}^{n} x_i","")||"").trim();if(!tex)return;
  if(c==="eqb"){var num=(ask("Número de la ecuación (opcional). Si la numerás, queda a la derecha y se puede citar. Dejalo vacío para no numerarla:","")||"").trim().replace(/[^\w.-]/g,"");putBody("$$"+tex+"$$"+(num?" {n="+num+"}":""))}
  else if(tm)insertAtCursor($("#n-cuerpo"),"$"+tex+"$");
  else JRWys.insertInline(mathHTML(tex,false));
  updatePrev();return}
 if(c==="eqref"){
  var rn=(ask("¿A qué ecuación te referís? Escribí su número (por ejemplo 1):","")||"").trim().replace(/[^\w.-]/g,"");if(!rn)return;
  if(tm)insertAtCursor($("#n-cuerpo"),"[eq:"+rn+"]");
  else JRWys.insertInline('<span class="eqref" data-eq="'+rn+'" contenteditable="false">('+rn+')</span>');
  updatePrev();return}
 if(c==="nota"){
  if(tm){var ta=$("#n-cuerpo"),ids=(ta.value.match(/\[\^(\d+)\]/g)||[]).map(function(x){return parseInt(x.slice(2),10)}),id=(ids.length?Math.max.apply(null,ids):0)+1;insertAtCursor(ta,"[^"+id+"]");ta.value=ta.value.replace(/\s*$/,"")+"\n\n[^"+id+"]: ";say2("Escribí la nota al final, después de «[^"+id+"]:».");return}
  var li=JRWys.insertFootnote();JRWys.caretTo(li,false);say2("Escribí la nota al pie abajo de todo, en el lugar que se abrió.");updatePrev();return}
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
  var mark={h:"## ",t:"### ",t3:"#### ",t4:"##### ",q:"> ",l:"- "}[k];if(!mark)return;
  var ls=a-(v.lastIndexOf("\n",a-1)+1),from=a-ls,lines=v.slice(from,b).split("\n").map(function(l){return l.replace(/^(#{2,5} |> |- )/,"")});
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
/* ---------- Ecuaciones de Word (OMML) → LaTeX ----------
   mammoth ignora las ecuaciones. Antes de leer el .docx se abre su word/document.xml, cada ecuación se reemplaza por una marca
   de texto y se convierte a LaTeX por separado; al final la marca se cambia por $…$ (o $$…$$ si estaba sola en su párrafo). */
var MNS="http://schemas.openxmlformats.org/officeDocument/2006/math",WNS="http://schemas.openxmlformats.org/wordprocessingml/2006/main";
function mKids(el,ln){return [].filter.call(el.children,function(c){return c.namespaceURI===MNS&&c.localName===ln})}
function mSub(el,ln){var k=mKids(el,ln)[0];return k?mAll(k):""}
function mProp(el,pr,ln){var p=mKids(el,pr)[0];if(!p)return null;var k=mKids(p,ln)[0];return k?(k.getAttributeNS(MNS,"val")||k.getAttribute("m:val")||""):null}
function mGrp(x){x=String(x).trim();return x===""?"{}":(/^\\?[A-Za-z0-9]$/.test(x)&&x.length===1?x:"{"+x+"}")}
function mTxt(s){return s.replace(/\\/g,"\\backslash ").replace(/([{}&%#_^])/g,"\\$1").replace(/\$/g,"\\mathdollar ").replace(/~/g,"\\sim ").replace(/\u00a0/g," ")}
var MFUN={sin:1,cos:1,tan:1,cot:1,sec:1,csc:1,log:1,ln:1,exp:1,lim:1,max:1,min:1,sup:1,inf:1,det:1,arg:1,sinh:1,cosh:1,tanh:1,arcsin:1,arccos:1,arctan:1};
var MACC={"\u0302":"hat","^":"hat","\u0303":"tilde","~":"tilde","\u0304":"bar","\u00af":"bar","\u0305":"bar","\u0307":"dot","\u0308":"ddot","\u20d7":"vec","\u2192":"vec","\u030c":"check","\u0306":"breve","\u0301":"acute","\u0300":"grave"};
function mDelim(c,open){if(c==="")return ".";if(c==="{")return "\\{";if(c==="}")return "\\}";if(c==="\u27e8")return "\\langle ";if(c==="\u27e9")return "\\rangle ";if(c==="\u2016")return "\\Vert ";if(c==="\u230a")return "\\lfloor ";if(c==="\u230b")return "\\rfloor ";if(c==="\u2308")return "\\lceil ";if(c==="\u2309")return "\\rceil ";return c}
function mRun(n){
 var t=[].filter.call(n.children,function(c){return c.localName==="t"}).map(function(c){return c.textContent}).join(""),pr=mKids(n,"rPr")[0],nor=pr&&mKids(pr,"nor")[0],sty=pr&&mKids(pr,"sty")[0],sv=sty&&(sty.getAttributeNS(MNS,"val")||sty.getAttribute("m:val"));
 if(!t)return "";
 if(nor)return "\\text{"+mTxt(t)+"}";
 var e=mTxt(t);
 if(sv==="p")return "\\mathrm{"+e+"}";
 if(sv==="b")return "\\mathbf{"+e+"}";
 if(sv==="bi")return "\\boldsymbol{"+e+"}";
 return e;
}
function mNode(n){
 if(n.nodeType!==1)return "";
 if(n.namespaceURI!==MNS)return [].map.call(n.childNodes,mNode).join("");
 switch(n.localName){
  case "r":return mRun(n);
  case "f":{var ty=mProp(n,"fPr","type"),a=mSub(n,"num"),b=mSub(n,"den");
   if(ty==="noBar")return "\\binom"+mGrp(a)+mGrp(b);if(ty==="lin")return a+"/"+b;return "\\frac"+mGrp(a)+mGrp(b)}
  case "sSup":return mGrp(mSub(n,"e"))+"^"+mGrp(mSub(n,"sup"));
  case "sSub":return mGrp(mSub(n,"e"))+"_"+mGrp(mSub(n,"sub"));
  case "sSubSup":return mGrp(mSub(n,"e"))+"_"+mGrp(mSub(n,"sub"))+"^"+mGrp(mSub(n,"sup"));
  case "sPre":return "{}_"+mGrp(mSub(n,"sub"))+"^"+mGrp(mSub(n,"sup"))+mGrp(mSub(n,"e"));
  case "rad":{var hide=mProp(n,"radPr","degHide"),deg=mSub(n,"deg").trim();return "\\sqrt"+((deg&&hide!=="1"&&hide!=="on"&&hide!=="true")?"["+deg+"]":"")+"{"+mSub(n,"e")+"}"}
  case "nary":{
   var chr=mProp(n,"naryPr","chr"),op={"\u2211":"\\sum","\u220f":"\\prod","\u2210":"\\coprod","\u222b":"\\int","\u222c":"\\iint","\u222d":"\\iiint","\u222e":"\\oint","\u22c3":"\\bigcup","\u22c2":"\\bigcap","\u22c1":"\\bigvee","\u22c0":"\\bigwedge"}[chr==null||chr===""?"\u222b":chr]||"\\sum";
   var sh=mProp(n,"naryPr","subHide"),ph=mProp(n,"naryPr","supHide"),lo=mSub(n,"sub").trim(),up=mSub(n,"sup").trim(),r=op;
   if(lo&&sh!=="1"&&sh!=="on"&&sh!=="true")r+="_"+mGrp(lo);
   if(up&&ph!=="1"&&ph!=="on"&&ph!=="true")r+="^"+mGrp(up);
   return r+" "+mGrp(mSub(n,"e"))}
  case "d":{
   var bc=mProp(n,"dPr","begChr"),ec=mProp(n,"dPr","endChr"),sc=mProp(n,"dPr","sepChr"),es=mKids(n,"e").map(mAll);
   bc=bc==null?"(":bc;ec=ec==null?")":ec;sc=sc==null||sc===""?"|":sc;
   return "\\left"+mDelim(bc)+es.join(sc==="|"?"\\middle|":sc)+"\\right"+mDelim(ec)}
  case "func":{var fn=mSub(n,"fName").trim(),ar=mSub(n,"e"),name=fn.replace(/\\mathrm\{|\\text\{|[{}]/g,"");
   return (MFUN[name]?"\\"+name:"\\operatorname{"+name+"}")+" "+mGrp(ar)}
  case "acc":{var ch=mProp(n,"accPr","chr"),cmd=MACC[ch==null?"\u0302":ch]||"hat";return "\\"+cmd+mGrp(mSub(n,"e"))}
  case "bar":{var pos=mProp(n,"barPr","pos");return (pos==="bot"?"\\underline":"\\overline")+mGrp(mSub(n,"e"))}
  case "limLow":return "\\underset"+mGrp(mSub(n,"lim"))+mGrp(mSub(n,"e"));
  case "limUpp":return "\\overset"+mGrp(mSub(n,"lim"))+mGrp(mSub(n,"e"));
  case "groupChr":{var gc=mProp(n,"groupChrPr","chr"),gp=mProp(n,"groupChrPr","pos"),ge=mSub(n,"e");return (gc==="\u23de"||(gp==="top"&&gc!=="\u23df"))?"\\overbrace"+mGrp(ge):"\\underbrace"+mGrp(ge)}
  case "m":return "\\begin{matrix}"+mKids(n,"mr").map(function(r){return mKids(r,"e").map(mAll).join(" & ")}).join(" \\\\ ")+"\\end{matrix}";
  case "eqArr":return "\\begin{aligned}"+mKids(n,"e").map(mAll).join(" \\\\ ")+"\\end{aligned}";
  case "rPr":case "ctrlPr":case "fPr":case "dPr":case "naryPr":case "radPr":case "accPr":case "barPr":case "mPr":case "eqArrPr":case "limLowPr":case "limUppPr":case "sSupPr":case "sSubPr":case "sSubSupPr":case "sPrePr":case "funcPr":case "groupChrPr":case "boxPr":case "phantPr":case "oMathParaPr":return "";
  default:return mAll(n);
 }
}
function mAll(n){return [].map.call(n.childNodes,mNode).join("")}
function ommlToTex(el){return mAll(el).replace(/\|/g,"\\vert ").replace(/\s+/g," ").trim()}

/* mínimo lector/escritor de .zip (los .docx lo son): solo reemplaza word/document.xml, el resto se copia tal cual */
var CRC_T=null;
function crc32(u8){
 if(!CRC_T){CRC_T=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;CRC_T[n]=c>>>0}}
 var c2=0xFFFFFFFF;for(var i=0;i<u8.length;i++)c2=CRC_T[(c2^u8[i])&255]^(c2>>>8);return (c2^0xFFFFFFFF)>>>0;
}
function zipRead(buf){
 var u=new Uint8Array(buf),dv=new DataView(buf),e=-1;
 for(var i=u.length-22;i>=Math.max(0,u.length-70000);i--){if(dv.getUint32(i,true)===0x06054b50){e=i;break}}
 if(e<0)throw new Error("zip");
 var cnt=dv.getUint16(e+10,true),off=dv.getUint32(e+16,true),ents=[];
 for(var k=0;k<cnt;k++){
  if(dv.getUint32(off,true)!==0x02014b50)throw new Error("zip");
  var nl=dv.getUint16(off+28,true),xl=dv.getUint16(off+30,true),cl=dv.getUint16(off+32,true),lo=dv.getUint32(off+42,true),csize=dv.getUint32(off+20,true);
  var en={flags:dv.getUint16(off+8,true),method:dv.getUint16(off+10,true),crc:dv.getUint32(off+16,true),csize:csize,usize:dv.getUint32(off+24,true),nameBytes:u.slice(off+46,off+46+nl)};
  en.name=new TextDecoder().decode(en.nameBytes);
  var lnl=dv.getUint16(lo+26,true),lxl=dv.getUint16(lo+28,true),ds=lo+30+lnl+lxl;
  en.data=u.slice(ds,ds+csize);ents.push(en);off+=46+nl+xl+cl;
 }
 return ents;
}
function zipWrite(ents){
 var parts=[],cd=[],off=0;
 function hdr(len){return new DataView(new ArrayBuffer(len))}
 ents.forEach(function(en){
  var fl=en.flags&0x0800,lh=hdr(30);
  lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint16(6,fl,true);lh.setUint16(8,en.method,true);lh.setUint32(14,en.crc,true);lh.setUint32(18,en.csize,true);lh.setUint32(22,en.usize,true);lh.setUint16(26,en.nameBytes.length,true);
  parts.push(new Uint8Array(lh.buffer),en.nameBytes,en.data);
  var ch=hdr(46);
  ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint16(8,fl,true);ch.setUint16(10,en.method,true);ch.setUint32(16,en.crc,true);ch.setUint32(20,en.csize,true);ch.setUint32(24,en.usize,true);ch.setUint16(28,en.nameBytes.length,true);ch.setUint32(42,off,true);
  cd.push(new Uint8Array(ch.buffer),en.nameBytes);
  off+=30+en.nameBytes.length+en.csize;
 });
 var cds=0;cd.forEach(function(x){cds+=x.length});
 var ee=hdr(22);ee.setUint32(0,0x06054b50,true);ee.setUint16(8,ents.length,true);ee.setUint16(10,ents.length,true);ee.setUint32(12,cds,true);ee.setUint32(16,off,true);
 var all=parts.concat(cd,[new Uint8Array(ee.buffer)]),tot=0;all.forEach(function(x){tot+=x.length});
 var out=new Uint8Array(tot),p=0;all.forEach(function(x){out.set(x,p);p+=x.length});
 return out.buffer;
}
function inflateRaw(u8){return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer().then(function(b){return new Uint8Array(b)})}
/* devuelve {buf, eqs:[latex]} ; si algo falla, devuelve el archivo original sin ecuaciones */
function prepareDocx(buf){
 var orig={buf:buf,eqs:[]};
 if(typeof DecompressionStream==="undefined")return Promise.resolve(orig);
 var ents;try{ents=zipRead(buf)}catch(e){return Promise.resolve(orig)}
 var de=ents.filter(function(x){return x.name==="word/document.xml"})[0];if(!de)return Promise.resolve(orig);
 var get=de.method===0?Promise.resolve(de.data):(de.method===8?inflateRaw(de.data):Promise.reject());
 return get.then(function(u8){
  var xml=new TextDecoder().decode(u8);
  if(xml.indexOf("<m:oMath")<0)return orig;
  var doc=new DOMParser().parseFromString(xml,"application/xml");
  if(doc.getElementsByTagName("parsererror").length)return orig;
  var eqs=[];
  function run(txt){
   var r=doc.createElementNS(WNS,"w:r"),t=doc.createElementNS(WNS,"w:t");t.setAttributeNS("http://www.w3.org/XML/1998/namespace","xml:space","preserve");t.textContent=txt;r.appendChild(t);return r;
  }
  function marks(list){return list.map(function(m){var tex=ommlToTex(m);if(!tex)return null;eqs.push(tex);return run("\u27e6JRM"+(eqs.length-1)+"\u27e7")}).filter(Boolean)}
  [].slice.call(doc.getElementsByTagNameNS(MNS,"oMathPara")).forEach(function(p){
   var rs=marks([].filter.call(p.children,function(c){return c.localName==="oMath"}));
   rs.forEach(function(r){p.parentNode.insertBefore(r,p)});p.parentNode.removeChild(p);
  });
  [].slice.call(doc.getElementsByTagNameNS(MNS,"oMath")).forEach(function(m){
   if(!m.parentNode)return;
   var rs=marks([m]);rs.forEach(function(r){m.parentNode.insertBefore(r,m)});m.parentNode.removeChild(m);
  });
  var nx=new TextEncoder().encode(new XMLSerializer().serializeToString(doc));
  de.data=nx;de.method=0;de.csize=nx.length;de.usize=nx.length;de.crc=crc32(nx);
  return {buf:zipWrite(ents),eqs:eqs};
 }).catch(function(){return orig});
}
function mdWrap(s,m){var lead=s.match(/^\s*/)[0],trail=s.match(/\s*$/)[0],core=s.trim();return (core&&core.replace(/\u0001IMG:[^\u0001]*\u0001/g,"").trim())?lead+m+core+m+trail:s}
function mdInline(n){
 if(n.nodeType===3)return n.nodeValue.replace(/\s+/g," ").replace(/\$/g,"\\$");
 if(n.nodeType!==1)return "";
 var t=n.tagName.toLowerCase();
 if(t==="img")return "\u0001IMG:"+(n.getAttribute("src")||"")+"\u0001";
 if(t==="br")return " ";
 var inner=[].map.call(n.childNodes,mdInline).join("");
 if(t==="strong"||t==="b")return mdWrap(inner,"**");
 if(t==="em"||t==="i")return mdWrap(inner,"*");
 if(t==="u")return mdWrap(inner,"++");
 if(t==="s"||t==="strike")return mdWrap(inner,"~~");
 if(t==="a"){
  var h0=n.getAttribute("href")||"",fm;
  if(/^#footnote-ref-/.test(h0))return "";
  if((fm=/^#footnote-(\d+)$/.exec(h0)))return "[^"+fm[1]+"]";
 }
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
   if(i%2===1){if(part)out.push({img:part})}else{part=part.trim();if(part&&!/^[*+~_\s]+$/.test(part))out.push(part)}
  });
 }
 var top=6;[].forEach.call(d.body.children,function(el){if(/^h[1-6]$/.test(el.tagName.toLowerCase())&&!el.classList.contains("doc-title")){var lv=+el.tagName.charAt(1);if(lv<top)top=lv}});
 [].forEach.call(d.body.children,function(el,idx){
  var t=el.tagName.toLowerCase();
  if(/^h[1-6]$/.test(t)){
   var x=mdInline(el).replace(/\*\*|\+\+|~~/g,"").replace(/\s+/g," ").trim().replace(/[.:]+$/,"").trim();if(!x)return;
   if(el.classList.contains("doc-title")&&!titulo)titulo=x.replace(/\*/g,"");
   else if(!titulo&&!out.length&&t==="h1")titulo=x.replace(/\*/g,"");
   else out.push("#".repeat(Math.min(5,Math.max(2,+t.charAt(1)-top+2)))+" "+x);
  }else if(t==="ol"&&el.querySelector("li[id^='footnote-']")){
   var defs=[].map.call(el.querySelectorAll("li[id^='footnote-']"),function(li){var m=/^footnote-(\d+)$/.exec(li.id);return m?"[^"+m[1]+"]: "+ownText(li):""}).filter(Boolean);
   if(defs.length)out.push(defs.join("\n"));
  }else if(t==="ul"||t==="ol"){
   var items=[].map.call(el.querySelectorAll("li"),ownText).filter(Boolean);
   if(items.length)out.push(items.map(function(x,i){return t==="ol"?(i+1)+". "+x:"- "+x}).join("\n"));
  }else if(t==="blockquote"){
   var q=mdInline(el).replace(/\s+/g," ").trim();if(q)out.push("> "+q);
  }else if(t==="table"){
   var trs=[].map.call(el.querySelectorAll("tr"),function(tr){return [].map.call(tr.children,function(c){return mdInline(c).replace(/\u0001IMG:[^\u0001]*\u0001/g,"").replace(/\s+/g," ").trim().replace(/\|/g,"\\|")})}).filter(function(r){return r.length});
   if(trs.length){
    var w=Math.max.apply(null,trs.map(function(r){return r.length}));
    trs=trs.map(function(r){while(r.length<w)r.push("");return "| "+r.join(" | ")+" |"});
    trs.splice(1,0,"| "+Array(w+1).join("--- | ").trim()+(w?"":""));
    out.push(trs.join("\n"));
   }
  }else{pushText(mdInline(el))}
 });
 return {titulo:titulo,blocks:out};
}
function b64Blob(b64,type){var bin=atob(b64),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Blob([u],{type:type||"image/png"})}
/* «Figura 4» + título en cursiva + imagen (o tabla) → un solo pie de figura: «Figura 4. Título.» */
function foldCaptions(bl){
 var out=[];
 for(var i=0;i<bl.length;i++){
  var b=bl[i],m=typeof b==="string"&&/^\*\*((?:Figura|Tabla|Gráfico|Grafico|Cuadro|Mapa|Imagen|Foto|Ilustración)\s+\d+)[.:]?\*\*$/i.exec(b.trim());
  if(m){
   var j=i+1,cap="";
   if(typeof bl[j]==="string"&&/^\*[^*].*\*$/.test(bl[j].trim())){cap=bl[j].trim().slice(1,-1).replace(/\*/g,"").trim();j++}
   var t=bl[j];
   if(t&&typeof t==="object"&&t.img){out.push({img:t.img,cap:m[1]+(cap?". "+cap:"")});i=j;continue}
   if(typeof t==="string"&&t.charAt(0)==="|"){out.push(": "+m[1]+(cap?". "+cap:"")+"\n"+t);i=j;continue}
  }
  out.push(b);
 }
 return out;
}
function importDocx(buf,say){
 var imgs=[],eqs=[];
 return prepareDocx(buf).then(function(pp){
  eqs=pp.eqs;
  return loadMammoth().then(function(M){
   say("Leyendo el Word…");
   return M.convertToHtml({arrayBuffer:pp.buf},{
    styleMap:["u => u","strike => s","p[style-name='Title'] => h1.doc-title:fresh","p[style-name='Título'] => h1.doc-title:fresh","p[style-name='Quote'] => blockquote:fresh","p[style-name='Cita'] => blockquote:fresh","p[style-name='Intense Quote'] => blockquote:fresh","p[style-name='Subtitle'] => h1:fresh","p[style-name='Subtítulo'] => h1:fresh"],
    convertImage:M.images.imgElement(function(im){return im.read("base64").then(function(b){var id="jr-img-"+imgs.length;imgs.push({id:id,b:b,ct:im.contentType});return {src:id}})})
   });
  });
 }).then(function(r){
  var res=htmlToBlocks(r.value),urls={},skipped=0,chain=Promise.resolve();
  res.blocks=foldCaptions(res.blocks);
  imgs.forEach(function(im,i){
   chain=chain.then(function(){say("Subiendo imagen "+(i+1)+" de "+imgs.length+"…");return compress(b64Blob(im.b,im.ct))}).then(function(o){return JR.uploadImage(o.blob)}).then(function(u){urls[im.id]=u},function(){skipped++});
  });
  return chain.then(function(){
   var body=res.blocks.map(function(b){
    if(typeof b==="string"){
     var sole=/^\u27e6JRM(\d+)\u27e7$/.exec(b.trim());
     if(sole&&eqs[+sole[1]]!=null)return "$$"+eqs[+sole[1]]+"$$";
     return b.replace(/\u27e6JRM(\d+)\u27e7/g,function(m,i){return eqs[+i]!=null?"$"+eqs[+i]+"$":""});
    }
    return urls[b.img]?"!["+String(b.cap||"").replace(/[\[\]]/g," ")+"]("+urls[b.img]+")":"";
   }).filter(Boolean).join("\n\n");
   /* ecuaciones numeradas: «(3)» en el texto pasa a ser una referencia navegable a la ecuación 3 */
   var EQL=/^\$\$[\s\S]+\$\$(\s*\(\d{1,3}\))?$|^[^$]{0,14}\$[^$]+\$\s*\(\d{1,3}\)$/,labs={},parts=body.split("\n\n");
   parts.forEach(function(p){var q=/\((\d{1,3})\)\s*$/.exec(p);if(q&&EQL.test(p.trim()))labs[q[1]]=1});
   if(Object.keys(labs).length)body=parts.map(function(p){if(EQL.test(p.trim())||/^(!\[|\||@|\[\^|#|:)/.test(p))return p;return p.replace(/\((\d{1,3})\)/g,function(m,k){return labs[k]?"[eq:"+k+"]":m})}).join("\n\n");
   return {titulo:res.titulo,cuerpo:body,imgs:imgs.length-skipped,skipped:skipped,avisos:(r.messages||[]).length,eqs:eqs.length};
  });
 });
}
function insertAtCursor(ta,txt){var p=ta.selectionStart==null?ta.value.length:ta.selectionStart;ta.value=ta.value.slice(0,p)+txt+ta.value.slice(ta.selectionEnd==null?p:ta.selectionEnd);ta.focus();ta.selectionStart=ta.selectionEnd=p+txt.length}
function sqlHint(e){var m=(e&&e.message)||"";return /portada_img|orden|imagenes|bucket/i.test(m)?"Falta instalar lo nuevo en Supabase: corré supabase/v7-imagenes-orden.sql en el SQL Editor y probá de nuevo.":m}
function uniqueId(base){var id=base,k=2;while(S.notes.some(function(n){return n.id===id}))id=base+"-"+k++;return id}
document.addEventListener("change",function(e){
 var c=e.target.closest&&e.target.closest("[data-pick]");if(!c)return;
 S.pick[c.dataset.pick]=c.checked;draw();
});
document.addEventListener("keydown",function(e){var m=e.target.closest&&e.target.closest(".chk-m[data-r]");if(m&&(e.key==="Enter"||e.key===" ")){e.preventDefault();m.click()}});
document.addEventListener("click",function(e){
 var b=box();if(!b||!b.contains(e.target))return;
 var cm=e.target.closest(".chk-m[data-r]");   /* pasaje marcado en los chequeos: muestra el motivo */
 if(cm){var cw=$("#chk-why");if(cw)cw.textContent=cm.dataset.r||"";return}
 var t=e.target.closest("button,a");if(!t)return;
 if(t.dataset.st){sideShow(t.dataset.st);return}
 if(t.dataset.mat){matInsert(t.dataset.mat);return}
 if(t.dataset.bk){
  var kk=t.dataset.bk,all=S.notes;
  if(kk==="all"||kk==="pubs"||kk==="drafts"||kk==="none"){S.pick={};all.forEach(function(n){if(kk==="all"||(kk==="pubs"&&n.publicada)||(kk==="drafts"&&!n.publicada))S.pick[n.id]=true});draw();return}
  var ids=Object.keys(S.pick).filter(function(k){return S.pick[k]});if(!ids.length)return;
  var patch=null,msg="";
  if(kk==="publish"){patch={publicada:true};msg="Publicadas."}
  else if(kk==="unpublish"){if(!sure("¿Pasar a borrador "+ids.length+" nota(s)? Dejan de verse en el sitio."))return;patch={publicada:false};msg="Pasadas a borrador."}
  else if(kk==="assign"){var v=($("#bk-iss")||{}).value;if(!v){S.err="Elegí primero el número al que van.";S.msg="";draw();return}var vn=v.split("-");patch={vol:+vn[0],numero:+vn[1]};msg="Asignadas al número."}
  else if(kk==="unassign"){patch={vol:null,numero:null};msg="Quitadas de su número."}
  else if(kk==="linea"){patch={linea:$("#bk-lin").value};msg="Línea cambiada."}
  else if(kk==="nivel"){patch={nivel:+$("#bk-niv").value};msg="Sello cambiado."}
  if(!patch)return;
  t.disabled=true;
  JR.adminBulk(ids,patch).then(function(){return load()}).then(function(){say(msg+" ("+ids.length+")")}).catch(fail);
  return}
 if(t.dataset.d){if(!S.iss)S.iss={vol:"",n:"",anio:new Date().getFullYear(),nombre:"",fecha:"",pdf:""};issCollect();var dd=dNorm(S.iss&&S.iss.d),k=t.dataset.d,mm=/^(apos|sec|extra)-(\d+)$/.exec(k);
  if(k==="sec+")dd.secs.push("");
  else if(mm){var ix=+mm[2];if(mm[1]==="apos")dd.apos.splice(ix,1);else if(mm[1]==="extra")dd.extras.splice(ix,1);else{dd.secs.splice(ix,1);Object.keys(dd.asig).forEach(function(id){if(dd.asig[id]===ix)delete dd.asig[id];else if(dd.asig[id]>ix)dd.asig[id]--})}}
  if(S.iss)S.iss.d=dd;draw();return}
 if(t.dataset.delsub){if(!sure("¿Eliminar a "+t.dataset.delsub+" de la lista?"))return;JR.adminDeleteSubscriber(t.dataset.delsub).then(function(){return load()}).then(function(){say("Suscriptor eliminado.")}).catch(fail);return}
 if(t.dataset.act==="copy-subs"||t.dataset.act==="csv-subs"){
  var okm=(S.suscr||[]).filter(function(x){return x.confirmado}).map(function(x){return x.email});
  var mm=$("#subs-msg");
  if(!okm.length){mm.textContent="No hay suscriptores confirmados.";return}
  if(t.dataset.act==="csv-subs"){var bl=new Blob(["email,confirmado,fecha\n"+(S.suscr||[]).map(function(x){return x.email+","+x.confirmado+","+x.created_at}).join("\n")],{type:"text/csv"}),u=URL.createObjectURL(bl),an=document.createElement("a");an.href=u;an.download="suscriptores.csv";document.body.appendChild(an);an.click();an.remove();setTimeout(function(){URL.revokeObjectURL(u)},1000);mm.textContent="Descargado.";return}
  var txt=okm.join(", ");
  (navigator.clipboard?navigator.clipboard.writeText(txt):Promise.reject()).then(function(){mm.textContent=okm.length+" mails copiados."},function(){mm.textContent="Tu navegador no dejó copiar solo: copiá los mails de la ventana que se abrió.";window.prompt("Copiá los mails:",txt)});return}
 if(t.dataset.tab){S.tab=t.dataset.tab;S.sel=null;S.ed=null;S.iss=null;S.msg="";S.err="";draw();if(S.tab==="lectores")loadStats();return}
 if(t.dataset.act==="dg"){S.dgDays=+t.dataset.d;JR.adminDigest(S.dgDays).then(function(x){S.digest=x;draw()},function(){S.err="No se pudo armar el resumen.";draw()});return}
 if(t.dataset.act==="dg-send"){t.disabled=true;JR.adminSendDigest(S.dgDays||7).then(function(ok){S.msg=ok?"Resumen enviado al mail de avisos del equipo.":"No se pudo enviar: falta configurar los mails (avisos.sql y el ajuste aviso_a).";S.err="";draw()},function(){S.err="No se pudo enviar el resumen.";draw()});return}
 if(t.dataset.filtro!==undefined&&t.classList.contains("chip")){S.filtro=t.dataset.filtro;draw();return}
 if(t.dataset.sub){S.hist=null;S.sel=S.subs.filter(function(s){return s.id===t.dataset.sub})[0]||null;S.msg="";S.err="";draw();return}
 if(t.dataset.note){var n=S.notes.filter(function(x){return x.id===t.dataset.note})[0];if(n){S.ed=Object.assign({_exists:true},n);S.msg="";S.err="";draw()}return}
 if(t.dataset.iss){var p=parseIssue(t.dataset.iss),i=S.issues.filter(function(x){return x.vol===p.vol&&x.n===p.numero})[0];if(i){S.iss=Object.assign({_exists:true},i);S.iss.d=dNorm(parseD(S.cfg&&S.cfg["issue:"+i.vol+"-"+i.n]));S.msg="";draw()}return}
 if(t.dataset.mv){
  var ids=pubOrder().map(function(n){return n.id}),ix=ids.indexOf(t.dataset.id);if(ix<0)return;
  var it=ids.splice(ix,1)[0];
  if(t.dataset.mv==="up")ids.splice(Math.max(0,ix-1),0,it);else if(t.dataset.mv==="down")ids.splice(ix+1,0,it);else ids.unshift(it);
  t.disabled=true;JR.adminReorder(ids).then(function(){return load()}).then(function(){S.msg=t.dataset.mv==="top"?"Ahora es la nota de tapa.":"Orden actualizado.";draw()}).catch(fail);return}
 if(t.dataset.eq){teamAct(t.dataset.eq,+t.dataset.i);return}
 if(t.dataset.bio){
  var bt=$("#bio-"+t.dataset.i);if(!bt)return;
  JR.adminSetting("bio:"+t.dataset.bio,bt.value.trim()).then(function(){return load()}).then(function(){say("Biografía guardada.")}).catch(fail);return}
 if(t.dataset.cmd){var inIns=t.closest("#ins-panel");runCmd(t.dataset.cmd);if(inIns&&t.dataset.cmd!=="deco"){$("#ins-panel").hidden=true;var ib2=$('[data-cmd="ins"]');if(ib2)ib2.setAttribute("aria-expanded","false")}return}
 if(t.dataset.decoPick){putBody("@deco "+t.dataset.decoPick);$("#deco-panel").hidden=true;return}
 if(t.dataset.ctx){
  var cx=$("#wys-ctx"),tg=cx&&cx.__t,k=t.dataset.ctx;if(!tg)return;
  if(k==="mathedit")editMath(tg);
  else if(k==="eqn"){var nv=ask("Número de la ecuación (vacío = sin número):",tg.getAttribute("data-eq")||"");if(nv!=null){nv=nv.trim().replace(/[^\w.-]/g,"");if(nv)tg.setAttribute("data-eq",nv);else tg.removeAttribute("data-eq");JRWys.sync()}}
  else if(k==="up")JRWys.moveBlock(tg,-1);
  else if(k==="down")JRWys.moveBlock(tg,1);
  else if(k.indexOf("al:")===0){var av=k.slice(3);if(av==="centro")tg.removeAttribute("data-align");else tg.setAttribute("data-align",av);JRWys.sync()}
  else if(k==="fw-"||k==="fw+"||k.indexOf("fw:")===0){
   var cur=+tg.getAttribute("data-w")||100,nw=k==="fw-"?cur-10:k==="fw+"?cur+10:+k.slice(3);nw=Math.max(15,Math.min(100,nw));
   if(nw>=100){tg.removeAttribute("data-w");tg.style.width=""}else{tg.setAttribute("data-w",String(nw));tg.style.width=nw+"%"}JRWys.sync()}
  else if(k.indexOf("sz:")===0){var zv=k.slice(3);if(zv==="mediano")tg.removeAttribute("data-size");else tg.setAttribute("data-size",zv);JRWys.sync()}
  else if(k==="del"){if(tg.classList.contains("jr-math")&&!tg.classList.contains("blk")){tg.remove();JRWys.sync()}else JRWys.removeBlock(tg.closest(".tblfig,.tbl,.fig,.video,.tuit,.deco-w,.jr-math")||tg)}
  else JRWys.tblAct(k);
  ctxUpdate();return}
 var act=t.dataset.act;if(!act)return;
 if(act==="aviso-subs"){
  var asu=$("#av-asunto").value.trim(),cue=$("#av-cuerpo").value.trim(),am=$("#av-msg");
  if(!asu||cue.length<10){am.textContent="Completá el asunto y el mensaje.";return}
  var confirmed=(S.suscr||[]).filter(function(x){return x.confirmado});
  if(!confirmed.length){am.textContent="Todavía no hay suscriptores confirmados.";return}
  t.disabled=true;am.textContent="Buscando a quién falta avisar…";
  JR.adminOutboxBySubject(asu).then(function(done){
   var sent={};(done||[]).forEach(function(r){if(r.estado==="entregado"||r.estado==="enviado")sent[String(r.para).toLowerCase()]=1});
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
 if(act==="place-figs"){placeNow();return}
 if(act==="import-sub"){
  var sbm=subDocx(S.ed);if(!sbm)return;
  var im=$("#img-msg");im.textContent="Bajando el archivo del envío…";
  JR.adminFileUrl(sbm.archivo).then(function(u){return fetch(u)}).then(function(r){if(!r.ok)throw new Error("No se pudo bajar el archivo.");return r.arrayBuffer()}).then(function(buf){return runImport(buf)}).catch(function(e){im.textContent=(e&&e.message)||"No se pudo importar el archivo."});
  return}
 if(act==="toggle-muestra"){
  var nxt=(S.cfg&&S.cfg.muestra==="off")?"on":"off";
  t.disabled=true;JR.adminSetting("muestra",nxt).then(function(){return load()}).then(function(){say(nxt==="off"?"Modo de muestra apagado. Recargá el sitio para verlo.":"Modo de muestra encendido.")}).catch(fail);return}
 if(act==="iss-cover-off"){issCollect();if(S.iss&&S.iss.d)S.iss.d.cover="";draw();return}
 if(act==="img-body"||act==="img-cover"||act==="iss-cover"){S.imgMode=act;$("#img-file").value="";$("#img-file").click();return}
 if(act==="back"){S.sel=null;S.ed=null;S.msg="";S.err="";draw();return}
 if(act==="iss-new"){S.iss=null;S.msg="";draw();return}
 if(act==="new-note"){S.ed={_exists:false,id:"",titulo:"",linea:"Periodismo",nivel:1,autor:"",tags:[],min:"",resumen:"",cuerpo:"",vol:null,numero:null,publicada:false,orden:null,portada_img:null};S.msg="";draw();return}
 if(act==="chk-run"&&S.sel){chkRun(S.sel);return}
 if(act==="chk-refs"&&S.sel&&S.chk&&S.chk.id===S.sel.id){chkRefs();return}
 if(act==="chk-copy"&&S.sel&&S.chk&&S.chk.id===S.sel.id){chkCopy();return}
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
  S.msg="Armando la nota con el material del envío…";draw();
  autoNote(s2,S.ed);return}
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
  var dz=null;
  if(S.cfg!==null){
   if(!S.iss)S.iss={};issCollect();var d0=dNorm(S.iss.d),map={},secs=[];
   d0.secs.forEach(function(nm,k){nm=nm.trim();if(nm){map[k]=secs.length;secs.push(nm)}});
   dz={cover:d0.cover||"",covt:d0.covt||"",covs:d0.covs||"",covd:d0.covd==null?58:d0.covd,layout:d0.layout,introt:d0.introt||"",intro:d0.intro||"",
    apos:d0.apos,secs:secs,asig:{},
    extras:d0.extras};
   Object.keys(d0.asig).forEach(function(id){if(checked.indexOf(id)>-1&&map[d0.asig[id]]!=null)dz.asig[id]=map[d0.asig[id]]});
  }
  JR.adminSaveIssue(r).then(function(){return JR.adminAssign(r.vol,r.n,add,rem)}).then(function(){return dz?JR.adminSetting("issue:"+r.vol+"-"+r.n,JSON.stringify(dz)):null}).then(function(){return load()}).then(function(){S.iss=null;say("Número guardado"+(add.length||rem.length?" con sus notas.":"."))}).catch(fail);
 }
});
document.addEventListener("change",function(e){
 if(e.target.id!=="m-tpl"||!S.sel)return;
 var t=TPL[e.target.value];if(!t)return;var au=author(S.sel);
 $("#m-asunto").value=t.a(S.sel,au);$("#m-cuerpo").value=t.c(S.sel,au);
});
function coverPrev(){if(window.jrEnc)window.jrEnc();var v=($("#n-portada")||{}).value||"",f=$("#ed-cover");if(!f)return;var ok=/^https:\/\//.test(v.trim());f.hidden=!ok;if(ok)f.querySelector("img").src=v.trim()}
document.addEventListener("input",function(e){
 if(!e.target.closest||!e.target.closest("#note-form"))return;
 if(e.target.classList.contains("grow"))grow(e.target);
 if(e.target.id==="n-portada")coverPrev();
 updatePrev();
});
document.addEventListener("keydown",function(e){if(e.key==="Enter"&&e.target.id==="n-titulo")e.preventDefault()});
document.addEventListener("mousedown",function(e){if(e.target.closest&&e.target.closest("#wys-tb button,#wys-bubble button,#ins-panel button,#wys-ctx button,.deco-pick,.mat-panel button"))e.preventDefault()});
/* barra flotante sobre lo seleccionado (como en Google Docs, Notas o WhatsApp) */
var BUB=[["b","<b>N</b>","Negrita"],["i","<i>C</i>","Cursiva"],["u","<u>S</u>","Subrayado"],["s","<s>T</s>","Tachado"],["a","Enlace","Enlace"],["h","Título","Título 1"],["h3","Sub","Título 2"],["q","Cita","Cita"],["l","Lista","Lista con viñetas"]];
var bubT=0;
function bubble(){
 var el=$("#wys-bubble");
 if(!el){el=document.createElement("div");el.id="wys-bubble";el.className="wys-bubble";el.setAttribute("role","toolbar");el.setAttribute("aria-label","Formato de lo seleccionado");el.hidden=true;
  el.innerHTML=BUB.map(function(b){return '<button type="button" data-bc="'+b[0]+'" aria-label="'+b[2]+'" title="'+b[2]+'">'+b[1]+'</button>'}).join("");
  el.addEventListener("click",function(e){var t=e.target.closest("[data-bc]");if(!t)return;e.preventDefault();runCmd(t.dataset.bc);bubUpdate()});
  document.body.appendChild(el)}
 return el;
}
function bubUpdate(){
 clearTimeout(bubT);bubT=setTimeout(function(){
  var el=bubble(),w=$("#wys"),s=getSelection();
  if(!(S.tab==="notas"&&S.ed)||S.textMode||!w||w.hidden||!s.rangeCount||s.isCollapsed||!w.contains(s.anchorNode)||!w.contains(s.focusNode)||(window.JRWys&&JRWys.isMounted&&!JRWys.isMounted())){el.hidden=true;return}
  var r=s.getRangeAt(0).getBoundingClientRect();if(!r.width&&!r.height){el.hidden=true;return}
  el.hidden=false;
  [].forEach.call(el.querySelectorAll("[data-bc]"),function(b){var st={b:"bold",i:"italic",u:"underline",s:"strikeThrough"}[b.dataset.bc],on=false;try{on=!!st&&document.queryCommandState(st)}catch(x){}b.setAttribute("aria-pressed",String(on))});
  var bw=el.offsetWidth,bh=el.offsetHeight,touch=isTouch(),nav=touch?72:8,minTop=touch?64:8;
  /* en pantallas táctiles el menú del sistema aparece arriba de la selección: la barra va abajo */
  var top=touch?r.bottom+14:r.top-bh-8;
  top=Math.max(minTop,Math.min(top,innerHeight-bh-nav));
  var left=Math.max(8,Math.min(r.left+r.width/2-bw/2,innerWidth-bw-8));
  el.style.top=top+"px";el.style.left=left+"px";
 },touchLag());
}
function isTouch(){return document.documentElement.dataset.input==="touch"||document.documentElement.dataset.device==="mobile"||matchMedia("(pointer:coarse)").matches}
function touchLag(){return isTouch()?180:30}
document.addEventListener("selectionchange",bubUpdate);
addEventListener("scroll",function(){var el=$("#wys-bubble");if(el&&!el.hidden)bubUpdate()},{passive:true});

document.addEventListener("mouseover",function(e){var b=e.target.closest&&e.target.closest("[data-help]");if(b)setHint(b.dataset.help)});
document.addEventListener("focusin",function(e){var b=e.target.closest&&e.target.closest("[data-help]");if(b)setHint(b.dataset.help)});
document.addEventListener("mouseout",function(e){if(e.target.closest&&e.target.closest("#wys-tb"))setHint()});
document.addEventListener("change",function(e){
 if(e.target.type==="range"&&e.target.nextElementSibling)e.target.nextElementSibling.textContent=e.target.value+(e.target.dataset.u||"");
 if(e.target.id!=="img-file"||!e.target.files||!e.target.files[0])return;
 var f=e.target.files[0],m=$("#img-msg"),mode=S.imgMode;
 m.textContent="Achicando y subiendo…";
 compress(f).then(function(o){return JR.uploadImage(o.blob).then(function(u){return {u:u,kb:Math.round(o.blob.size/1024),o:o}})}).then(function(r){
  if(mode==="iss-cover"){$("#i-cover").value=r.u;issCollect();draw()}else if(mode==="img-cover"){$("#n-portada").value=r.u;coverPrev()}else putBody("![]("+r.u+")");
  m.textContent="Imagen subida ("+r.o.w+"×"+r.o.h+" px, "+r.kb+" KB)."+((mode==="img-cover"||mode==="iss-cover")?"":" Escribí el pie de foto debajo de la imagen, o dejalo vacío.")+(r.o.srcW<1200?" Atención: el original es chico ("+r.o.srcW+" px de ancho) y puede verse pixelada en pantallas grandes. Conviene una de al menos 1600 px.":"");updatePrev();
 }).catch(function(err){m.textContent=sqlHint(err)||"No se pudo subir la imagen."});
});
document.addEventListener("keydown",function(e){
 if(e.target.id!=="n-cuerpo"||!(e.ctrlKey||e.metaKey)||e.altKey)return;
 var k={b:"b",i:"i",u:"u",k:"a"}[e.key.toLowerCase()];if(!k)return;
 e.preventDefault();wrapSel(e.target,k);
});
function runImport(buf){
 var m=$("#img-msg"),ta=$("#n-cuerpo");
 if(bodyNow().trim()&&!sure("Esto reemplaza el texto que ya está en el editor. ¿Seguir?"))return Promise.resolve();
 return importDocx(buf,function(t){m.textContent=t}).then(function(r){
  if(!r.cuerpo.trim()){m.textContent="No se encontró texto en el archivo.";return}
  setBody(r.cuerpo);
  if(r.titulo&&!$("#n-titulo").value.trim()){$("#n-titulo").value=r.titulo;if(!$("#n-id").readOnly&&!$("#n-id").value.trim())$("#n-id").value=slug(r.titulo)}
  var words=r.cuerpo.split(/\s+/).length;if(!$("#n-min").value.trim())$("#n-min").value=Math.max(1,Math.ceil(words/200));
  m.textContent="Importado: "+words+" palabras"+(r.imgs?", "+r.imgs+" imagen"+(r.imgs>1?"es":""):"")+(r.eqs?", "+r.eqs+(r.eqs>1?" ecuaciones":" ecuación"):"")+"."+(r.skipped?" "+r.skipped+" imagen"+(r.skipped>1?"es no se pudieron":" no se pudo")+" importar (formato no compatible).":"")+(r.titulo?" El título salió del documento.":"")+" Revisá cómo quedó: lo que ves es lo que van a ver los lectores.";
  updatePrev();
  if(subFigs(S.ed)&&(FIG_RE.lastIndex=0,FIG_RE.test(r.cuerpo))){FIG_RE.lastIndex=0;return placeNow()}
  FIG_RE.lastIndex=0;
 });
}
document.addEventListener("change",function(e){
 if(e.target.id!=="docx-file"||!e.target.files||!e.target.files[0])return;
 var f=e.target.files[0],m=$("#img-msg");
 if(!/\.docx$/i.test(f.name)){m.textContent="Tiene que ser un archivo .docx (en Word: Guardar como → Documento de Word).";return}
 f.arrayBuffer().then(runImport).catch(function(err){m.textContent=(err&&err.message)||"No se pudo importar el archivo."});
});
var dragId=null;
function dndLi(e){return e.target.closest&&e.target.closest("li[data-dnd]")}
document.addEventListener("dragstart",function(e){var li=dndLi(e);if(!li||!box()||!box().contains(li))return;dragId=li.dataset.dnd;li.classList.add("dragging");try{e.dataTransfer.setData("text/plain",dragId);e.dataTransfer.effectAllowed="move"}catch(x){}});
document.addEventListener("dragover",function(e){
 var li=dndLi(e);if(!dragId||!li)return;e.preventDefault();
 $$("li[data-dnd]").forEach(function(x){x.classList.remove("dnd-top","dnd-bot")});
 var r=li.getBoundingClientRect();li.classList.add(e.clientY<r.top+r.height/2?"dnd-top":"dnd-bot");
});
document.addEventListener("dragend",function(){dragId=null;$$("li[data-dnd]").forEach(function(x){x.classList.remove("dragging","dnd-top","dnd-bot")})});
document.addEventListener("drop",function(e){
 var li=dndLi(e);if(!dragId||!li)return;e.preventDefault();
 var r=li.getBoundingClientRect(),after=e.clientY>=r.top+r.height/2,ids=pubOrder().map(function(n){return n.id}),from=ids.indexOf(dragId);
 $$("li[data-dnd]").forEach(function(x){x.classList.remove("dragging","dnd-top","dnd-bot")});
 if(from<0||li.dataset.dnd===dragId){dragId=null;return}
 ids.splice(from,1);var to=ids.indexOf(li.dataset.dnd);ids.splice(to+(after?1:0),0,dragId);dragId=null;
 JR.adminReorder(ids).then(function(){return load()}).then(function(){S.msg="Orden actualizado.";draw()}).catch(fail);
});

window.JRAdmin={mount:mount};
})();

/* encuadre de la portada: se escribe en la dirección de la imagen como #enc=x,y[,entera] (ver framing en app.js) */
(function(){
 window.jrEnc=function(){paint()};
 function read(){var v=(document.getElementById("n-portada")||{}).value||"",m=/#enc=(\d{1,3}),(\d{1,3})(,entera)?$/.exec(v);return {url:v.replace(/#enc=.*$/,"").trim(),x:m?+m[1]:50,y:m?+m[2]:50,fit:!!(m&&m[3])}}
 function paint(){
  var box=document.getElementById("enc-box");if(!box)return;
  var d=read(),ok=/^https:\/\/[^\s"'<>]+$/.test(d.url);box.hidden=!ok;if(!ok)return;
  var img=box.querySelector("img"),dot=box.querySelector("i"),full=d.url+(d.x!==50||d.y!==50||d.fit?"#enc="+d.x+","+d.y+(d.fit?",entera":""):"");
  if(img.getAttribute("src")!==full)img.src=full;
  img.style.objectPosition=d.x+"% "+d.y+"%";img.style.objectFit=d.fit?"contain":"cover";
  dot.style.left=d.x+"%";dot.style.top=d.y+"%";dot.hidden=d.fit;
  document.getElementById("enc-x").value=d.x;document.getElementById("enc-y").value=d.y;document.getElementById("enc-fit").checked=d.fit;
 }
 function write(x,y,fit){
  var f=document.getElementById("n-portada"),d=read();
  f.value=d.url+(x!==50||y!==50||fit?"#enc="+x+","+y+(fit?",entera":""):"");
  f.dispatchEvent(new Event("input",{bubbles:true}));paint();
 }
 document.addEventListener("input",function(e){
  var t=e.target;if(!t||!t.id)return;
  if(t.id==="enc-x"||t.id==="enc-y"||t.id==="enc-fit")write(+document.getElementById("enc-x").value,+document.getElementById("enc-y").value,document.getElementById("enc-fit").checked);
 });
 document.addEventListener("input",function(e){if(e.target&&e.target.id==="n-portada")paint()});
 document.addEventListener("click",function(e){
  var v=e.target.closest&&e.target.closest(".enc-view");if(!v)return;
  var r=v.getBoundingClientRect(),c=function(n){return Math.max(0,Math.min(100,Math.round(n)))};
  write(c((e.clientX-r.left)/r.width*100),c((e.clientY-r.top)/r.height*100),false);
 });
 /* el panel se redibuja entero: cuando aparece el editor de una nota, se pinta el encuadre */
 new MutationObserver(function(){var b=document.getElementById("enc-box");if(b&&!b.dataset.on){b.dataset.on="1";paint()}}).observe(document.body,{childList:true,subtree:true});
})();
