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
  var layouts={};Object.keys(cfg).forEach(function(k){if(k.indexOf("layout:")===0){try{var l=JSON.parse(cfg[k]);if(Array.isArray(l))layouts[k.slice(7)]=l}catch(e){}}});
  return {notas:notas,volumenes:volumenes,muestra:cfg.muestra!=="off",bios:bios,layouts:layouts};
 }).catch(function(){return null});
};
JR.adminSetting=function(key,value){return JR.db.from("site_settings").upsert({key:key,value:value},{onConflict:"key"}).then(need)};
JR.adminSettings=function(){return JR.db.from("site_settings").select("key,value").then(need)};

/* ---- Envíos ---- */
JR.submit=function(d){
 var up=Promise.resolve(null);
 if(d.archivo){
  var ext=((d.archivo.name.split(".").pop()||"bin")+"").toLowerCase().replace(/[^a-z0-9]/g,"")||"bin",path=uuid()+"/envio."+ext;
  up=JR.db.storage.from("envios").upload(path,d.archivo,{contentType:d.archivo.type||undefined}).then(function(r){if(r.error)throw r.error;return path});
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
JR.signOut=function(){return JR.db.auth.signOut().then(function(){JR.user=null;JR.admin=false;emit()})};
JR.favorites=function(){
 if(!JR.user)return Promise.resolve([]);
 return JR.db.from("favorites").select("note_id").then(need).then(function(d){return (d||[]).map(function(x){return x.note_id})});
};
JR.setFav=function(id,on){
 var q=on?JR.db.from("favorites").insert({note_id:id}):JR.db.from("favorites").delete().eq("note_id",id);
 return q.then(function(r){if(r.error&&r.error.code!=="23505")throw r.error});
};

/* ---- Equipo ---- */
JR.adminSubmissions=function(){return JR.db.from("submissions").select("*, submission_authors(nombre,email)").order("created_at",{ascending:false}).then(need)};
JR.adminUpdateSubmission=function(id,patch){return JR.db.from("submissions").update(patch).eq("id",id).then(need)};
JR.adminFileUrl=function(path){return JR.db.storage.from("envios").createSignedUrl(path,600).then(need).then(function(d){return d.signedUrl})};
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
 var path=uuid()+(blob.type==="image/webp"?".webp":".jpg");
 return JR.db.storage.from("imagenes").upload(path,blob,{contentType:blob.type||"image/jpeg",cacheControl:"31536000"}).then(function(r){if(r.error)throw r.error;return JR.db.storage.from("imagenes").getPublicUrl(path).data.publicUrl});
};
JR.adminDeleteNote=function(id){return JR.db.from("notes").delete().eq("id",id).then(need)};
JR.adminDeleteIssue=function(vol,n){return JR.db.from("issues").delete().eq("vol",vol).eq("n",n).then(need)};
JR.adminDeleteSubmission=function(s){
 var p=s.archivo?JR.db.storage.from("envios").remove([s.archivo]).then(function(r){if(r.error)throw r.error}):Promise.resolve();
 return p.then(function(){return JR.db.from("submissions").delete().eq("id",s.id)}).then(need);
};
JR.adminOutbox=function(id){return JR.db.from("outbox").select("*").eq("submission_id",id).order("created_at",{ascending:false}).then(need)};
JR.adminSendMail=function(row){return JR.db.from("outbox").insert(row).select("estado").then(need)};
JR.adminOutboxBySubject=function(asunto){return JR.db.from("outbox").select("para,estado").eq("asunto",asunto).then(need)};
JR.adminIssues=function(){return JR.db.from("issues").select("*").order("vol",{ascending:false}).order("n",{ascending:false}).then(need)};
JR.adminSaveIssue=function(row){return JR.db.from("issues").upsert(row,{onConflict:"vol,n"}).then(need)};
})();
