/* Junto Review · conexión con el backend (Supabase). Expone window.JR.
   Sin config.js completo, JR.enabled es false y la app usa data/notes.json y FormSubmit. */
(function(){
"use strict";
var cfg=window.JR_CONFIG||{},listeners=[];
var JR=window.JR={enabled:!!(cfg.supabaseUrl&&cfg.supabaseKey),user:null,admin:false,db:null,
 on:function(f){listeners.push(f)}};
function emit(){listeners.forEach(function(f){try{f()}catch(e){}})}
function loadLib(){return new Promise(function(ok,no){
 if(window.supabase&&window.supabase.createClient)return ok();
 var s=document.createElement("script");s.src=cfg.libUrl||"https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
 s.onload=ok;s.onerror=function(){no(new Error("No se pudo cargar supabase-js"))};document.head.appendChild(s);
})}
function setSession(s){
 JR.user=s&&s.user?s.user:null;JR.admin=false;
 if(!JR.user)return Promise.resolve();
 return JR.db.rpc("is_admin").then(function(r){JR.admin=r.data===true},function(){});
}
function uuid(){
 if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();
 var a=new Uint8Array(16);crypto.getRandomValues(a);return Array.prototype.map.call(a,function(b){return ("0"+b.toString(16)).slice(-2)}).join("");
}
function need(r){if(r.error)throw r.error;return r.data}

/* ---- Almacenamiento externo (opcional): Google Drive vía Apps Script (supabase/drive.gs) ----
   Con cfg.driveUrl las imágenes del panel y los archivos de los envíos van a Drive en lugar del bucket de Supabase.
   Los envíos guardan la ruta como "drive:<id>". Sin driveUrl (o si Drive falla) se usa Supabase como siempre. */
function drivePost(kind,file,name){
 return new Promise(function(ok,no){
  var fr=new FileReader();
  fr.onload=function(){
   var b64=String(fr.result).split(",")[1]||"";
   var tok=JR.db.auth.getSession().then(function(r){return r.data&&r.data.session?r.data.session.access_token:""});
   tok.then(function(t){
    return fetch(cfg.driveUrl,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify({kind:kind,name:name,mime:file.type||"",data:b64,token:t})});
   }).then(function(r){return r.json()}).then(function(j){j&&j.ok?ok(j):no(new Error(j&&j.error||"drive"))},no);
  };
  fr.onerror=function(){no(new Error("lectura"))};fr.readAsDataURL(file);
 });
}

JR.init=function(){
 if(!JR.enabled)return Promise.resolve(false);
 return loadLib().then(function(){
  JR.db=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  return JR.db.auth.getSession();
 }).then(function(r){return setSession(r.data&&r.data.session)}).then(function(){
  JR.db.auth.onAuthStateChange(function(ev,s){setTimeout(function(){setSession(s).then(emit)},0)});
  return true;
 }).catch(function(){JR.enabled=false;JR.db=null;return false});
};

/* ---- Público: notas y números publicados (con la forma de data/notes.json) ---- */
JR.loadPublic=function(){
 if(!JR.db)return Promise.resolve(null);
 var notesQ=JR.db.from("notes").select("*").eq("publicada",true).order("orden",{ascending:true,nullsFirst:false}).order("publicada_en",{ascending:false})
  .then(function(r){return r.error?JR.db.from("notes").select("*").eq("publicada",true).order("publicada_en",{ascending:false}):r});
 var setQ=JR.db.from("site_settings").select("key,value").then(function(r){return r.error?[]:(r.data||[])},function(){return []});
 return Promise.all([
  notesQ,
  JR.db.from("issues").select("*").order("vol",{ascending:false}).order("n",{ascending:false}),
  setQ
 ]).then(function(r){
  if(r[0].error)return null;
  var cfg={};(r[2]||[]).forEach(function(s){cfg[s.key]=s.value});
  var rows=r[0].data||[];
  var notas=rows.map(function(x){return {id:x.id,linea:x.linea,nivel:x.nivel,titulo:x.titulo,tags:x.tags||[],min:x.min,autor:x.autor||null,resumen:x.resumen||"",cuerpo:x.cuerpo||"",img:x.portada_img||null,pub:x.publicada_en||null,real:true,vol:x.vol,numero:x.numero}});
  var vols={};
  (r[1].data||[]).forEach(function(i){
   var ids=notas.filter(function(n){return n.vol===i.vol&&n.numero===i.n}).map(function(n){return n.id});
   if(!ids.length)return;
   var dz=null;try{dz=JSON.parse(cfg["issue:"+i.vol+"-"+i.n]||"null")}catch(e){}
   (vols[i.vol]=vols[i.vol]||{vol:i.vol,anio:i.anio,numeros:[]}).numeros.push({n:i.n,nombre:i.nombre,fecha:i.fecha||"[FECHA]",pdf:i.pdf||null,notas:ids,d:(dz&&typeof dz==="object")?dz:null});
  });
  var volumenes=Object.keys(vols).map(function(k){return vols[k]}).sort(function(a,b){return b.vol-a.vol});
  var bios={};Object.keys(cfg).forEach(function(k){if(k.indexOf("bio:")===0&&cfg[k])bios[k.slice(4)]=cfg[k]});
  var layouts={};Object.keys(cfg).forEach(function(k){if(k.indexOf("layout:")===0){try{var l=JSON.parse(cfg[k]);if(l&&typeof l==="object")layouts[k.slice(7)]=l}catch(e){}}});
  return {notas:notas,volumenes:volumenes,muestra:cfg.muestra!=="off",bios:bios,layouts:layouts,portada:cfg.portada||""};
 }).catch(function(){return null});
};
JR.adminSetting=function(key,value){return JR.db.from("site_settings").upsert({key:key,value:value},{onConflict:"key"}).then(need)};
JR.adminSettings=function(){return JR.db.from("site_settings").select("key,value").then(need)};

/* ---- Envíos ---- */
JR.submit=function(d){
 var up=Promise.resolve(null);
 if(d.archivo){
  var ext=((d.archivo.name.split(".").pop()||"bin")+"").toLowerCase().replace(/[^a-z0-9]/g,"")||"bin",path=uuid()+"/envio."+ext;
  var viaSb=function(){return JR.db.storage.from("envios").upload(path,d.archivo,{contentType:d.archivo.type||undefined}).then(function(r){if(r.error)throw r.error;return path})};
  up=cfg.driveUrl?drivePost("envio",d.archivo,d.archivo.name).then(function(j){return "drive:"+j.id}).catch(viaSb):viaSb();
 }
 return up.then(function(path){
  return JR.db.rpc("submit_piece",{p:{titulo:d.titulo,tipo:d.tipo,linea:d.linea,resumen:d.resumen,enlace:d.enlace,archivo:path,archivo_nombre:d.archivo?d.archivo.name:null,nivel:d.nivel,modo:d.modo,nombre:d.nombre,email:d.email}});
 }).then(need);
};
JR.track=function(track,email){return JR.db.rpc("track_status",{p_track:track,p_email:email}).then(need)};

/* ---- Suscripción por mail (sin cuenta) ---- */
JR.subscribe=function(email){return JR.db.rpc("subscribe",{p_email:email}).then(need)};
JR.confirmSub=function(token){return JR.db.rpc("confirm_subscription",{p_token:token}).then(need)};
JR.unsub=function(token){return JR.db.rpc("unsubscribe",{p_token:token}).then(need)};
JR.adminSubscribers=function(){return JR.db.from("subscribers").select("email,token,confirmado,created_at,confirmado_en").order("created_at",{ascending:false}).then(need)};
JR.adminDeleteSubscriber=function(email){return JR.db.from("subscribers").delete().eq("email",email).then(need)};

/* ---- Cuenta ---- */
JR.signIn=function(email){return JR.db.auth.signInWithOtp({email:email,options:{emailRedirectTo:location.origin+location.pathname,shouldCreateUser:true}}).then(need)};
/* Ingreso con el código de 6 dígitos del mail: sirve cuando el enlace se abre en otro navegador (Gmail, Google) y no en la app instalada */
JR.verifyCode=function(email,code){return JR.db.auth.verifyOtp({email:email,token:String(code).replace(/\s/g,""),type:"email"}).then(need)};
JR.signOut=function(){return JR.db.auth.signOut().then(function(){JR.user=null;JR.admin=false;emit()})};
/* ---- Guardadas, con carpetas (v13). Sin la tabla folders sigue andando como lista simple ---- */
JR.libLoad=function(){
 if(!JR.user)return Promise.resolve({folders:[],map:{},carpetas:false});
 return JR.db.from("favorites").select("note_id,folder_id").then(function(r){
  if(r.error){return JR.db.from("favorites").select("note_id").then(need).then(function(d){var m={};(d||[]).forEach(function(x){m[x.note_id]=""});return {folders:[],map:m,carpetas:false}})}
  var m={};(r.data||[]).forEach(function(x){m[x.note_id]=x.folder_id||""});
  return JR.db.from("folders").select("id,nombre").order("nombre").then(function(f){return {folders:f.error?[]:(f.data||[]),map:m,carpetas:!f.error}});
 });
};
JR.libSet=function(id,folder){return JR.db.from("favorites").upsert({user_id:JR.user.id,note_id:id,folder_id:folder||null},{onConflict:"user_id,note_id"}).then(function(r){if(r.error){if(r.error.code==="PGRST204"||/folder_id/.test(r.error.message||"")){return JR.db.from("favorites").insert({note_id:id}).then(function(x){if(x.error&&x.error.code!=="23505")throw x.error})}throw r.error}})};
JR.libRemove=function(id){return JR.db.from("favorites").delete().eq("note_id",id).then(need)};
JR.folderAdd=function(nombre){return JR.db.from("folders").insert({user_id:JR.user.id,nombre:nombre}).select("id,nombre").single().then(need)};
JR.folderRename=function(id,nombre){return JR.db.from("folders").update({nombre:nombre}).eq("id",id).then(need)};
JR.folderDelete=function(id){return JR.db.from("folders").delete().eq("id",id).then(need)};

/* ---- Perfil (nombre de usuario), lecturas, visitas y me gusta (v13) ---- */
JR.myProfile=function(){if(!JR.user)return Promise.resolve(null);return JR.db.from("profiles").select("username").maybeSingle().then(function(r){return r.error?null:(r.data||null)})};
JR.usernameAvailable=function(n){return JR.db.rpc("username_available",{p_name:n}).then(need)};
JR.setUsername=function(n){return JR.db.from("profiles").upsert({user_id:JR.user.id,username:n},{onConflict:"user_id"}).then(function(r){if(r.error){if(r.error.code==="23505")throw new Error("en_uso");throw r.error}})};
function viewerId(){try{var v=localStorage.getItem("jr-vid");if(!v||v.length<8){v=uuid();localStorage.setItem("jr-vid",v)}return v}catch(e){return uuid()}}
JR.recordView=function(id){return JR.db.rpc("record_view",{p_note:id,p_viewer:viewerId()}).then(function(){},function(){})};
JR.recordRead=function(id,done){if(!JR.user)return Promise.resolve(false);return JR.db.rpc("record_read",{p_note:id,p_completed:!!done}).then(function(r){return r.error?false:r.data===true},function(){return false})};
JR.myReads=function(){if(!JR.user)return Promise.resolve([]);return JR.db.from("note_reads").select("note_id").eq("completed",true).then(function(r){return r.error?[]:(r.data||[]).map(function(x){return x.note_id})},function(){return []})};
JR.stats=function(){return JR.db.rpc("note_stats").then(function(r){var m={};if(!r.error)(r.data||[]).forEach(function(x){m[x.note_id]={lectores:+x.lectores||0,likes:+x.likes||0}});return m},function(){return {}})};
JR.myLikes=function(){if(!JR.user)return Promise.resolve([]);return JR.db.from("note_likes").select("note_id").then(function(r){return r.error?[]:(r.data||[]).map(function(x){return x.note_id})},function(){return []})};
JR.setLike=function(id,on){
 var q=on?JR.db.from("note_likes").insert({user_id:JR.user.id,note_id:id}):JR.db.from("note_likes").delete().eq("note_id",id);
 return q.then(function(r){if(r.error&&r.error.code!=="23505")throw r.error});
};
JR.adminNoteStats=function(){return JR.db.rpc("admin_note_stats").then(need)};
JR.adminDigest=function(days){return JR.db.rpc("digest",{p_days:days||7}).then(need)};
JR.adminSendDigest=function(days){return JR.db.rpc("send_digest",{p_days:days||7}).then(need)};

/* ---- Equipo ---- */
JR.adminSubmissions=function(){return JR.db.from("submissions").select("*, submission_authors(nombre,email)").order("created_at",{ascending:false}).then(need)};
JR.adminUpdateSubmission=function(id,patch){return JR.db.from("submissions").update(patch).eq("id",id).then(need)};
JR.adminFileUrl=function(path){
 if(/^drive:/.test(path))return Promise.resolve("https://drive.google.com/file/d/"+encodeURIComponent(path.slice(6))+"/view");
 return JR.db.storage.from("envios").createSignedUrl(path,600).then(need).then(function(d){return d.signedUrl})};
JR.adminNotes=function(){return JR.db.from("notes").select("*").order("created_at",{ascending:false}).then(need)};
JR.adminSaveNote=function(row){return JR.db.from("notes").upsert(row,{onConflict:"id"}).then(need)};
JR.adminReorder=function(ids){return Promise.all(ids.map(function(id,i){return JR.db.from("notes").update({orden:(i+1)*10}).eq("id",id).then(need)}))};
JR.adminAssign=function(vol,n,addIds,removeIds){
 var jobs=[];
 if(addIds.length)jobs.push(JR.db.from("notes").update({vol:vol,numero:n}).in("id",addIds).then(need));
 if(removeIds.length)jobs.push(JR.db.from("notes").update({vol:null,numero:null}).in("id",removeIds).then(need));
 return Promise.all(jobs);
};
JR.uploadImage=function(blob){
 if(cfg.driveUrl)return drivePost("imagen",blob,"imagen."+(blob.type==="image/webp"?"webp":"jpg")).then(function(j){return j.url}).catch(function(){return viaSupabase(blob)});
 return viaSupabase(blob);
};
function viaSupabase(blob){
 var path=uuid()+(blob.type==="image/webp"?".webp":".jpg");
 return JR.db.storage.from("imagenes").upload(path,blob,{contentType:blob.type||"image/jpeg",cacheControl:"31536000"}).then(function(r){if(r.error)throw r.error;return JR.db.storage.from("imagenes").getPublicUrl(path).data.publicUrl});
}
JR.adminDeleteNote=function(id){return JR.db.from("notes").delete().eq("id",id).then(need)};
JR.adminDeleteIssue=function(vol,n){return JR.db.from("issues").delete().eq("vol",vol).eq("n",n).then(need)};
JR.adminDeleteSubmission=function(s){
 var p=s.archivo&&!/^drive:/.test(s.archivo)?JR.db.storage.from("envios").remove([s.archivo]).then(function(r){if(r.error)throw r.error}):Promise.resolve();
 return p.then(function(){return JR.db.from("submissions").delete().eq("id",s.id)}).then(need);
};
JR.adminOutbox=function(id){return JR.db.rpc("outbox_live",{p_submission:id}).then(function(r){return r.error?JR.db.from("outbox").select("*").eq("submission_id",id).order("created_at",{ascending:false}).then(need):r.data})};
JR.adminSendMail=function(row){return JR.db.from("outbox").insert(row).select("estado").then(need)};
JR.adminOutboxBySubject=function(asunto){return JR.db.rpc("outbox_live",{p_asunto:asunto}).then(function(r){return r.error?JR.db.from("outbox").select("para,estado").eq("asunto",asunto).then(need):r.data})};
JR.adminIssues=function(){return JR.db.from("issues").select("*").order("vol",{ascending:false}).order("n",{ascending:false}).then(need)};
JR.adminSaveIssue=function(row){return JR.db.from("issues").upsert(row,{onConflict:"vol,n"}).then(need)};
})();
