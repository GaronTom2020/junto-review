/* Junto Review · editor visual del panel ("escribís lo que se ve, se ve lo que escribís").
   La nota se edita sobre el mismo dibujo que ve el lector (JRBody.html, de app.js) y se guarda en el formato de texto de siempre
   (## intertítulo, > cita, ![pie](…), $ecuación$, [^1] nota al pie, | tabla |…). Sin dependencias. */
(function(){
"use strict";
var root=null,saved=null,sel=null,onChange=function(){};
document.addEventListener("selectionchange",function(){if(root&&root.isConnected)remember()});
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return [].slice.call((r||document).querySelectorAll(s))}
var SPECIAL=".fig,.video,.tuit,.deco-w,.tblfig,.jr-math.blk";

/* ---------- del dibujo al texto ---------- */
var FM=null;
function wrap(s,m){var lead=s.match(/^\s*/)[0],trail=s.match(/\s*$/)[0],core=s.trim();return core?lead+m+core+m+trail:s}
function inl(node){
 var out="";
 [].forEach.call(node.childNodes,function(n){
  if(n.nodeType===3){out+=n.nodeValue.replace(/\u200b/g,"").replace(/\u00a0/g," ").replace(/[\r\n]+/g," ").replace(/\$/g,"\\$");return}
  if(n.nodeType!==1)return;
  var t=n.tagName.toLowerCase();
  if(t==="br"){out+=" ";return}
  if(n.classList.contains("jr-math")){var tx=(n.getAttribute("data-tex")||"").trim();if(tx)out+="$"+tx+"$";return}
  if(n.classList.contains("fnref")){var id=n.getAttribute("data-ref");out+="[^"+((FM&&FM[id])||id)+"]";return}
  if(n.classList.contains("eqref")){out+="[eq:"+n.getAttribute("data-eq")+"]";return}
  if(t==="img"||t==="figure"||t==="script"||t==="style")return;
  var inner=inl(n);
  if(t==="b"||t==="strong")out+=wrap(inner,"**");
  else if(t==="i"||t==="em")out+=wrap(inner,"*");
  else if(t==="u")out+=wrap(inner,"++");
  else if(t==="s"||t==="strike"||t==="del")out+=wrap(inner,"~~");
  else if(t==="a"){var h=n.getAttribute("href")||"";out+=(/^(https?:\/\/|mailto:)/.test(h)&&inner.trim())?"["+inner.trim()+"]("+h+")":inner}
  else out+=inner;
 });
 return out;
}
function one(s){return String(s).replace(/\s+/g," ").trim()}
function hasBlock(n){return [].some.call(n.children,function(c){return /^(p|div|h[1-6]|ul|ol|blockquote|figure|table|section)$/i.test(c.tagName)})}
function optsOf(n){var o=[],a=n.getAttribute("data-align"),z=n.getAttribute("data-size"),q=n.getAttribute("data-eq");if(q)o.push("n="+q);if(a&&a!=="centro")o.push(a);if(z&&z!=="mediano")o.push(z);return o.length?" {"+o.join(",")+"}":""}
function block(n,out){
 if(n.nodeType===3){var tx=n.nodeValue.replace(/\$/g,"\\$").trim();if(tx)out.push(tx);return}
 if(n.nodeType!==1)return;
 var t=n.tagName.toLowerCase(),c=n.classList;
 if(c.contains("fnotes"))return;
 if(c.contains("jr-math")){var m=(n.getAttribute("data-tex")||"").trim();if(m)out.push("$$"+m+"$$"+optsOf(n));return}
 if(c.contains("fig")){
  var im=n.querySelector("img"),cap=n.querySelector("figcaption"),src=n.getAttribute("data-src")||(im&&im.getAttribute("src"))||"";
  var fo=[],fw=+n.getAttribute("data-w"),fa=n.getAttribute("data-align");if(fw&&fw<100)fo.push("w="+fw);if(fa&&fa!=="centro")fo.push(fa);
  if(/^https:\/\//.test(src))out.push("!["+one(cap?cap.textContent:"").replace(/[\[\]]/g," ")+"]("+src+")"+(fo.length?" {"+fo.join(",")+"}":""));return}
 if(c.contains("video")){var r=n.getAttribute("data-raw");if(r)out.push("@video "+r);return}
 if(c.contains("tuit")){var u=n.getAttribute("data-raw");if(u)out.push("@tuit "+u);return}
 if(c.contains("deco-w")){var d=n.getAttribute("data-deco");if(d)out.push("@deco "+d+optsOf(n));return}
 if(c.contains("tblfig")||c.contains("tbl")){
  var capEl=$("figcaption",n),capTx=capEl?one(capEl.textContent):"";
  var rows=$$("tr",n);if(!rows.length)return;
  var head=!!$("thead",n)||!!$("th",rows[0]),lines=[];
  rows.forEach(function(tr,i){
   var cs=[].filter.call(tr.children,function(x){return /^t[dh]$/i.test(x.tagName)}).map(function(td){return one(inl(td)).replace(/\|/g,"\\|")});
   lines.push("| "+cs.join(" | ")+" |");
   if(i===0&&head)lines.push("| "+cs.map(function(){return "---"}).join(" | ")+" |");
  });
  out.push((capTx?": "+capTx+"\n":"")+lines.join("\n"));return}
 if(/^h[1-6]$/.test(t)){var h=one(inl(n).replace(/\*\*|\+\+|~~/g,""));if(h)out.push(({h1:"## ",h2:"## ",h3:"### ",h4:"#### "}[t]||"##### ")+h);return}
 if(t==="blockquote"){var q=one(inl(n));if(q)out.push("> "+q);return}
 if(t==="ul"||t==="ol"){
  var items=[].filter.call(n.children,function(l){return l.tagName==="LI"}).map(function(l){var cl=l.cloneNode(true);$$("ul,ol",cl).forEach(function(x){x.remove()});return one(inl(cl))}).filter(Boolean);
  if(items.length)out.push(items.map(function(x,i){return t==="ol"?(i+1)+". "+x:"- "+x}).join("\n"));return}
 if(hasBlock(n)){[].forEach.call(n.childNodes,function(k){block(k,out)});return}
 var s=one(inl(n));if(s)out.push(s);
}
var INL=/^(a|b|i|u|s|em|strong|strike|del|span|sup|br|font|small)$/i;
function toText(r){
 r=r||root;if(!r)return "";
 /* las notas al pie se numeran en el orden en que aparecen */
 var order=[];$$("sup.fnref",r).forEach(function(x){var id=x.getAttribute("data-ref");if(order.indexOf(id)<0)order.push(id)});
 var defs=$$(".fnotes li",r).map(function(l){return {id:l.getAttribute("data-id"),el:l}});
 defs.forEach(function(d){if(order.indexOf(d.id)<0)order.push(d.id)});
 FM={};order.forEach(function(id,i){FM[id]=i+1});
 var out=[],buf=null;
 function flush(){if(buf){block(buf,out);buf=null}}
 [].forEach.call(r.childNodes,function(k){
  var loose=k.nodeType===3||(k.nodeType===1&&((INL.test(k.tagName)&&!k.classList.contains("jr-math"))||(k.classList.contains("jr-math")&&!k.classList.contains("blk"))));
  if(loose){if(!buf)buf=document.createElement("p");buf.appendChild(k.cloneNode(true));return}
  flush();block(k,out);
 });
 flush();
 var lines=defs.slice().sort(function(a,b){return FM[a.id]-FM[b.id]}).map(function(d){return "[^"+FM[d.id]+"]: "+one(inl(d.el))});
 if(lines.length)out.push(lines.join("\n"));
 FM=null;
 return out.join("\n\n");
}

/* ---------- estado del editor ---------- */
function ensureTail(){
 if(!root)return;
 var kids=[].filter.call(root.children,function(k){return !k.classList.contains("fnotes")}),last=kids[kids.length-1];
 if(!last||last.matches(SPECIAL)||last.tagName==="UL"||last.tagName==="OL"||last.tagName==="BLOCKQUOTE"||/^H\d$/.test(last.tagName)){
  var p=document.createElement("p");p.innerHTML="<br>";
  var fn=$(":scope>.fnotes",root);fn?root.insertBefore(p,fn):root.appendChild(p);
 }
}
function fixLists(){$$("ul,ol",root).forEach(function(l){if(!l.classList.contains("lst"))l.classList.add("lst")});$$("blockquote",root).forEach(function(b){if(!b.classList.contains("pull"))b.classList.add("pull")})}
function sync(){
 if(!root)return;
 fixLists();
 var t=toText(root);
 root.classList.toggle("is-empty",!t.trim());
 if(sel)sel.value=t;
 onChange(t);
}
function renumber(){
 if(!root)return;
 var refs=$$("sup.fnref",root),order=[];
 refs.forEach(function(r){var id=r.getAttribute("data-ref");if(order.indexOf(id)<0)order.push(id)});
 var sec=$(":scope>.fnotes",root),ol=sec&&$("ol",sec);
 if(ol){
  $$("li",ol).forEach(function(l){if(!l.textContent.trim()&&order.indexOf(l.getAttribute("data-id"))<0)l.remove()});
  var lis=$$("li",ol).sort(function(a,b){var x=order.indexOf(a.getAttribute("data-id")),y=order.indexOf(b.getAttribute("data-id"));return (x<0?1e6:x)-(y<0?1e6:y)});
  lis.forEach(function(l){ol.appendChild(l)});
  if(!lis.length)sec.remove();
  lis.forEach(function(l){var id=l.getAttribute("data-id");if(order.indexOf(id)<0)order.push(id)});
 }
 refs.forEach(function(r){r.textContent=String(order.indexOf(r.getAttribute("data-ref"))+1)});
}

/* ---------- selección ---------- */
var locked=false;
function remember(){
 if(locked)return;
 var s=getSelection();
 if(s.rangeCount&&root&&root.contains(s.anchorNode)&&!(s.anchorNode===root&&saved))saved=s.getRangeAt(0).cloneRange();
}
/* mientras hay un cuadro de diálogo abierto (pide un enlace, una ecuación…) no se pisa el lugar donde estaba el cursor */
function hold(){remember();locked=true}
function release(){locked=false}
function restore(){
 if(!root)return;
 root.focus({preventScroll:true});
 if(saved){var s=getSelection();s.removeAllRanges();s.addRange(saved)}
}
function topBlock(){
 var s=getSelection();if(!s.rangeCount||!root||!root.contains(s.anchorNode))return null;
 var n=s.anchorNode;while(n&&n.parentNode!==root)n=n.parentNode;return n;
}
function inside(sel2){var s=getSelection();if(!s.rangeCount||!root)return null;var n=s.anchorNode;n=n&&n.nodeType===3?n.parentNode:n;return n&&root.contains(n)?n.closest(sel2):null}

/* ---------- acciones ---------- */
function exec(c,v){restore();document.execCommand("styleWithCSS",false,false);document.execCommand(c,false,v==null?null:v);sync()}
function insertBlock(html){
 restore();
 var a=topBlock(),tpl=document.createElement("template");tpl.innerHTML=html;
 var frag=tpl.content,first=frag.firstElementChild;
 if(a&&a.classList&&a.classList.contains("fnotes"))root.insertBefore(frag,a);
 else if(a&&a.nodeType===1&&/^(P|DIV)$/.test(a.tagName)&&!a.matches(SPECIAL)&&!a.textContent.trim()&&!a.querySelector("img,.jr-math,sup"))a.replaceWith(frag);
 else if(a)a.after(frag);
 else{var fn=$(":scope>.fnotes",root);fn?root.insertBefore(frag,fn):root.appendChild(frag)}
 ensureTail();sync();
 if(window.JRRenderMath)window.JRRenderMath();
 return first;
}
function caretTo(el,atEnd){
 el.focus&&el.focus({preventScroll:false});
 var r=document.createRange();r.selectNodeContents(el);r.collapse(!atEnd);var s=getSelection();s.removeAllRanges();s.addRange(r);remember();
}
function insertText(text){ /* bloques escritos en el formato de texto → dibujo */
 var html=window.JRBody.html(text),first=insertBlock(html);
 if(first){var cap=$("figcaption",first)||(first.matches&&first.matches(".fig")?$("figcaption",first):null);if(cap)caretTo(cap,true)}
 return first;
}
function insertFootnote(){
 restore();
 var ids=$$("sup.fnref,.fnotes li",root).map(function(x){return parseInt(x.getAttribute("data-ref")||x.getAttribute("data-id"),10)}).filter(function(x){return !isNaN(x)}),id=String((ids.length?Math.max.apply(null,ids):0)+1);
 insertInline('<sup class="fnref" data-ref="'+id+'" contenteditable="false">'+id+'</sup>');
 var sec=$(":scope>.fnotes",root);
 if(!sec){sec=document.createElement("section");sec.className="fnotes";sec.setAttribute("contenteditable","false");sec.innerHTML='<p class="lbl">Notas al pie</p><ol></ol>';root.appendChild(sec)}
 var li=document.createElement("li");li.setAttribute("data-id",id);li.setAttribute("contenteditable","true");li.innerHTML="<br>";$("ol",sec).appendChild(li);
 renumber();sync();
 return li;
}
/* inserta algo dentro del párrafo donde está el cursor (execCommand insertHTML lo saca del párrafo cuando no es editable) */
function insertInline(html){
 restore();
 var s=getSelection(),r=s.rangeCount?s.getRangeAt(0):null;
 if(!r||!root.contains(r.commonAncestorContainer))r=null;
 if(r&&r.startContainer===root){var k=root.children[Math.max(0,r.startOffset-1)];r=null;if(k&&/^(P|H\d|BLOCKQUOTE|LI)$/.test(k.tagName)){r=document.createRange();r.selectNodeContents(k);r.collapse(false)}}
 if(!r){var ps=$$(":scope>p",root),lp=ps[ps.length-1];if(!lp){ensureTail();ps=$$(":scope>p",root);lp=ps[ps.length-1]}r=document.createRange();r.selectNodeContents(lp);r.collapse(false)}
 r.deleteContents();
 var tpl=document.createElement("template");tpl.innerHTML=html;var node=tpl.content.firstChild;
 r.insertNode(node);
 var nx=node.nextSibling,after=(nx&&nx.nodeType===3)?nx:document.createTextNode("\u200b");
 if(after!==nx)node.parentNode.insertBefore(after,node.nextSibling);
 var nr=document.createRange();nr.setStart(after,after===nx?0:after.length);nr.collapse(true);s.removeAllRanges();s.addRange(nr);saved=nr.cloneRange();
 sync();if(window.JRRenderMath)window.JRRenderMath();
 return node;
}
function tblOf(){return inside(".tbl")}
function tblAct(k){
 var cell=inside("td,th"),t=cell&&cell.closest(".tbl");if(!t){return}
 var tr=cell.parentNode,ci=[].indexOf.call(tr.children,cell),rows=$$("tr",t),tb=$("tbody",t)||$("table",t);
 function mk(tag){var c=document.createElement(tag);c.setAttribute("contenteditable","true");c.innerHTML="<br>";return c}
 if(k==="row+"){var nr=document.createElement("tr");[].forEach.call(tr.children,function(){nr.appendChild(mk("td"))});(tr.parentNode.tagName==="THEAD"?tb:tr.parentNode).insertBefore(nr,tr.parentNode.tagName==="THEAD"?tb.firstChild:tr.nextSibling)}
 if(k==="row-"&&rows.length>1){if(tr.parentNode.tagName==="THEAD"&&rows.length>1){}tr.remove()}
 if(k==="col+")rows.forEach(function(r){var ref=r.children[ci],c=mk(r.parentNode.tagName==="THEAD"?"th":"td");r.insertBefore(c,ref?ref.nextSibling:null)});
 if(k==="col-"&&tr.children.length>1)rows.forEach(function(r){if(r.children[ci])r.children[ci].remove()});
 sync();
}
function moveBlock(el,dir){
 var sib=dir<0?el.previousElementSibling:el.nextElementSibling;
 if(!sib||sib.classList.contains("fnotes"))return;
 dir<0?root.insertBefore(el,sib):root.insertBefore(sib,el);sync();
}
function removeBlock(el){
 var nx=el.nextElementSibling||el.previousElementSibling;el.remove();ensureTail();sync();
 if(nx&&nx.isConnected&&nx.tagName==="P")caretTo(nx,false);
}

/* ---------- montaje ---------- */
function mount(r,textarea,cb){
 root=r;sel=textarea;onChange=cb||function(){};saved=null;
 r.setAttribute("contenteditable","true");r.setAttribute("role","textbox");r.setAttribute("aria-multiline","true");r.setAttribute("aria-label","Texto de la nota");r.spellcheck=true;
 try{document.execCommand("defaultParagraphSeparator",false,"p")}catch(e){}
 setText(textarea.value);
 r.addEventListener("input",function(){sync()});
 r.addEventListener("focusout",function(e){if(!root||!root.contains(e.relatedTarget)){renumber();sync()}});
 r.addEventListener("paste",function(e){
  e.preventDefault();
  var t=(e.clipboardData||window.clipboardData).getData("text/plain").replace(/\r/g,"");
  var flat=inside("li,td,th,figcaption");
  var lines=flat?[t.replace(/\n+/g," ")]:t.split(/\n+/);
  lines.forEach(function(l,i){if(i)document.execCommand("insertParagraph");if(l)document.execCommand("insertText",false,l)});
  sync();
 });
 var dragEl=null;
 function dropTarget(e){var n=e.target;while(n&&n.parentNode!==r)n=n.parentNode;return n&&n.nodeType===1?n:null}
 function clearDrop(){$$(".wys-drag,.wys-drop-top,.wys-drop-bot",r).forEach(function(x){x.classList.remove("wys-drag","wys-drop-top","wys-drop-bot")})}
 r.addEventListener("dragstart",function(e){
  var t=e.target&&e.target.nodeType===1?e.target:null,el=t&&t.closest&&t.closest(".deco-w,.jr-math.blk,.video,.tuit");
  if(!el||el.parentNode!==r){dragEl=null;return}
  dragEl=el;el.classList.add("wys-drag");try{e.dataTransfer.setData("text/plain","jr-bloque");e.dataTransfer.effectAllowed="move"}catch(x){}
 });
 r.addEventListener("dragover",function(e){
  if(!dragEl)return;e.preventDefault();
  $$(".wys-drop-top,.wys-drop-bot",r).forEach(function(x){x.classList.remove("wys-drop-top","wys-drop-bot")});
  var t=dropTarget(e);if(!t||t===dragEl)return;
  var b=t.getBoundingClientRect();t.classList.add(e.clientY<b.top+b.height/2&&!t.classList.contains("fnotes")?"wys-drop-top":"wys-drop-bot");
 });
 r.addEventListener("drop",function(e){
  if(!dragEl){e.preventDefault();return}
  e.preventDefault();var t=dropTarget(e),el=dragEl;dragEl=null;
  if(t&&t!==el){var b=t.getBoundingClientRect(),before=e.clientY<b.top+b.height/2||t.classList.contains("fnotes");before?root.insertBefore(el,t):root.insertBefore(el,t.nextSibling)}
  clearDrop();ensureTail();sync();window.JRWysEvents&&window.JRWysEvents("ctx");
 });
 r.addEventListener("dragend",function(){dragEl=null;clearDrop()});
 r.addEventListener("keydown",function(e){
  if(e.key==="Enter"&&inside("figcaption,td,th,.fnotes li")){e.preventDefault();return}
  if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==="k"){e.preventDefault();window.JRWysEvents&&window.JRWysEvents("link")}
 });
 /* imágenes: se estiran tirando de las esquinas o de los costados, como en Google Docs */
 function figHandles(){
  $$(".fig-h",r).forEach(function(x){x.remove()});
  var f=$(".fig.wys-sel",r);if(!f)return;
  ["nw","ne","sw","se","w","e"].forEach(function(k){var h=document.createElement("i");h.className="fig-h fig-"+k;h.setAttribute("contenteditable","false");h.dataset.h=k;f.appendChild(h)});
 }
 r.addEventListener("pointerdown",function(e){
  var h=e.target.closest&&e.target.closest(".fig-h");if(!h)return;
  e.preventDefault();e.stopPropagation();
  var f=h.parentNode,cw=f.parentNode.getBoundingClientRect().width,sw=f.getBoundingClientRect().width,sx=e.clientX,
   dir=h.dataset.h.indexOf("w")>=0?-1:1,fac=(f.getAttribute("data-align")||"centro")==="centro"?2:1;
  if(fac===1&&f.getAttribute("data-align")==="derecha")dir=-dir;
  var tip=document.createElement("b");tip.className="fig-pct";f.appendChild(tip);
  try{h.setPointerCapture(e.pointerId)}catch(x){}
  function mv(ev){
   var w=sw+dir*(ev.clientX-sx)*fac,pct=Math.max(15,Math.min(100,Math.round(w/cw*100/5)*5));
   if(pct>=100){f.removeAttribute("data-w");f.style.width=""}else{f.setAttribute("data-w",String(pct));f.style.width=pct+"%"}
   tip.textContent=pct+"%";
  }
  function up(){h.removeEventListener("pointermove",mv);h.removeEventListener("pointerup",up);h.removeEventListener("pointercancel",up);tip.remove();sync();window.JRWysEvents&&window.JRWysEvents("ctx")}
  h.addEventListener("pointermove",mv);h.addEventListener("pointerup",up);h.addEventListener("pointercancel",up);
 });
 r.addEventListener("click",function(e){
  var sp=e.target.closest&&e.target.closest(SPECIAL+",.jr-math,.fnref");
  $$(".wys-sel",r).forEach(function(x){x.classList.remove("wys-sel")});
  if(sp&&r.contains(sp)&&!e.target.closest("figcaption,td,th")){sp.classList.add("wys-sel")}
  figHandles();
  window.JRWysEvents&&window.JRWysEvents("ctx");
 });
 r.addEventListener("keyup",function(){window.JRWysEvents&&window.JRWysEvents("ctx")});
}
function setText(t){
 if(!root)return;
 root.innerHTML=window.JRBody.html(t||"");
 fixLists();ensureTail();renumber();
 root.classList.toggle("is-empty",!String(t||"").trim());
 if(window.JRRenderMath)window.JRRenderMath();
}
function unmount(){root=null;sel=null;saved=null}
window.JRWys={mount:mount,unmount:unmount,setText:setText,toText:function(){return toText(root)},sync:sync,renumber:renumber,exec:exec,insertBlock:insertBlock,insertText:insertText,insertFootnote:insertFootnote,insertInline:insertInline,tblAct:tblAct,moveBlock:moveBlock,removeBlock:removeBlock,caretTo:caretTo,restore:restore,remember:remember,hold:hold,release:release,inside:inside,topBlock:topBlock,isMounted:function(){return !!root&&root.isConnected}};
})();
