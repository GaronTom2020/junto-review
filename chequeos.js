/* Junto · chequeos del texto de un envío (solo panel del equipo; se carga cuando se usa).
   Todo corre en el navegador y es gratuito. Nada del texto sale del aparato, salvo que el equipo toque «Verificar referencias»:
   ahí se consultan Crossref (api.crossref.org) con las REFERENCIAS del texto (datos bibliográficos públicos), nunca el cuerpo.
   Es un apoyo para quien coordina, no un veredicto:
   · Coincidencias: compara contra las notas de Junto. La búsqueda en la web es manual (atajos con frases del texto).
   · Señales de IA: índice heurístico (estilo y marcas de copia de chatbot). NO es un detector y no mide qué parte fue escrita por IA.
   · Referencias: formato, cruce citas↔referencias y, a pedido, existencia en Crossref. */
(function(root){
"use strict";
var C={};

/* ---------- utilidades ---------- */
function esc(s){return String(s==null?"":s).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function ntok(w){return String(w).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"")}
function norm(s){return String(s||"").split(/\s+/).map(ntok).filter(Boolean).join(" ")}
function nwords(s){var t=String(s||"").trim();return t?t.split(/\s+/).length:0}
function avg(a){return a.length?a.reduce(function(x,y){return x+y},0)/a.length:0}
function cv(a){var m=avg(a);if(!m)return 0;var v=avg(a.map(function(x){return (x-m)*(x-m)}));return Math.sqrt(v)/m}
function clip(s,n){s=String(s);return s.length>n?s.slice(0,n-1).replace(/\s+\S*$/,"")+"…":s}

/* El cuerpo de una nota de Junto lleva marcas (## , > , imágenes, @video…): se sacan para comparar solo texto */
function stripNote(b){
 return String(b||"").replace(/^!\[[^\]]*\]\([^)]*\).*$/gm," ").replace(/^@(video|tuit|deco)\b.*$/gm," ")
  .replace(/\$\$[^$]*\$\$/g," ").replace(/\$[^$\n]*\$/g," ").replace(/^\|.*\|\s*$/gm," ")
  .replace(/^#{1,5}\s+/gm,"").replace(/^>\s?/gm,"").replace(/\[\^\d+\]:?/g," ").replace(/[*_`]/g,"");
}

/* ---------- 1. Coincidencias internas (contra las notas de Junto) ---------- */
var K=6;
function tokens(text){
 var ow=[],nw=[];String(text||"").split(/\s+/).forEach(function(w){var n=ntok(w);if(n){ow.push(w);nw.push(n)}});
 return {ow:ow,nw:nw};
}
function shingleSet(nw){var s=Object.create(null);for(var i=0;i+K<=nw.length;i++)s[nw.slice(i,i+K).join(" ")]=1;return s}
function similarity(sub,note){
 var set=shingleSet(note.nw),n=0,hit=0,run=0,best=0,bestAt=-1;
 for(var i=0;i+K<=sub.nw.length;i++){
  n++;
  if(set[sub.nw.slice(i,i+K).join(" ")]){hit++;run++;if(run>best){best=run;bestAt=i-run+1}}else run=0;
 }
 return {pct:n?hit/n*100:0,hits:hit,total:n,frase:best>=2?sub.ow.slice(bestAt,bestAt+best+K-1).join(" "):""};
}
function nivelPlagio(p){return p>=30?"alta":p>=15?"media":p>=5?"baja":"sin"}
C.coincidencias=function(texto,notas,excluirSub){
 var sub=tokens(texto),out=[];
 if(sub.nw.length<K+5)return out;
 (notas||[]).forEach(function(n){
  if(excluirSub&&n.submission_id&&n.submission_id===excluirSub)return;
  var body=stripNote(n.cuerpo);if(nwords(body)<K+5)return;
  var s=similarity(sub,tokens(body));
  if(s.pct>=3)out.push({id:n.id,titulo:n.titulo,pct:Math.round(s.pct*10)/10,frase:s.frase,publicada:!!n.publicada});
 });
 return out.sort(function(a,b){return b.pct-a.pct}).slice(0,4);
};
/* Texto repetido dentro del mismo documento (oraciones largas que aparecen dos veces) */
C.repetidas=function(texto){
 var seen=Object.create(null),rep=[];
 String(texto||"").replace(/\s+/g," ").split(/(?<=[.!?…])\s+/).forEach(function(s){
  var k=norm(s);if(k.split(" ").length<10)return;
  if(seen[k]){if(rep.length<3)rep.push(clip(s,110))}else seen[k]=1;
 });
 return rep;
};

/* Frases para buscar en la web a mano: oraciones largas y repartidas por el texto */
C.frasesParaBuscar=function(texto,n){
 var sents=String(texto||"").replace(/\s+/g," ").split(/(?<=[.!?…])\s+/).map(function(s){return s.trim()})
  .filter(function(s){var w=nwords(s);return w>=12&&w<=28&&!/https?:|@/.test(s)&&!/\([^)]*\b(?:19|20)\d{2}[a-z]?\)|\bet al\b/.test(s)});
 if(!sents.length)return [];
 n=n||3;var out=[],step=sents.length/n;
 for(var i=0;i<n;i++){var s=sents[Math.min(sents.length-1,Math.floor(step*i+step/2))];if(out.indexOf(s)<0)out.push(s)}
 return out;
};

/* ---------- 2. Señales de IA (índice heurístico) ----------
   Todos los números que se pueden ajustar están juntos acá. Cada señal suma puntos hasta un tope; el índice es la suma (máx. 100).
   Se calibró con textos de muestra humanos y generados; conviene reajustarlo con casos reales del club. */
var UMBRALES={
 minPalabras:150,
 marcas:{porMil:3,tope:40,minDistintas:2},                // puntos = min(tope, apariciones cada 1.000 palabras × porMil); con una sola frase distinta, hasta 4
 oraciones:{min:10,tramos:[[0.30,15],[0.40,10],[0.50,4]]}, // variación del largo de las oraciones por debajo de x → puntos
 parrafos:{min:5,tramos:[[0.25,10],[0.40,5]]},            // ídem, para el largo de los párrafos
 conectores:{min:10,tramos:[[0.25,10],[0.15,5]]},         // proporción de oraciones que arrancan con conector, por encima de x
 rayas:{porMil:8,puntos:5},
 concrecion:{min:200,porCien:1.5,puntos:10},              // nombres propios, cifras y comillas cada 100 palabras, por debajo de x
 restos:{puntos:25,tope:40},                               // por cada resto de chatbot o plantilla
 bandas:[25,50,75]                                         // algunas · varias · muchas
};
var MARCAS=[
 /\bcabe (?:destacar|señalar|mencionar)\b/g,/\bes (?:importante|crucial|esencial|fundamental) (?:destacar|señalar|mencionar|resaltar|tener en cuenta|reconocer)\b/g,/\bresulta (?:crucial|fundamental|esencial|imprescindible)\b/g,
 /\bjuega(?:n)? un papel (?:crucial|fundamental|clave|vital|central|significativo)\b/g,/\bdesempeña(?:n)? un papel\b/g,/\ben el (?:panorama|contexto|mundo|escenario) (?:actual|contempor[aá]neo)\b/g,
 /\ben un mundo cada vez más\b/g,/\ben (?:el )?[aá]mbito de\b/g,/\bun enfoque (?:integral|holístico|multifacético|multidisciplinario)\b/g,/\bmultifac[eé]tic[oa]s?\b/g,/\bhol[ií]stic[oa]s?\b/g,
 /\bsubraya (?:la|el) (?:importancia|necesidad)\b/g,/\bpone(?:n)? de manifiesto\b/g,/\barroja(?:r)? luz\b/g,/\bdesentra[ñn]a(?:r)?\b/g,/\bsumergi(?:rse|rnos)\b/g,
 /\bintrincad[oa]s?\b/g,/\btapiz\b/g,/\bnavega(?:r|ndo)? (?:por )?(?:el|la|los|las) (?:complej|desaf)/g,/\ben (?:última instancia|conclusión|resumen|definitiva)\b/g,
 /\bno solo\b[^.]{3,80}\bsino (?:que )?también\b/g,/\ba lo largo de la historia\b/g,/\bdesaf[ií]os y oportunidades\b/g,/\bsin lugar a dudas\b/g,
 /\bconstituye(?:n)? (?:un|una|el|la) (?:pilar|requisito|eje|campo|aspecto|elemento)\b/g,
 /\bde manera (?:significativa|considerable|integral)\b/g,/\bcontribuye(?:n)? al (?:desarrollo|fortalecimiento|crecimiento)\b/g,
 /\batraviesa(?:n)? un momento de\b/g,/\buna reflexión profunda\b/g,/\badquiere(?:n)? (?:una )?(?:creciente )?importancia\b/g,
 /\boportunidades (?:relevantes|significativas)\b/g,/\bmúltiples dimensiones\b/g,/\bdiversos y complejos\b/g,/\bfomentar una cultura\b/g,/\bun pilar (?:esencial|fundamental)\b/g
];
var CHATBOT=[
 [/\bcomo (?:un )?(?:modelo de lenguaje|asistente de ia|ia\b)/i,"«como modelo de lenguaje»"],[/\bespero que (?:esto|esta respuesta) (?:te|le) (?:ayude|sirva)/i,"«espero que esto te ayude»"],
 [/\b(?:aqu[ií]|a continuaci[oó]n) (?:tienes|te presento|te dejo|encontrar[aá]s)\b/i,"«aquí tienes»"],[/^\s*(?:¡claro!|claro,|por supuesto[,!])/im,"arranque de respuesta de chat («¡Claro!»)"],
 [/\[(?:insert|insertar|tu nombre|nombre del autor|your name)[^\]]*\]/i,"marca sin completar («[insertar…]»)"],[/lorem ipsum/i,"«Lorem ipsum»"],
 [/\bas an ai\b|\bi (?:cannot|can't) (?:browse|access)\b/i,"frase de chatbot en inglés"],[/\*\*[^*\n]{2,60}\*\*|^#{2,4}\s/m,"marcas de Markdown sin convertir (** o ##)"],[/\bcitation needed\b|\[(?:cita|fuente) (?:necesaria|requerida)\]/i,"«cita necesaria»"]
];
var CONECT=/^(además|asimismo|por otro lado|sin embargo|por lo tanto|en este sentido|en conclusión|en resumen|de esta manera|por ejemplo|cabe destacar|en definitiva|ahora bien|en primer lugar|en segundo lugar|en tercer lugar)\b/i;
function tramo(v,tramos,menor){for(var i=0;i<tramos.length;i++){if(menor?v<tramos[i][0]:v>tramos[i][0])return tramos[i][1]}return 0}
C.UMBRALES=UMBRALES;
C.senalesIA=function(texto){
 var U=UMBRALES,t=String(texto||""),w=nwords(t),sen=[],pts=0,res=[];
 if(w<U.minPalabras)return {indice:null,nivel:"sin datos",senales:[],residuos:[],motivo:"El texto es muy corto para estimar señales."};
 function suma(n,txt,p){if(p>0){pts+=p;sen.push({n:n,txt:txt,pts:p})}}
 var low=t.toLowerCase(),m=0,vistas=[];
 MARCAS.forEach(function(re){re.lastIndex=0;var x=low.match(re);if(x){m+=x.length;vistas.push(x[0].length>50?x[0].slice(0,47)+"…":x[0])}});
 var dens=m/w*1000;
 var pm=Math.round(dens*U.marcas.porMil);if(vistas.length<U.marcas.minDistintas)pm=Math.min(4,pm);
 suma("Frases típicas de texto generado",m+" aparición"+(m===1?"":"es")+" (~"+dens.toFixed(1).replace(".",",")+" cada 1.000 palabras): "+vistas.slice(0,5).map(function(v){return "«"+v+"»"}).join(", "),Math.min(U.marcas.tope,pm));
 var ss=t.replace(/\s+/g," ").split(/(?<=[.!?…])\s+(?=[A-ZÁÉÍÓÚÑ¿¡"«(\d])/).filter(function(x){return nwords(x)>=3});
 var sents=ss.map(nwords);
 if(sents.length>=U.oraciones.min){var c1=cv(sents);suma("Oraciones de largo muy parejo","Variación de "+c1.toFixed(2).replace(".",",")+" (en textos humanos suele superar 0,50).",tramo(c1,U.oraciones.tramos,true))}
 var paras=t.split(/\n+/).map(nwords).filter(function(n){return n>=20});
 if(paras.length>=U.parrafos.min){var c2=cv(paras);suma("Párrafos de largo muy parejo","Variación de "+c2.toFixed(2).replace(".",",")+" entre "+paras.length+" párrafos.",tramo(c2,U.parrafos.tramos,true))}
 if(ss.length>=U.conectores.min){var sh=ss.filter(function(x){return CONECT.test(x.trim())}).length/ss.length;suma("Muchas oraciones arrancan con conectores",Math.round(sh*100)+" % de las oraciones («Además,», «Asimismo,», «En primer lugar,»…).",tramo(sh,U.conectores.tramos,false))}
 var rayas=(t.match(/[—–]/g)||[]).length/w*1000;
 if(rayas>U.rayas.porMil)suma("Muchas rayas largas",rayas.toFixed(1).replace(".",",")+" cada 1.000 palabras.",U.rayas.puntos);
 if(w>=U.concrecion.min){
  var conc=0;ss.forEach(function(x){var tk=x.trim().split(/\s+/);tk.slice(1).forEach(function(q){if(/^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}/.test(q)||/\d/.test(q))conc++})});
  conc+=Math.floor((t.match(/["«“]/g)||[]).length/2);
  var pc=conc/w*100;
  if(pc<U.concrecion.porCien)suma("Pocos datos concretos","Solo "+pc.toFixed(1).replace(".",",")+" nombres propios, cifras o citas cada 100 palabras (en textos con fuentes suele haber varios más).",U.concrecion.puntos);
 }
 CHATBOT.forEach(function(r){if(r[0].test(t))res.push(r[1])});
 if(res.length)suma("Restos de copia de un chatbot o de plantilla",res.join("; "),Math.min(U.restos.tope,res.length*U.restos.puntos));
 var idx=Math.min(100,pts),B=U.bandas;
 return {indice:idx,nivel:idx>=B[2]?"muchas":idx>=B[1]?"varias":idx>=B[0]?"algunas":"pocas",senales:sen,residuos:res};
};

/* ---------- 3. Referencias y citas ---------- */
var HEAD=/^\s*(?:\d+[.)]?\s*)?(?:referencias(?: bibliogr[aá]ficas)?|bibliograf[ií]a|obras citadas|references|fuentes consultadas)\s*:?\s*$/i;
C.partir=function(texto){
 var lines=String(texto||"").split(/\n+/),at=-1;
 for(var i=lines.length-1;i>=0;i--){if(HEAD.test(lines[i])){at=i;break}}
 if(at<0)return {cuerpo:texto,refs:[],hay:false};
 return {cuerpo:lines.slice(0,at).join("\n"),refs:lines.slice(at+1).map(function(l){return l.trim()}).filter(function(l){return l.length>=20}),hay:true};
};
var DOI=/10\.\d{4,9}\/[^\s"<>]+/;
C.refItems=function(refs){
 return refs.map(function(r){
  var d=(r.match(DOI)||[""])[0].replace(/[.,;)\]]+$/,""),y=(r.match(/\(\s*((?:19|20)\d{2})[a-z]?\s*\)|\(\s*(s\.\s?f\.|n\.\s?d\.)\s*\)/)||[]),
      first=ntok((r.split(/[,(]/)[0]||"").split(/\s+/)[0]);
  var tit=(r.match(/\)\.?\s*(.+?)[.?!]\s+[A-ZÁÉÍÓÚÑ¿]/)||[])[1]||"";
  return {texto:r,doi:d,anio:y[1]||(y[2]?"s. f.":""),apa:!!y[0],url:/https?:\/\//.test(r),autor:first,titulo:tit};
 });
};
var NAME="[A-ZÁÉÍÓÚÑ][\\p{L}'’\\-]+";
C.citas=function(cuerpo){
 var pares=Object.create(null),txt=String(cuerpo||"").replace(/\s+/g," ");
 function add(a,y){var k=ntok(a)+"|"+y;if(ntok(a).length>1&&!pares[k])pares[k]={autor:a,anio:y}}
 var re1=/\(([^()]{3,200}?)\)/g,m;
 while((m=re1.exec(txt))){
  if(!/(?:19|20)\d{2}/.test(m[1]))continue;
  m[1].split(";").forEach(function(p){
   p=p.trim().replace(/^(?:cf\.|v[eé]ase|ver|p\. ej\.)\s*/i,"");
   var a=p.match(new RegExp("^("+NAME+")","u")),y=p.match(/\b((?:19|20)\d{2})[a-z]?\b/);
   if(a&&y&&p.length<90)add(a[1],y[1]);
  });
 }
 var re2=new RegExp("("+NAME+")(?:\\s(?:y|e|&)\\s"+NAME+")?(?:\\set\\sal\\.)?\\s\\(((?:19|20)\\d{2})[a-z]?\\)","gu");
 while((m=re2.exec(txt)))add(m[1],m[2]);
 return Object.keys(pares).map(function(k){return pares[k]});
};
C.cruzar=function(citas,items){
 var sinRef=citas.filter(function(c){return !items.some(function(r){return r.autor===ntok(c.autor)&&(r.anio===c.anio||r.anio==="s. f.")})});
 var sinCitar=items.filter(function(r){return r.autor&&!citas.some(function(c){return ntok(c.autor)===r.autor&&(c.anio===r.anio)})});
 return {sinRef:sinRef,sinCitar:sinCitar};
};

/* ---------- 4. Verificación a pedido en Crossref (solo las referencias) ---------- */
function toks(s){return norm(s).split(" ").filter(function(w){return w.length>3})}
function solape(titulo,ref){var t=toks(titulo),r=" "+norm(ref)+" ";if(!t.length)return 0;return t.filter(function(w){return r.indexOf(" "+w+" ")>=0||r.indexOf(w)>=0}).length/t.length}
function getJSON(url,ms){
 var ctl=typeof AbortController!=="undefined"?new AbortController():null,timer=ctl&&setTimeout(function(){ctl.abort()},ms||9000);
 return fetch(url,ctl?{signal:ctl.signal}:{}).then(function(r){clearTimeout(timer);if(r.status===404)return {nf:true};if(!r.ok)throw new Error("http "+r.status);return r.json()},function(e){clearTimeout(timer);throw e});
}
C.verificarUna=function(it){
 if(it.doi){
  return getJSON("https://api.crossref.org/works/"+encodeURI(it.doi)).then(function(j){
   if(j.nf)return {e:"doi-no",txt:"El DOI no figura en Crossref (puede ser de otra agencia, como DataCite)."};
   var t=((j.message||{}).title||[""])[0];
   return solape(t,it.texto)>=0.5?{e:"ok",txt:"DOI verificado."}:{e:"distinto",txt:"El DOI existe pero corresponde a otro título: «"+clip(t,90)+"»."};
  });
 }
 return getJSON("https://api.crossref.org/works?rows=1&select=DOI,title&query.bibliographic="+encodeURIComponent(it.texto.slice(0,250))).then(function(j){
  var h=((j.message||{}).items||[])[0],t=h&&h.title&&h.title[0];
  if(t&&solape(t,it.texto)>=0.7)return {e:"ok",txt:"Encontrada en Crossref."};
  return {e:"no",txt:"Sin coincidencia en Crossref (puede ser un libro, informe, norma o nota de prensa)."};
 });
};
/* corre de a 3, hasta 40 referencias; onStep(hechas,total) para mostrar avance */
C.verificar=function(items,onStep){
 var lista=items.slice(0,40),res=new Array(lista.length),next=0,done=0;
 return new Promise(function(ok){
  if(!lista.length)return ok({res:[],items:[],truncado:false});
  function worker(){
   var i=next++;if(i>=lista.length)return;
   C.verificarUna(lista[i]).catch(function(){return {e:"error",txt:"No se pudo consultar."}}).then(function(r){
    res[i]=r;done++;if(onStep)onStep(done,lista.length);
    if(done===lista.length)ok({res:res,items:lista,truncado:items.length>40});else worker();
   });
  }
  for(var k=0;k<Math.min(3,lista.length);k++)worker();
 });
};

/* ---------- 5. Cosas propias del proceso ---------- */
var RANGO={"Periodismo":[600,1500],"Académico":[2500,6000]};
C.identidad=function(texto,nombre,email){
 var h=[],t=String(texto||""),nt=norm(t);
 var hall=String(nombre||"").split(/\s+/).map(ntok).filter(function(p){return p.length>=3&&(" "+nt+" ").indexOf(" "+p+" ")>=0});
 if(hall.length)h.push("aparece el nombre del autor ("+hall.map(function(p){return "«"+p+"»"}).join(", ")+")");
 if(email&&t.toLowerCase().indexOf(String(email).toLowerCase())>=0)h.push("aparece el mail del autor");
 var otros=t.match(/[\w.+-]+@[\w-]+\.[\w.-]+/g);if(otros&&!h.some(function(x){return /mail/.test(x)}))h.push("aparece una dirección de mail ("+otros[0]+")");
 var af=t.match(/\b(?:universidad|facultad|ucema|departamento de)\b[^.\n]{0,60}/i);if(af)h.push("posible afiliación: «"+clip(af[0],60)+"»");
 return h;
};

/* ---------- Informe ---------- */
C.analizar=function(inp){
 var texto=String(inp.texto||""),pz=C.partir(texto),palabras=nwords(texto),lin=inp.linea||"",r=RANGO[lin];
 var rep={palabras:palabras,linea:lin};
 rep.rango=r?{min:r[0],max:r[1],ok:palabras>=r[0]&&palabras<=r[1],txt:r[0].toLocaleString("es-AR")+" a "+r[1].toLocaleString("es-AR")}:null;
 var co=C.coincidencias(texto,inp.notas||[],inp.submissionId),mx=co.length?co[0].pct:0;
 rep.plagio={pct:mx,nivel:nivelPlagio(mx),coincidencias:co,repetidas:C.repetidas(texto),comparadas:(inp.notas||[]).length};
 /* otros envíos del mismo contacto y títulos repetidos (solo con datos ya cargados en el panel) */
 rep.reenvios=(inp.otros||[]).filter(function(o){return o.id!==inp.submissionId&&(norm(o.titulo)===norm(inp.titulo)||(inp.email&&o.email&&o.email.toLowerCase()===String(inp.email).toLowerCase()))}).map(function(o){return {track:o.track,titulo:o.titulo,igualTitulo:norm(o.titulo)===norm(inp.titulo)}}).slice(0,4);
 rep.ia=C.senalesIA(texto);
 var items=C.refItems(pz.refs);
 rep.refs={presente:pz.hay,n:items.length,items:items,
  apa:items.filter(function(i){return i.apa}).length,doi:items.filter(function(i){return i.doi||i.url}).length};
 var citas=C.citas(pz.cuerpo),cr=C.cruzar(citas,items);
 rep.citas={n:citas.length,sinRef:cr.sinRef.slice(0,8),sinRefN:cr.sinRef.length,sinCitar:cr.sinCitar.slice(0,6).map(function(r){return clip(r.texto,70)}),sinCitarN:cr.sinCitar.length};
 rep.identidad=C.identidad(texto,inp.nombre,inp.email);
 rep.frases=C.frasesParaBuscar(pz.cuerpo,3);
 rep.fila=armarFilas(rep);
 rep.sugerencia=sugerir(rep);
 return rep;
};
function armarFilas(r){
 var f=[],p=r.plagio,ia=r.ia;
 f.push({k:"Coincidencias con Junto",n:p.nivel==="alta"?"atn":p.nivel==="media"?"rev":"ok",tag:{sin:"Sin coincidencias",baja:"Baja",media:"Media",alta:"Alta"}[p.nivel],
  txt:p.coincidencias.length?"Hasta "+String(p.pct).replace(".",",")+" % del texto coincide con «"+clip(p.coincidencias[0].titulo,60)+"». Compara solo con "+p.comparadas+" nota"+(p.comparadas===1?"":"s")+" cargada"+(p.comparadas===1?"":"s")+"; la web se busca a mano.":"Nada coincidente en "+p.comparadas+" nota"+(p.comparadas===1?"":"s")+" cargada"+(p.comparadas===1?"":"s")+". La web se busca a mano (atajos abajo)."});
 if(r.reenvios.length)f.push({k:"Reenvíos",n:"rev",tag:"Revisar",txt:"Hay "+r.reenvios.length+" envío"+(r.reenvios.length>1?"s":"")+" con el mismo título o del mismo contacto ("+r.reenvios.map(function(o){return o.track}).join(", ")+")."});
 if(ia.indice===null)f.push({k:"Señales de IA",n:"rev",tag:"Sin datos",txt:ia.motivo});
 else f.push({k:"Señales de IA",n:ia.indice>=UMBRALES.bandas[2]||ia.residuos.length?"atn":ia.indice>=UMBRALES.bandas[0]?"rev":"ok",tag:ia.indice+" %",
  txt:{pocas:"Pocas señales.",algunas:"Algunas señales.",varias:"Varias señales.",muchas:"Muchas señales."}[ia.nivel]+" Es un índice de estilo, no un detector: no dice qué parte escribió una IA."+(ia.residuos.length?" Hay restos de copia de chatbot o plantilla.":"")});
 if(r.linea==="Académico"||r.refs.presente){
  if(!r.refs.presente)f.push({k:"Referencias",n:r.linea==="Académico"?"atn":"rev",tag:r.linea==="Académico"?"Faltan":"No hay",txt:"No se encontró un apartado «Referencias» o «Bibliografía»."});
  else f.push({k:"Referencias",n:(r.refs.n&&r.refs.apa/r.refs.n<0.6)||r.citas.sinRefN>=3?"rev":"ok",tag:r.refs.n+" referencias",
   txt:r.refs.apa+" de "+r.refs.n+" con año entre paréntesis (formato APA); "+r.refs.doi+" con DOI o enlace. Citas sin referencia: "+r.citas.sinRefN+". Referencias sin citar: "+r.citas.sinCitarN+"."});
 }
 f.push({k:"Extensión",n:r.rango?(r.rango.ok?"ok":"rev"):"ok",tag:r.palabras.toLocaleString("es-AR")+" palabras",txt:r.rango?(r.rango.ok?"Dentro del rango de "+r.linea+" ("+r.rango.txt+"). El máximo de 24 páginas no se puede medir desde el texto.":"Fuera del rango de "+r.linea+" ("+r.rango.txt+"). Las referencias cuentan en el total."):"La línea del envío no tiene rango definido."});
 f.push({k:"Identidad",n:r.identidad.length?"rev":"ok",tag:r.identidad.length?"Revisar":"Sin rastros",txt:r.identidad.length?"Antes de pasarlo a quien revisa: "+r.identidad.join("; ")+".":"No aparece el nombre, el mail ni una afiliación en el texto. Los metadatos del archivo Word hay que limpiarlos aparte."});
 return f;
}
function sugerir(r){
 var atn=[],rev=[];
 if(r.plagio.nivel==="alta")atn.push("coincidencia alta con una nota de Junto");
 if(r.ia.residuos&&r.ia.residuos.length)atn.push("restos de copia de chatbot o plantilla");
 if(r.linea==="Académico"&&!r.refs.presente)atn.push("no hay referencias");
 if(r.plagio.nivel==="media")rev.push("coincidencia media con una nota de Junto");
 if(r.reenvios.length)rev.push("reenvío o título repetido");
 if(r.ia.indice!==null&&r.ia.indice>=UMBRALES.bandas[1])rev.push("varias señales de estilo de IA");
 if(r.rango&&!r.rango.ok)rev.push("extensión fuera de rango");
 if(r.identidad.length)rev.push("datos que identifican al autor");
 if(r.citas.sinRefN>=3)rev.push("citas sin referencia");
 if(atn.length)return {n:"atn",txt:"Revisar antes de pasar a lectura: "+atn.concat(rev).join("; ")+". Si se confirma, corresponde la regla de «qué no se publica»: se le explica al autor por escrito y puede reenviar."};
 if(rev.length)return {n:"rev",txt:"Se puede pasar a lectura tras resolver: "+rev.join("; ")+"."};
 return {n:"ok",txt:"Sin alertas para pasar a lectura. Falta la búsqueda manual en la web y, si es Académico, verificar las referencias."};
}

/* ---------- Dibujo del informe ---------- */
function tag(n,t){return '<span class="chk-tag chk-'+n+'">'+esc(t)+'</span>'}
C.html=function(r,v){
 var h='<div class="chk"><p class="chk-sug">'+tag(r.sugerencia.n,{ok:"Sin alertas",rev:"Revisar",atn:"Atención"}[r.sugerencia.n])+' '+esc(r.sugerencia.txt)+'</p><dl class="facts chk-f">';
 r.fila.forEach(function(f){h+='<div><dt>'+esc(f.k)+'</dt><dd>'+tag(f.n,f.tag)+' '+esc(f.txt)+'</dd></div>'});
 h+='</dl>';
 if(v){
  var c={ok:0,no:0,doi:0,err:0};v.res.forEach(function(x){if(x.e==="ok")c.ok++;else if(x.e==="error")c.err++;else c.no++});
  h+='<p class="chk-v">'+tag(c.no&&c.no/v.res.length>=0.4?"rev":"ok","Crossref")+' De '+v.res.length+' referencias consultadas, '+c.ok+(c.ok===1?' se verificó':' se verificaron')+' y '+c.no+' no'+(c.err?' ('+c.err+' no se pudieron consultar)':'')+'.'+(v.truncado?' Solo se consultaron las primeras 40.':'')+' Que una referencia no aparezca no prueba que sea inventada: los libros, informes, normas y notas de prensa suelen no estar en Crossref.</p>';
 }
 h+='<details class="chk-d"><summary>Ver el detalle</summary><div class="chk-body">';
 if(r.plagio.coincidencias.length){h+='<h4>Coincidencias con notas de Junto</h4><ul>';r.plagio.coincidencias.forEach(function(c){h+='<li><b>'+String(c.pct).replace(".",",")+' %</b> con «'+esc(c.titulo)+'»'+(c.publicada?'':' (borrador)')+(c.frase?'. Tramo más largo en común: «'+esc(clip(c.frase,200))+'»':'')+'</li>'});h+='</ul>'}
 if(r.plagio.repetidas.length){h+='<h4>Oraciones repetidas dentro del texto</h4><ul>'+r.plagio.repetidas.map(function(s){return '<li>'+esc(s)+'</li>'}).join("")+'</ul>'}
 if(r.reenvios.length){h+='<h4>Otros envíos relacionados</h4><ul>'+r.reenvios.map(function(o){return '<li>'+esc(o.track)+' · '+esc(o.titulo)+(o.igualTitulo?' (mismo título)':' (mismo contacto)')+'</li>'}).join("")+'</ul>'}
 if(r.ia.senales&&r.ia.senales.length){h+='<h4>Señales de IA (índice '+r.ia.indice+' de 100)</h4><ul>'+r.ia.senales.map(function(s){return '<li><b>'+esc(s.n)+'</b> (+'+s.pts+'): '+esc(s.txt)+'</li>'}).join("")+'</ul><p class="chk-n">Un índice alto puede salir en textos humanos muy formales o escritos en un segundo idioma, y uno bajo no prueba que no se haya usado IA. Nunca alcanza para decidir: la evidencia que sirve son las citas que no existen y la conversación con el autor.</p>'}
 if(r.refs.presente&&(r.citas.sinRefN||r.citas.sinCitarN)){
  h+='<h4>Citas y referencias que no se cruzan</h4><ul>';
  if(r.citas.sinRefN)h+='<li>Citadas en el texto y sin referencia ('+r.citas.sinRefN+'): '+r.citas.sinRef.map(function(c){return esc(c.autor+" "+c.anio)}).join(", ")+(r.citas.sinRefN>r.citas.sinRef.length?'…':'')+'</li>';
  if(r.citas.sinCitarN)h+='<li>En la lista y sin citar en el texto ('+r.citas.sinCitarN+'): '+r.citas.sinCitar.map(esc).join(" · ")+'</li>';
  h+='</ul><p class="chk-n">Los autores institucionales o con apellido compuesto pueden figurar como falta sin serlo.</p>';
 }
 if(v){
  var malas=[];v.items.forEach(function(it,i){var x=v.res[i];if(x&&x.e!=="ok")malas.push('<li>'+esc(clip(it.texto,120))+' — '+esc(x.txt)+'</li>')});
  if(malas.length)h+='<h4>Referencias sin verificar</h4><ul>'+malas.join("")+'</ul>';
 }
 if(r.frases.length){
  h+='<h4>Buscar en la web a mano</h4><p class="chk-n">Cada enlace abre una búsqueda con una frase del texto entre comillas. Recién al tocarlo esa frase llega al buscador.</p><ul>'+r.frases.map(function(f){
   var q=encodeURIComponent('"'+f.replace(/[“”«»]/g,"")+'"');
   return '<li>'+esc(clip(f,140))+' <a href="https://www.google.com/search?q='+q+'" target="_blank" rel="noopener noreferrer">Google</a> · <a href="https://scholar.google.com/scholar?q='+q+'" target="_blank" rel="noopener noreferrer">Académico</a></li>'}).join("")+'</ul>';
 }
 h+='</div></details>';
 if(r.refs.presente&&r.refs.n&&!v)h+='<div class="ok-actions"><button class="btn btn-line sm" type="button" data-act="chk-refs">Verificar referencias en Crossref</button></div><p class="chk-n">Solo se consultan las referencias, no el texto. Puede tardar unos segundos.</p>';
 h+='<div class="ok-actions"><button class="btn btn-line sm" type="button" data-act="chk-copy">Copiar el resumen a las notas internas</button></div></div>';
 return h;
};
/* Versión en texto plano para las notas internas */
C.texto=function(r,v,fecha){
 var L=["Chequeos del texto"+(fecha?" · "+fecha:"")+" (apoyo, no veredicto)"];
 r.fila.forEach(function(f){L.push("- "+f.k+": "+f.tag+". "+f.txt)});
 if(v){var ok=v.res.filter(function(x){return x.e==="ok"}).length;L.push("- Crossref: "+ok+" de "+v.res.length+" referencias verificadas.")}
 L.push("Sugerencia: "+r.sugerencia.txt);
 return L.join("\n");
};

root.JRChk=C;
if(typeof module!=="undefined"&&module.exports)module.exports=C;
})(typeof window!=="undefined"?window:globalThis);
