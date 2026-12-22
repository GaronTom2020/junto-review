/* Junto · chequeos del texto de un envío (solo panel del equipo; se carga cuando se usa).
   Todo corre en el navegador y es gratuito. Nada del texto sale del aparato, salvo que el equipo toque «Verificar referencias»:
   ahí se consultan Crossref (api.crossref.org) con las REFERENCIAS del texto (datos bibliográficos públicos), nunca el cuerpo.
   Es un apoyo para quien coordina, no un veredicto. Dos números, como en los detectores comerciales, con los pasajes a la vista:
   · Plagio: % del texto que coincide, en tramos de 6 o más palabras seguidas, con las notas de Junto. La web no se compara.
   · IA: % del texto que está en oraciones con rasgos de texto generado (frases típicas, conectores, restos de chatbot…).
     NO es un detector: es una heurística de estilo, y puede equivocarse en los dos sentidos. */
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

/* ---------- Umbrales (todo lo ajustable está acá) ---------- */
var UMBRALES={
 K:6,                       // palabras seguidas iguales para contar como coincidencia
 minPalabras:150,           // por debajo, no se estima IA
 oracion:{minPalabras:6,marca1:35,marcas2:60,conector:15,sinDatos:10,parejo:10,restos:100,marcar:35}, // puntos por oración; se marca desde «marcar»
 parejo:{minOraciones:10,cv:0.40,banda:0.25},               // oraciones de largo parejo: variación bajo cv y largo dentro de ±banda de la mediana
 avisar:{plagio:15,ia:50}   // desde este % el número se destaca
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
 [/\b(?:aqu[ií]|a continuaci[oó]n) (?:tienes|te presento|te dejo|encontrar[aá]s)\b/i,"«aquí tienes»"],[/^\s*(?:¡claro!|claro,|por supuesto[,!])/i,"arranque de respuesta de chat («¡Claro!»)"],
 [/\[(?:insert|insertar|tu nombre|nombre del autor|your name)[^\]]*\]/i,"marca sin completar («[insertar…]»)"],[/lorem ipsum/i,"«Lorem ipsum»"],
 [/\bas an ai\b|\bi (?:cannot|can't) (?:browse|access)\b/i,"frase de chatbot en inglés"],[/\*\*[^*\n]{2,60}\*\*|^#{2,4}\s/,"marcas de Markdown sin convertir (** o ##)"],[/\bcitation needed\b|\[(?:cita|fuente) (?:necesaria|requerida)\]/i,"«cita necesaria»"]
];
var CONECT=/^(además|asimismo|por otro lado|sin embargo|por lo tanto|en este sentido|en conclusión|en resumen|de esta manera|por ejemplo|cabe destacar|en definitiva|ahora bien|en primer lugar|en segundo lugar|en tercer lugar)\b/i;
C.UMBRALES=UMBRALES;

/* ---------- 1 y 2. Pasajes: plagio (contra notas de Junto) e IA (oración por oración) ---------- */
var SENT_RE=/(?<=[.!?…])\s+(?=[A-ZÁÉÍÓÚÑ¿¡"«(\d])/;
function armar(body){
 var G=[],paras=[];
 String(body||"").split(/\n+/).forEach(function(par){
  par=par.trim();if(!par)return;
  var ps=[];par.replace(/\s+/g," ").split(SENT_RE).forEach(function(sx){
   var toks=sx.split(/\s+/).filter(Boolean).map(function(w){var o={w:w,n:ntok(w)};G.push(o);return o});
   if(toks.length)ps.push({txt:sx,toks:toks});
  });
  if(ps.length)paras.push(ps);
 });
 return {G:G,paras:paras};
}
function concreto(txt){
 var tk=txt.trim().split(/\s+/);
 if(/["«“]/.test(txt))return true;
 return tk.slice(1).some(function(q){return /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}/.test(q)||/\d/.test(q)});
}
function puntuar(txt,w,ctx){
 var U=UMBRALES.oracion,low=txt.toLowerCase(),p=0,r=[],vistas=[];
 CHATBOT.forEach(function(c){if(c[0].test(txt)){p+=U.restos;r.push("resto de chatbot o plantilla: "+c[1])}});
 MARCAS.forEach(function(re){re.lastIndex=0;var x=low.match(re);if(x)vistas.push(x[0].length>40?x[0].slice(0,37)+"…":x[0])});
 if(vistas.length>=2){p+=U.marcas2;r.push("frases típicas de texto generado: "+vistas.slice(0,3).map(function(v){return "«"+v+"»"}).join(", "))}
 else if(vistas.length===1){p+=U.marca1;r.push("frase típica de texto generado: «"+vistas[0]+"»")}
 if(CONECT.test(txt.trim())){p+=U.conector;r.push("arranca con un conector")}
 if(w>=10&&!concreto(txt)){p+=U.sinDatos;r.push("sin nombres, cifras ni citas")}
 if(ctx.parejo&&w>=8&&Math.abs(w-ctx.mediana)<=ctx.mediana*UMBRALES.parejo.banda){p+=U.parejo;r.push("largo parecido al de casi todas las demás")}
 return {p:p,r:r};
}
C.pasajes=function(body,notas,excluirSub){
 var U=UMBRALES,K=U.K,A=armar(body),G=A.G,idxs=[],nw=[];
 G.forEach(function(g,i){if(g.n){idxs.push(i);nw.push(g.n)}});
 var total=nw.length,fuentes=Object.create(null),comparadas=0;
 /* plagio: tramos de K palabras seguidas que están igual en alguna nota */
 (notas||[]).forEach(function(n){
  if(excluirSub&&n.submission_id&&n.submission_id===excluirSub)return;
  var nb=stripNote(n.cuerpo).split(/\s+/).map(ntok).filter(Boolean);if(nb.length<K+4)return;
  comparadas++;
  var set=Object.create(null);for(var i=0;i+K<=nb.length;i++)set[nb.slice(i,i+K).join(" ")]=1;
  for(var j=0;j+K<=nw.length;j++){
   if(set[nw.slice(j,j+K).join(" ")]){for(var g=idxs[j];g<=idxs[j+K-1];g++){if(!G[g].cov){G[g].cov=n.titulo||n.id;if(G[g].n)fuentes[G[g].cov]=(fuentes[G[g].cov]||0)+1}}}
  }
 });
 var cubiertas=0;Object.keys(fuentes).forEach(function(k){cubiertas+=fuentes[k]});
 var plagio={pct:total?Math.round(cubiertas/total*1000)/10:0,comparadas:comparadas,
  fuentes:Object.keys(fuentes).map(function(k){return {titulo:k,pct:Math.round(fuentes[k]/total*1000)/10}}).sort(function(a,b){return b.pct-a.pct}).slice(0,3)};
 /* IA: puntaje por oración */
 var sl=[];A.paras.forEach(function(ps){ps.forEach(function(sn){var w=sn.toks.filter(function(t){return t.n}).length;if(w>=3)sl.push(w)})});
 var ctx={parejo:false,mediana:0};
 if(sl.length>=U.parejo.minOraciones){var o=sl.slice().sort(function(a,b){return a-b});ctx.mediana=o[Math.floor(o.length/2)];ctx.parejo=cv(sl)<U.parejo.cv}
 var iaPal=0,iaN=0,residuos=[];
 A.paras.forEach(function(ps,pi){ps.forEach(function(sn,si){
  var w=sn.toks.filter(function(t){return t.n}).length;sn.flag=false;
  if(w<U.oracion.minPalabras)return;
  var sc=puntuar(sn.txt,w,ctx);
  if(sc.p>=U.oracion.marcar){sn.flag=true;sn.why=sc.r;iaPal+=w;iaN++;sc.r.forEach(function(x){if(/^resto/.test(x)&&residuos.indexOf(x)<0)residuos.push(x)})}
 })});
 var ia=total>=U.minPalabras?{pct:Math.round(iaPal/total*1000)/10,oraciones:iaN,residuos:residuos}:{pct:null,oraciones:0,residuos:[],motivo:"El texto es muy corto para estimar IA."};
 /* segmentos para dibujar: se agrupan palabras seguidas con el mismo motivo */
 var out=[];
 A.paras.forEach(function(ps,pi){
  var segs=[],cur=null;
  ps.forEach(function(sn,si){sn.toks.forEach(function(t){
   var key="",k="",r="";
   if(t.cov){k="p";key="p:"+t.cov;r="Coincide con la nota «"+t.cov+"»"}
   else if(sn.flag){k="i";key="i:"+pi+"."+si;r="Parece texto generado: "+sn.why.join("; ")}
   if(!cur||cur.key!==key){cur={key:key,k:k,r:r,t:[]};segs.push(cur)}
   cur.t.push(t.w);
  })});
  out.push(segs.map(function(s){return {k:s.k,r:s.r,t:s.t.join(" ")}}));
 });
 return {plagio:plagio,ia:ia,parrafos:out,palabras:total};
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
 var texto=String(inp.texto||""),pz=C.partir(texto),palabras=nwords(texto),lin=inp.linea||"",r0=RANGO[lin];
 var ps=C.pasajes(pz.cuerpo,inp.notas||[],inp.submissionId);
 var rep={palabras:palabras,linea:lin,plagio:ps.plagio,ia:ps.ia,parrafos:ps.parrafos};
 rep.rango=r0?{min:r0[0],max:r0[1],ok:palabras>=r0[0]&&palabras<=r0[1],txt:r0[0].toLocaleString("es-AR")+" a "+r0[1].toLocaleString("es-AR")}:null;
 rep.reenvios=(inp.otros||[]).filter(function(o){return o.id!==inp.submissionId&&(norm(o.titulo)===norm(inp.titulo)||(inp.email&&o.email&&o.email.toLowerCase()===String(inp.email).toLowerCase()))}).map(function(o){return {track:o.track,titulo:o.titulo,igualTitulo:norm(o.titulo)===norm(inp.titulo)}}).slice(0,4);
 var items=C.refItems(pz.refs);
 rep.refs={presente:pz.hay,n:items.length,items:items,apa:items.filter(function(i){return i.apa}).length};
 var citas=C.citas(pz.cuerpo),cr=C.cruzar(citas,items);
 rep.citas={sinRefN:cr.sinRef.length,sinRef:cr.sinRef.slice(0,6),sinCitarN:cr.sinCitar.length};
 rep.identidad=C.identidad(texto,inp.nombre,inp.email);
 rep.frases=C.frasesParaBuscar(pz.cuerpo,3);
 rep.avisos=avisos(rep);
 return rep;
};
/* Solo lo que merece mirarse; si no hay nada, la lista queda vacía */
function avisos(r){
 var a=[];
 if(r.rango&&!r.rango.ok)a.push("Extensión fuera del rango de "+r.linea+" ("+r.palabras.toLocaleString("es-AR")+" palabras; va de "+r.rango.txt+").");
 if(r.linea==="Académico"&&!r.refs.presente)a.push("No se encontró un apartado «Referencias» o «Bibliografía».");
 if(r.refs.presente&&r.refs.n&&r.refs.apa/r.refs.n<0.6)a.push("Solo "+r.refs.apa+" de "+r.refs.n+" referencias tienen el año entre paréntesis (formato APA).");
 if(r.citas.sinRefN>=2)a.push(r.citas.sinRefN+" citas del texto no tienen referencia: "+r.citas.sinRef.map(function(c){return c.autor+" "+c.anio}).join(", ")+(r.citas.sinRefN>r.citas.sinRef.length?"…":"")+".");
 if(r.citas.sinCitarN>=2)a.push(r.citas.sinCitarN+" referencias no se citan en el texto.");
 if(r.reenvios.length)a.push("Hay "+r.reenvios.length+" envío"+(r.reenvios.length>1?"s":"")+" con el mismo título o del mismo contacto ("+r.reenvios.map(function(o){return o.track}).join(", ")+").");
 if(r.identidad.length)a.push("Antes de pasarlo a quien revisa: "+r.identidad.join("; ")+".");
 return a;
}
function pctTxt(n){return String(n).replace(".",",")+" %"}
function parrafosHTML(r){
 return r.parrafos.map(function(segs){
  return '<p>'+segs.map(function(s){
   return s.k?'<span class="chk-m chk-m-'+s.k+'" role="button" tabindex="0" data-r="'+esc(s.r)+'">'+esc(s.t)+'</span>':esc(s.t);
  }).join(" ")+'</p>';
 }).join("");
}
C.html=function(r,v){
 var U=UMBRALES,P=r.plagio,I=r.ia;
 var marcadosP=r.parrafos.reduce(function(a,ps){return a+ps.filter(function(s){return s.k==="p"}).length},0),marcadosI=I.oraciones||0;
 var h='<div class="chk"><div class="chk-cards">'+
  '<div class="chk-card'+(P.pct>=U.avisar.plagio?' chk-hi':'')+'"><span class="chk-k">Plagio</span><b class="chk-n">'+pctTxt(P.pct)+'</b><span class="chk-s">del texto coincide con notas de Junto</span></div>'+
  '<div class="chk-card'+(I.pct!==null&&I.pct>=U.avisar.ia?' chk-hi':'')+'"><span class="chk-k">IA</span><b class="chk-n">'+(I.pct===null?'—':pctTxt(I.pct))+'</b><span class="chk-s">'+(I.pct===null?esc(I.motivo):'del texto está en oraciones con rasgos de texto generado')+'</span></div></div>'+
  '<p class="chk-note">Son señales para mirar, no pruebas. La IA se estima por el estilo y se puede equivocar en los dos sentidos; el plagio solo compara con '+(P.comparadas===1?'la única nota cargada':'las '+P.comparadas+' notas cargadas')+', no con la web.</p>';
 h+='<details class="chk-d"><summary>Ver pasajes marcados</summary><div class="chk-body">'+
  '<p class="chk-leg"><span class="chk-m chk-m-p">Plagio</span> coincide con una nota de Junto · <span class="chk-m chk-m-i">IA</span> oración con rasgos de texto generado. Tocá un pasaje para ver el motivo.</p>'+
  '<div class="chk-txt" tabindex="0" aria-label="Texto con los pasajes marcados">'+parrafosHTML(r)+'</div>'+
  '<p class="chk-why" id="chk-why" role="status" aria-live="polite">'+(P.fuentes.length?'Fuentes con más coincidencia: '+P.fuentes.map(function(f){return '«'+esc(f.titulo)+'» ('+pctTxt(f.pct)+')'}).join(', ')+'.':'')+'</p></div></details>';
 var av=r.avisos.slice();
 if(v){var ok=v.res.filter(function(x){return x.e==="ok"}).length,mal=v.res.length-ok;av.push("Crossref: "+ok+" de "+v.res.length+" referencias verificadas"+(mal?"; "+mal+" sin coincidencia (puede ser un libro, informe, norma o nota de prensa; no prueba que sea inventada)":"")+(v.truncado?". Solo se consultaron las primeras 40":"")+".")}
 h+='<details class="chk-d"><summary>Otros avisos'+(av.length?' ('+av.length+')':'')+'</summary><div class="chk-body">'+
  (av.length?'<ul>'+av.map(function(x){return '<li>'+esc(x)+'</li>'}).join("")+'</ul>':'<p class="chk-n2">Nada más para señalar: extensión, referencias e identidad en orden.</p>');
 if(v){var malas=[];v.items.forEach(function(it,i){var x=v.res[i];if(x&&x.e!=="ok")malas.push('<li>'+esc(clip(it.texto,110))+' — '+esc(x.txt)+'</li>')});if(malas.length)h+='<p class="chk-n2">Sin verificar:</p><ul>'+malas.join("")+'</ul>'}
 if(r.refs.presente&&r.refs.n&&!v)h+='<div class="ok-actions"><button class="btn btn-line sm" type="button" data-act="chk-refs">Verificar referencias en Crossref</button></div><p class="chk-n2">Solo se consultan las referencias, no el texto.</p>';
 if(r.frases.length)h+='<p class="chk-n2">Buscar en la web a mano (recién al tocar, la frase llega al buscador):</p><ul>'+r.frases.map(function(f){
   var q=encodeURIComponent('"'+f.replace(/[“”«»]/g,"")+'"');
   return '<li>'+esc(clip(f,110))+' <a href="https://www.google.com/search?q='+q+'" target="_blank" rel="noopener noreferrer">Google</a> · <a href="https://scholar.google.com/scholar?q='+q+'" target="_blank" rel="noopener noreferrer">Académico</a></li>'}).join("")+'</ul>';
 h+='</div></details><div class="ok-actions"><button class="btn btn-line sm" type="button" data-act="chk-copy">Copiar el resumen a las notas internas</button></div></div>';
 return h;
};
/* Versión en texto plano para las notas internas */
C.texto=function(r,v,fecha){
 var L=["Chequeos del texto"+(fecha?" · "+fecha:"")+" (señales, no pruebas)","- Plagio: "+pctTxt(r.plagio.pct)+" del texto coincide con notas de Junto"+(r.plagio.fuentes.length?" (sobre todo «"+r.plagio.fuentes[0].titulo+"»)":"")+".","- IA: "+(r.ia.pct===null?"sin datos":pctTxt(r.ia.pct)+" del texto en oraciones con rasgos de texto generado ("+r.ia.oraciones+" oración"+(r.ia.oraciones===1?"":"es")+").")];
 r.avisos.forEach(function(a){L.push("- "+a)});
 if(v){var ok=v.res.filter(function(x){return x.e==="ok"}).length;L.push("- Crossref: "+ok+" de "+v.res.length+" referencias verificadas.")}
 return L.join("\n");
};

root.JRChk=C;
if(typeof module!=="undefined"&&module.exports)module.exports=C;
})(typeof window!=="undefined"?window:globalThis);
