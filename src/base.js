// Lo que la aplicación necesita del equipo: dónde guardar, archivos, voz, instalar, compartir. Funciona sin cuenta y sin internet.
import {abreLocal,borraLocal} from './local.js';
const C=window.CONFIG||{}, hayConfig=!!(C.firebase?.apiKey&&C.firebase?.projectId), An=window.Android||null;
const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LS={get(k){try{return localStorage.getItem('nube-'+k)}catch{return null}},set(k,v){try{v==null?localStorage.removeItem('nube-'+k):localStorage.setItem('nube-'+k,v)}catch{}}};
const enPrueba=['localhost','127.0.0.1'].includes(location.hostname), iOS=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const instalada=!!An||matchMedia('(display-mode: standalone)').matches||navigator.standalone===true, movil=An||iOS||/Android/.test(navigator.userAgent);
const falla=(c,m)=>Object.assign(new Error(m||c),{code:c});
if(!HTMLElement.prototype.showPopover){ document.documentElement.classList.add('sinpop'); HTMLElement.prototype.showPopover=function(){ this.classList.add('pop') }; HTMLElement.prototype.hidePopover=function(){ this.classList.remove('pop') } }

// ---------- La aplicación espera aquí hasta saber dónde están las cuentas ----------
let abrir; const listo=new Promise(r=>abrir=r), caps={}, urls=new Map();
const nube=window.nube={use:async n=>{ await listo; return caps[n]??null },hot:{ready:f=>{ listo.then(()=>f()) },snapshot(){}},foto,app:null,panel:null};
const humo=t=>'data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 120"><rect width="320" height="120" fill="#e9e6e2"/><text x="160" y="66" text-anchor="middle" font-family="sans-serif" font-size="17" fill="#444">${t}</text></svg>`);
function foto(id){ if(urls.has(id)) return urls.get(id); const u=humo('Trayendo la foto…')+'#'+id; Promise.resolve(caps.assets?.lee(id)).then(b=>{ if(!b) throw 0; urls.set(id,URL.createObjectURL(b)); return urls.get(id) }).catch(()=>humo(navigator.onLine===false&&!caps.db?.local?'La foto se ve cuando haya internet':'No se encontró la foto')).then(n=>document.querySelectorAll('img').forEach(i=>{ if(i.src.endsWith('#'+id)) i.src=n })); return u }

// ---------- Ventanas propias ----------
function ventana(t,html,botones=[]){ const d=document.createElement('dialog'); d.className='nv'; d.innerHTML=`<h2>${t}</h2><div class="c">${html}</div><p class="mal" role="alert"></p><div class="bs"></div>`;
 for(const [n,f,c] of botones){ const b=document.createElement('button'); b.className='btn '+(c||''); b.textContent=n; b.onclick=async()=>{ try{ b.disabled=true; const r=await f(d,b); if(r!==false) d.close() }catch(e){ d.querySelector('.mal').textContent=e?.txt||(nube.claro?.(e))||'No se pudo. Intenta otra vez.' } b.disabled=false }; d.querySelector('.bs').append(b) }
 d.addEventListener('close',()=>setTimeout(()=>d.remove())); document.body.append(d); d.showModal(); return d }
const avisa=(t,h)=>ventana(t,h,[['Entendido',()=>{}]]);

// ---------- Archivos ----------
const TIPO={__proto__:null,xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',json:'application/json',png:'image/png',pdf:'application/pdf',csv:'text/csv'};
const b64=b=>new Promise((r,j)=>{ const f=new FileReader; f.onload=()=>r(String(f.result).split(',')[1]||''); f.onerror=()=>j(f.error); f.readAsDataURL(b) });
const TROZO=3*256*1024; // múltiplo de 3: los pedazos se pueden pegar sin relleno
async function aAndroid(nombre,b){ const id=An.abre(nombre,b.type||'application/octet-stream'); if(!id) throw falla('quota_exceeded'); for(let i=0;i<b.size;i+=TROZO) if(!An.trozo(id,await b64(b.slice(i,i+TROZO)))) throw falla('quota_exceeded'); return id }
function baja(nombre,b){ const u=URL.createObjectURL(b),a=document.createElement('a'); a.href=u; a.download=nombre; document.body.append(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),6e4) }
// Con el archivo ya hecho, la persona escoge si lo envía o lo guarda. En el computador se descarga de una vez.
function archivo(nombre,datos){ const b=datos instanceof Blob&&datos.type?datos:new Blob([datos],{type:TIPO[nombre.split('.').pop()]||'application/octet-stream'}), f=movil?new File([b],nombre,{type:b.type}):null, puede=An||f&&navigator.canShare?.({files:[f]});
 if(!puede){ baja(nombre,b); return Promise.resolve('Archivo descargado') } return new Promise((ok,mal)=>{ let r=null; const d=ventana('El archivo está listo',`<p>${esc(nombre)}</p>`,[['Enviar por WhatsApp u otra aplicación',async()=>{ if(An){ An.comparte(await aAndroid(nombre,b)); r='Escoge a quién enviarlo' } else { try{ await navigator.share({files:[f]}); r='Archivo enviado' }catch(e){ if(e.name==='AbortError') return false; baja(nombre,b); r='Archivo descargado' } } }],['Guardar en este equipo',async()=>{ if(An){ const e=An.guarda(await aAndroid(nombre,b)); if(e!=='ok'&&e!=='elige') throw {txt:e||'No se pudo guardar el archivo.'}; r=e==='elige'?'Escoge dónde guardarlo':'Quedó en Descargas, en la carpeta Cuentas de obra' } else { baja(nombre,b); r='Archivo descargado' } },'s']]); d.addEventListener('close',()=>r?ok(r):mal(falla('declined'))) }) }
nube.archivo=archivo; if(An) nube.texto=t=>An.texto(t);
caps.downloads={save:async({filename,data})=>({status:'saved',txt:await archivo(filename,data)})};

// ---------- Voz ----------
function voz(){ const f=new Set,s=new Set,di=x=>s.forEach(g=>g({state:x})), oye={onFinal:g=>f.add(g),onState:g=>s.add(g)};
 if(An){ if(!An.tieneVoz()) return null; let va=false; nube.dicho=(t,e)=>{ va=false; di('idle'); if(t) f.forEach(g=>g({text:' '+t})); oye.fin?.(e) }; return {...oye,active:()=>va,stop:async()=>{ va=false; di('idle') },start:async()=>{ va=true; di('listening'); if(!An.escucha()){ va=false; di('idle'); throw falla('unavailable') } }} }
 const R=window.SpeechRecognition||window.webkitSpeechRecognition; if(!R||iOS&&instalada) return null; let r=null,quiere=false;
 return {...oye,active:()=>quiere,stop:async()=>{ quiere=false; r?.stop() },
  start:()=>new Promise((ok,mal)=>{ r=new R; r.lang='es-CO'; r.continuous=!/Android/.test(navigator.userAgent); r.interimResults=false; quiere=true;
   r.onstart=()=>{ di('listening'); ok() }; r.onresult=e=>{ for(let i=e.resultIndex;i<e.results.length;i++) if(e.results[i].isFinal){ const t=e.results[i][0].transcript.trim(); if(t) f.forEach(g=>g({text:' '+t})) } };
   r.onerror=e=>{ if(e.error==='no-speech'||e.error==='aborted') return; quiere=false; di('idle'); mal(falla(['not-allowed','service-not-allowed'].includes(e.error)?'not_granted':'unavailable')) };
   r.onend=()=>{ if(quiere) try{ r.start(); return }catch{} quiere=false; di('idle') }; try{ r.start() }catch{ quiere=false; mal(falla('unavailable')) } })} }

// ---------- Pantalla de entrada ----------
const puerta=document.createElement('div'); puerta.id='puerta'; const N={};
const muro=Array.from({length:15},(_,i)=>`<i style="--k:${14-i}"></i>`).join('');
function pinta(html){ puerta.innerHTML=`<div class="pt"><div class="lad" aria-hidden="true">${muro}</div><p class="mk">Cuentas de obra</p></div><div class="pc">${html}</div>`; puerta.hidden=false; document.body.classList.add('cerrada'); puerta.scrollTop=0 }
const mal=t=>{ const m=puerta.querySelector('.mal'); if(m) m.textContent=t||'' };
const espera=(t='Un momento…')=>pinta(`<p class="es" role="status">${t}</p>`);
puerta.addEventListener('click',e=>{ const b=e.target.closest('[data-n]'); if(b&&!b.disabled) N[b.dataset.n]?.(b) });
let instalar=null; addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); instalar=e; document.querySelectorAll('.inst').forEach(b=>b.hidden=false) });
addEventListener('appinstalled',()=>{ instalar=null; document.querySelectorAll('.inst').forEach(b=>b.hidden=true) });
const bInst=(k='n')=>`<button type="button" class="btn s inst" data-${k}="instala" ${instalada||!(instalar||iOS)?'hidden':''}>Instalar en este ${movil?'celular':'equipo'}</button>`;
N.instala=()=>{ if(instalar){ const i=instalar; instalar=null; i.prompt(); return } avisa('Instalar en iPhone o iPad','<ol><li>Abre esta página en <b>Safari</b>.</li><li>Toca el botón <b>Compartir</b> (el cuadro con la flecha hacia arriba).</li><li>Elige <b>Agregar a inicio</b> y luego <b>Agregar</b>.</li><li>Ábrela siempre desde el icono nuevo.</li></ol><p>Lo que anotes en Safari no pasa al icono, y Safari puede borrarlo si no entras en varios días.</p>') };
function entra(){ document.body.classList.remove('cerrada'); puerta.hidden=true; puerta.innerHTML=''; caps.dictation=caps.dictation??voz(); caps.lector=C.lector===false?null:window.LECTOR||null; abrir(); navigator.storage?.persist?.().catch(()=>{}); setTimeout(revisaEntrada,300) }

// ---------- Cuentas guardadas solo en este equipo ----------
let L=null; const este=movil?'celular':'equipo';
function yoLocal(){ let i=LS.get('yo'); if(!i){ i='l'+Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>'abcdefghijkmnpqrstuvwxyz23456789'[x&31]).join(''); LS.set('yo',i) } return i }
const nombresL=()=>{ let o={}; try{ o=JSON.parse(LS.get('gente')||'{}')||{} }catch{} return {...o,[yoLocal()]:LS.get('nombre')||''} };
async function enLocal(){ espera('Abriendo las cuentas…'); try{ L=await abreLocal() }catch(e){ pinta(`<h1>No se pudo abrir</h1><p>Este navegador no deja guardar datos. Si estás en una ventana privada o de incógnito, abre la aplicación en una ventana normal.</p><button class="btn ok" data-n="otra">Intentar otra vez</button>`); return false } LS.set('modo','local'); Object.assign(caps,{db:L.db,assets:L.assets,sample:null,user:{id:async()=>yoLocal(),can:async()=>true,profiles:async ids=>{ const g=nombresL(); return Object.fromEntries(ids.map(i=>[i,{name:g[i]||(i===yoLocal()?'':'otra persona')}])) },nombres:()=>nombresL(),nombra:n=>LS.set('nombre',String(n).slice(0,60)),aprende:o=>{ const g=nombresL(); for(const k in o||{}) if(k!==yoLocal()&&typeof o[k]==='string'&&o[k]) g[k]=o[k].slice(0,60); delete g[yoLocal()]; LS.set('gente',JSON.stringify(g)) }}}); nube.panel=panelLocal; entra(); setTimeout(bajaLector,20000); if(An?.auto){ setTimeout(copiaSola,25000); document.addEventListener('visibilitychange',()=>{ if(!document.hidden){ clearTimeout(copiaSola.t); copiaSola.t=setTimeout(copiaSola,25000) } }) } return true }
N.otra=()=>location.reload();
function bienvenida(){ pinta(`<h1>Lleva las cuentas de tu obra</h1><p>Toma foto a los recibos y la aplicación suma los costos por ti.</p>${iOS&&!instalada?'<p class="inv">En iPhone, primero agrégala a inicio y empieza desde el icono. Lo que anotes aquí en Safari no pasa al icono.</p>':''}<label for="n-nom">Tu nombre, para saber quién anota<input id="n-nom" autocomplete="name" maxlength="60"></label><p class="mal" role="alert"></p><button class="btn ok" data-n="local">Empezar</button><button class="btn s" data-n="copia">Ya tengo una copia</button>${hayConfig?'<button class="lnk" data-n="otra">Volver</button>':''}${bInst()}<p class="pie">Las cuentas quedan guardadas en este ${este}. No necesitas cuenta ni internet. Lee la <a href="privacidad.html" target="_blank" rel="noopener">nota de privacidad</a>.</p>`) }
const pideNom=()=>{ const e=puerta.querySelector('#n-nom'), n=e?.value.trim(); if(n){ LS.set('nombre',n); return true } if(LS.get('nombre')) return true; if(!e){ bienvenida(); puerta.querySelector('#n-nom').focus(); return false } puerta.querySelector('.mal').textContent='Escribe tu nombre. Así queda quién anotó cada cosa.'; e.focus(); return false };
N.local=async()=>{ if(pideNom()&&await enLocal()) ofreceRespaldo() };
// Celular nuevo o datos perdidos: si Android trajo la copia de cada día, se ofrece
async function ofreceRespaldo(){ if(!An?.hayRespaldo?.()||!L.vacio()) return; try{ const t=await (await fetch('_respaldo.json')).text(), o=JSON.parse(t), n=(o.gastos||[]).filter(g=>!g.borrado).length; if(!n&&!o.obras?.length) return; ventana('Encontré tus cuentas',`<p>En este celular hay una copia del <b>${new Date(o.fecha).toLocaleDateString('es-CO',{day:'numeric',month:'long',year:'numeric'})}</b> con ${n===1?'1 gasto':n+' gastos'}. No trae las fotos.</p>`,[['Traer mis cuentas',()=>{ cuandoApp(a=>a.traer(new File([t],'copia.json',{type:'application/json'}))) }],['Empezar de cero',()=>{},'s']]) }catch{} }
N.copia=()=>{ if(!pideNom()) return; const i=document.createElement('input'); i.type='file'; i.accept='.json,application/json'; i.onchange=async()=>{ const f=i.files[0]; if(!f) return; if(await enLocal()) cuandoApp(a=>a.traer(f)) }; i.click() };
const cuandoApp=f=>listo.then(()=>{ const w=setInterval(()=>{ if(nube.app&&!document.querySelector('#v .pad p')?.textContent.startsWith('Abriendo')){ clearInterval(w); f(nube.app) } },80) });
const panelLocal={html:()=>`<p style="max-width:60ch">Las cuentas están guardadas solo en este ${este}. Para verlas en otro, envíale una copia: allá se abre la aplicación, se toca <b>Traer una copia</b> y las dos quedan juntas.</p><div class="barra"><button class="btn" data-a="copia-toda">Enviar copia</button><button class="btn s" data-a="trae-copia">Traer una copia</button></div>${An?.auto?'<p class="soft" style="max-width:60ch">Además, cada día se guarda sola una copia sin fotos en Descargas, en la carpeta Cuentas de obra.</p>':''}
 <h2>En este ${este}</h2><p>${LS.get('nombre')?'Anota: <b>'+esc(LS.get('nombre'))+'</b>':'Todavía no has puesto tu nombre.'}</p><div class="barra">${bInst('p')}<button class="btn s" data-p="nombre">${LS.get('nombre')?'Cambiar mi nombre':'Poner mi nombre'}</button>${hayConfig?'<button class="btn s" data-p="subir">Entrar con una cuenta</button>':''}</div><button class="lnk" data-p="borrar">Borrar todo de este ${este}</button>`,
 haz:{instala:()=>N.instala(),nombre:()=>ventana('Mi nombre',`<label for="m-n">Así se sabe quién anotó<input id="m-n" maxlength="60" autocomplete="name" value="${esc(LS.get('nombre')||'')}"></label>`,[['Guardar',d=>{ const n=d.querySelector('#m-n').value.trim(); if(!n) throw {txt:'Escribe un nombre.'}; LS.set('nombre',n); repinta() }]]),
  subir:()=>ventana('Entrar con una cuenta',`<p>Con una cuenta, las cuentas de la obra se ven y se corrigen desde varios celulares y computadores a la vez. Lo que ya tienes aquí se sube después de entrar.</p>`,[['Seguir',()=>{ LS.set('modo',null); LS.set('sube','1'); location.reload(); return false }],['Ahora no',()=>{},'s']]),
  borrar:()=>ventana('Borrar todo',`<p>Se borran <b>para siempre</b> todas las obras, gastos y fotos de este ${este}. Antes guarda una copia si la necesitas.</p><label for="b-si">Escribe BORRAR<input id="b-si" autocomplete="off" autocapitalize="characters"></label>`,[['No, volver',()=>{},'s'],['Borrar para siempre',async d=>{ if(d.querySelector('#b-si').value.trim().toUpperCase()!=='BORRAR') throw {txt:'Escribe la palabra BORRAR.'}; await limpiaEquipo(); location.reload(); return false },'mal']])}};
async function limpiaEquipo(){ try{ An?.olvida?.() }catch{} try{ L?.cierra(); await borraLocal() }catch{} try{ for(const k of Object.keys(localStorage)) if(!/^firebase/.test(k)&&k!=='obra.z') localStorage.removeItem(k); sessionStorage.clear() }catch{} }
// En la aplicación de Android se guarda sola una copia por día (sin fotos) en Descargas, una por cada día de la semana
async function copiaSola(){ if(!An?.auto||!nube.app||!L||!L.cuantos('gastos')) return; const h=new Date().toDateString(); if(LS.get('auto')===h) return; try{ const o=await nube.app.datosCopia(); const id=await aAndroid('copia-automatica-'+['domingo','lunes','martes','miercoles','jueves','viernes','sabado'][new Date().getDay()]+'.json',new Blob([JSON.stringify(o)],{type:'application/json'})); if(An.auto(id)==='ok') LS.set('auto',h) }catch{} }

// Con wifi se deja bajado el lector de recibos, para que la primera foto ya funcione sin internet
function bajaLector(){ const c=navigator.connection; if(An||!navigator.serviceWorker?.controller||C.lector===false||c?.saveData||navigator.onLine===false||(c?.type&&c.type!=='unknown'?!['wifi','ethernet'].includes(c.type):movil)) return; (async()=>{ for(const f of ['ort.js','ort.mjs','letras.json','det.onnx','rec.onnx','mano.onnx','cifras.onnx','ort.wasm']) await (await fetch('lector/'+f)).arrayBuffer() })().catch(()=>{}) }

// ---------- Panel de personas y cuenta, dentro de Ayuda ----------
const repinta=()=>document.querySelectorAll('obra-personas').forEach(x=>x.pinta());
customElements.define('obra-personas',class extends HTMLElement{ connectedCallback(){ this.onclick=e=>{ const b=e.target.closest('[data-p]'); if(b) this.haz(b) }; this.pinta() } pinta(){ if(this.isConnected&&nube.panel) this.innerHTML=nube.panel.html() } async haz(b){ b.disabled=true; try{ await nube.panel.haz[b.dataset.p]?.(b) }catch(e){ avisa('No se pudo',`<p>${esc(e?.txt||nube.claro?.(e)||'Intenta otra vez.')}</p>`) } b.disabled=false } });

// ---------- Lo que otra aplicación nos manda: un recibo o una copia ----------
nube.llega=async(url,tipo,nombre)=>{ try{ const b=await (await fetch(url)).blob(), f=new File([b],nombre||'archivo',{type:tipo||b.type}); recibe(f) }catch{ avisa('No se pudo abrir','<p>Ese archivo no se pudo leer. Prueba a enviarlo otra vez.</p>') } };
async function recibe(f){ const esCopia=/json/.test(f.type)||/\.json$/i.test(f.name); if(!esCopia&&!/^image\//.test(f.type)) return avisa('Ese archivo no sirve','<p>Se pueden abrir fotos de recibos y copias de Cuentas de obra.</p>'); if(!caps.db&&!puerta.hidden&&puerta.querySelector('[data-n=local]')&&esCopia){ if(!await enLocal()) return } cuandoApp(a=>esCopia?a.traer(f):a.llegoFoto(f)) }
async function revisaEntrada(){ if(!('caches' in window)||!/#entra$/.test(location.hash)&&!LS.get('entra')) return; LS.set('entra',null); if(/#entra$/.test(location.hash)) history.replaceState(null,'',location.pathname); const c=await caches.open('entra'); for(const q of await c.keys()){ const r=await c.match(q); await c.delete(q); if(r) recibe(new File([await r.blob()],decodeURIComponent(r.headers.get('x-nombre')||'archivo'),{type:r.headers.get('content-type')||''})) } }
if(/#entra$/.test(location.hash)) LS.set('entra','1');
// Botón Atrás del celular
window.atras=()=>{ const d=[...document.querySelectorAll('dialog.nv[open]')].at(-1); if(d){ d.close(); return true } return !!nube.app?.atras() };

nube.util={C,An,$,esc,LS,enPrueba,iOS,instalada,movil,falla,caps,urls,ventana,avisa,b64,puerta,N,pinta,mal,espera,bInst,entra,repinta,limpiaEquipo,cuandoApp,abreLocal,borraLocal,enLocal,este};

// ---------- Arranque ----------
document.body.append(puerta);
if('serviceWorker' in navigator&&!An&&(location.protocol==='https:'||enPrueba)&&!C.sinSW) addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
const invitado=hayConfig&&/[#?&]codigo=/.test(location.href);
if(LS.get('modo')==='local'&&!invitado) enLocal().then(b=>{ if(b) ofreceRespaldo() }); else if(!hayConfig) bienvenida(); else { espera(); const s=document.createElement('script'); s.src='nube.js'; s.onerror=()=>{ pinta('<h1>No se pudo abrir</h1><p>Revisa el internet e intenta otra vez.</p><button class="btn ok" data-n="otra">Intentar otra vez</button>') }; document.head.append(s) }
