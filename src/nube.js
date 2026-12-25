// Une la aplicación con Firebase: cuentas, datos compartidos, fotos, lectura con Gemini e invitaciones. Lo del equipo está en base.js.
import {initializeApp} from 'firebase/app';
import {initializeAuth,indexedDBLocalPersistence,browserLocalPersistence,browserPopupRedirectResolver,connectAuthEmulator,onAuthStateChanged,GoogleAuthProvider,OAuthProvider,signInWithPopup,createUserWithEmailAndPassword,signInWithEmailAndPassword,sendPasswordResetEmail,updateProfile,signOut,deleteUser,reauthenticateWithPopup,reauthenticateWithCredential,EmailAuthProvider} from 'firebase/auth';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,connectFirestoreEmulator,collection,doc,getDoc,getDocs,setDoc,updateDoc,deleteDoc,deleteField,writeBatch,onSnapshot,query,where,orderBy,limit,Bytes,Timestamp,waitForPendingWrites,terminate,clearIndexedDbPersistence} from 'firebase/firestore';
import {initializeAppCheck,ReCaptchaEnterpriseProvider} from 'firebase/app-check';
import {getAI,getGenerativeModel,GoogleAIBackend} from 'firebase/ai';

const nube=window.nube, {C,An,$,esc,LS,enPrueba,falla,caps,urls,ventana,avisa,b64,puerta,N,pinta,mal,espera,bInst,entra,cuandoApp,abreLocal,este}=nube.util;
const PAPEL={__proto__:null,dueno:'Dueño de las cuentas',editor:'Anota y corrige',mirar:'Solo mira'};
let auth,fs,ai=null,yo=null,E=null,rol=null,gente={},nomE='',ficha=null;

// ---------- Avisos ----------
const barra=document.createElement('div'); barra.id='red'; barra.setAttribute('role','status'); barra.hidden=true;
let pend=0, malo='', tPend=0;
function red(){ const sin=navigator.onLine===false; const t=malo||(sin?'Sin internet. Lo que anotes queda en este equipo y sube solo cuando vuelva.':pend&&Date.now()-tPend>4000?'Subiendo lo que anotaste…':''); barra.textContent=t; barra.hidden=!t; barra.className=malo?'mal':''; if(pend&&!t) setTimeout(red,4100) }
addEventListener('online',red); addEventListener('offline',red);
barra.onclick=()=>{ malo=''; red() };
// Guarda primero en el equipo; si no hay internet no se queda esperando, y si el servidor lo rechaza después, avisa.
function escribe(p){ if(!pend++) tPend=Date.now(); let suelto=false; const fin=p.then(()=>{ pend--; red() },e=>{ pend--; const x=err(e); if(suelto){ malo='Un cambio no quedó guardado. '+x.txt; } red(); throw x });
 fin.catch(()=>{}); return Promise.race([fin,new Promise(r=>setTimeout(()=>{ suelto=true; red(); r() },navigator.onLine===false?120:2500))]) }
const err=e=>{ const c=String(e?.code||'').replace(/^[a-z]+\//,''); const x=new Error(e?.message||c); x.code=c; x.txt=c==='permission-denied'?'Tu cuenta ya no tiene permiso para anotar aquí.':c==='resource-exhausted'?'Se llegó al límite gratis de hoy; vuelve a intentarlo mañana.':'Revisa el internet e intenta otra vez.'; return x };

// ---------- Datos ----------
const ruta=p=>doc(fs,'espacios',E,...p.split('/')), carpeta=n=>collection(fs,'espacios',E,n);
const foto_=s=>({docs:s.docs.map(d=>({id:d.id,exists:true,data:()=>d.data(),metadata:d.metadata})),size:s.size,empty:s.empty,metadata:{fromCache:s.metadata.fromCache}});
const consulta=(n,q=[])=>({orderBy:(f,d)=>consulta(n,[...q,orderBy(f,d)]),limit:k=>consulta(n,[...q,limit(k)]),get:async()=>foto_(await getDocs(query(carpeta(n),...q))),
 onSnapshot:(f,mal)=>onSnapshot(query(carpeta(n),...q),{includeMetadataChanges:true},s=>f(foto_(s)),e=>{ if(!saliendo) mal?.(err(e)) })});
const db={tope:10000,collection:n=>consulta(n),lote:async W=>{ for(let i=0;i<W.length;i+=200){ const w=writeBatch(fs); for(const [c,id,d] of W.slice(i,i+200)) w.set(ruta(c+'/'+id),JSON.parse(JSON.stringify(d))); await escribe(w.commit()) } },doc:p=>({set:d=>escribe(setDoc(ruta(p),JSON.parse(JSON.stringify(d)))),delete:()=>escribe(deleteDoc(ruta(p))),get:async()=>{ const s=await getDoc(ruta(p)); return {exists:s.exists(),data:()=>s.data()} }})};

// ---------- Fotos: van comprimidas dentro de la misma base (menos de 1 MB cada una) ----------
const TOPE=700e3;
async function achica(b){ if(b.size<=TOPE) return b; const im=await createImageBitmap(b); let L=Math.min(1800,Math.max(im.width,im.height)),q=.8,r=b; for(let i=0;i<8&&(r.size>TOPE||r===b);i++){ const k=Math.min(1,L/Math.max(im.width,im.height)),c=document.createElement('canvas'); c.width=Math.round(im.width*k); c.height=Math.round(im.height*k); c.getContext('2d').drawImage(im,0,0,c.width,c.height); r=await new Promise((s,n)=>c.toBlob(x=>x?s(x):n(new Error('foto')),'image/jpeg',q)); q=Math.max(.5,q-.08); L*=.85 } im.close?.(); if(r.size>TOPE*1.3) throw new Error('foto'); return r }
const nid=()=>Array.from(crypto.getRandomValues(new Uint8Array(15)),x=>'abcdefghijkmnpqrstuvwxyz23456789'[x&31]).join('');
const ponF=async(id,b)=>{ const c=await achica(b); await escribe(setDoc(ruta('fotos/'+id),{img:Bytes.fromUint8Array(new Uint8Array(await c.arrayBuffer())),tipo:c.type||'image/jpeg',t:Date.now(),por:yo.uid})); urls.set(id,URL.createObjectURL(c)) };
const assets={upload:async b=>{ const id=nid(); await ponF(id,b); return {id} },pon:ponF,hay:async id=>(await getDoc(ruta('fotos/'+id))).exists(),lee:async id=>{ const s=await getDoc(ruta('fotos/'+id)); if(!s.exists()) return null; const d=s.data(); return new Blob([d.img.toUint8Array()],{type:d.tipo}) },
 delete:async id=>{ await escribe(deleteDoc(ruta('fotos/'+id))); URL.revokeObjectURL(urls.get(id)); urls.delete(id) }};
// ---------- Lectura de recibos y textos con Gemini ----------
const MOD=C.modelos?.length?C.modelos:['gemini-3.8-flash','gemini-3.6-flash','gemini-3.5-flash-lite'];
const sample=()=>{}; sample.limits=async()=>({images:{maxCount:5}});
sample.json=async(pregunta,o={})=>{
 if(navigator.onLine===false) throw falla('offline');
 if(ficha.ia===false||!ficha.ia&&!await permiso()) throw falla('not_granted');
 const partes=[{text:pregunta},...await Promise.all((o.images||[]).map(async b=>({inlineData:{mimeType:b.type||'image/jpeg',data:await b64(b)}})))];
 let ult; for(const model of MOD) for(const piensa of [true,false]){
  if(o.signal?.aborted) throw falla('cancelled');
  try{ const g=getGenerativeModel(ai,{model,generationConfig:{responseMimeType:'application/json',...(piensa?{thinkingConfig:{thinkingLevel:o.modelTier==='complex'?'HIGH':'LOW'}}:{})}},{timeout:60000});
   const t=(await g.generateContent({contents:[{role:'user',parts:partes}]},{signal:o.signal})).response.text(); const i=t.search(/[[{]/); return JSON.parse(t.slice(i,Math.max(t.lastIndexOf('}'),t.lastIndexOf(']'))+1)) }
  catch(e){ if(o.signal?.aborted||e?.name==='AbortError') throw falla('cancelled'); ult=e; const s=e?.customErrorData?.status; console.warn('Lectura',model,s||e?.code||e?.name); if(s===400&&piensa) continue; if(s===401||s===403) throw falla('not_declared',e.message); break } }
 throw falla(ult?.customErrorData?.status===429?'rate_limited':'failed',ult?.message) };
function permiso(){ return new Promise(r=>{ const d=ventana('Antes de leer con el celular',`<p>Para leer el recibo o lo que dictaste, se envía a <b>Gemini, de Google</b>.</p><p>Con el servicio gratis, <b>Google puede usar lo enviado para mejorar sus productos</b> y personas suyas podrían verlo. No fotografíes cédulas, tarjetas ni datos bancarios.</p><p>Si prefieres, el ${este} la lee solo, sin enviarla a nadie.</p>`,[['Sí, leer con Gemini',()=>{ ficha.ia=true; escribe(updateDoc(doc(fs,'usuarios',yo.uid),{ia:true})).catch(()=>{}); r(true) }],[`No, que la lea el ${este}`,()=>{ ficha.ia=false; escribe(updateDoc(doc(fs,'usuarios',yo.uid),{ia:false})).catch(()=>{}); r(false) },'s']]); d.addEventListener('close',()=>r(false)) }) }

nube.claro=e=>e?.txt||claro(e);
const claro=e=>{ const c=String(e?.code||'').replace(/^auth\//,''); return ({'invalid-credential':'El correo o la clave no coinciden. Si entraste antes con Google, usa ese botón.','wrong-password':'La clave no coincide.','user-not-found':'No hay una cuenta con ese correo.','invalid-email':'Ese correo no está bien escrito.','missing-email':'Escribe tu correo.','email-already-in-use':'Ya hay una cuenta con ese correo. Toca «Ya tengo cuenta».','weak-password':'La clave es muy fácil. Usa al menos 8 letras o números.','password-does-not-meet-requirements':'La clave es muy fácil. Usa al menos 8 letras y números.','too-many-requests':'Demasiados intentos. Espera unos minutos.','network-request-failed':'No hay internet. Conéctate para entrar.','popup-blocked':'El navegador cerró la ventana de ingreso. Toca otra vez, o entra con correo y clave.','popup-closed-by-user':'Se cerró la ventana antes de terminar.','cancelled-popup-request':'Se cerró la ventana antes de terminar.','account-exists-with-different-credential':'Ese correo ya entra de otra forma: usa correo y clave, o Google.','user-disabled':'Esta cuenta está bloqueada.','operation-not-allowed':'Esta forma de entrar no está activada en Firebase.','unauthorized-domain':'Falta autorizar esta dirección en Firebase (Authentication, Settings, Authorized domains).','permission-denied':'No tienes permiso para esto, o el código ya venció.','requires-recent-login':'Por seguridad, sal, vuelve a entrar e inténtalo otra vez.','unavailable':'No hay internet.'})[c]||e?.txt||'No se pudo. Revisa el internet e intenta otra vez.' };

// ---------- Puerta de entrada ----------
const G='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.5-.2-2.3H12v4.300h6.200a5.300 5.300 0 0 1-2.300 3.500v2.900h3.700c2.200-2 3.400-5 3.400-8.400z"/><path fill="#34A853" d="M12 23.500c3.100 0 5.700-1 7.600-2.800l-3.700-2.900c-1 .7-2.300 1.100-3.900 1.100-3 0-5.500-2-6.400-4.700H1.800v3a11.500 11.500 0 0 0 10.200 6.300z"/><path fill="#FBBC05" d="M5.600 14.200a6.900 6.900 0 0 1 0-4.400v-3H1.800a11.500 11.500 0 0 0 0 10.400z"/><path fill="#EA4335" d="M12 5.100c1.700 0 3.200.6 4.400 1.700l3.300-3.300A11.500 11.500 0 0 0 1.800 6.800l3.800 3C6.500 7.100 9 5.100 12 5.100z"/></svg>';
const MS='<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#F25022" d="M2 2h9.500v9.500H2z"/><path fill="#7FBA00" d="M12.500 2H22v9.500h-9.500z"/><path fill="#00A4EF" d="M2 12.500h9.500V22H2z"/><path fill="#FFB900" d="M12.500 12.500H22V22h-9.500z"/></svg>';
const invP=new URLSearchParams(location.hash.replace(/^#/,'')).get('codigo')||new URLSearchParams(location.search).get('codigo');
if(invP){ LS.set('codigo',limpiaC(invP)); history.replaceState(null,'',location.pathname) }
function limpiaC(c){ return String(c||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,12) }

let nueva=false;
function entrada(){ const c=LS.get('codigo');
 pinta(`${c?'<p class="inv">Te invitaron a unas cuentas de obra. Entra y quedas dentro.</p>':LS.get('sube')?`<p class="inv">Lo que ya tienes en este ${este} se sube cuando entres.</p>`:''}<h1>${nueva?'Crear mi cuenta':'Entra a tus cuentas'}</h1>
 ${An?'<p>Sirve tu correo de Gmail, Hotmail o cualquier otro.</p>':`<button class="btn s pr" data-n="google">${G}Continuar con Gmail</button>${C.microsoft?`<button class="btn s pr" data-n="microsoft">${MS}Continuar con Hotmail u Outlook</button>`:''}
 <div class="o"><span>o con Hotmail u otro correo</span></div>`}
 <form novalidate>${nueva?'<label for="n-nom">Tu nombre<input id="n-nom" autocomplete="name" maxlength="60"></label>':''}<label for="n-cor">Correo<input id="n-cor" type="email" autocomplete="username" inputmode="email" autocapitalize="none"></label>
 <label for="n-cla">Clave${nueva?' nueva (8 o más)':''}<input id="n-cla" type="password" autocomplete="${nueva?'new-password':'current-password'}"></label><label class="ver"><input type="checkbox" id="n-ver">Ver la clave</label>
 <p class="mal" role="alert"></p><button class="btn ok">${nueva?'Crear mi cuenta':'Entrar'}</button></form>
 <button class="lnk" data-n="cambia">${nueva?'Ya tengo cuenta':'Soy nuevo: crear mi cuenta'}</button>${nueva?'':'<button class="lnk" data-n="olvido">Olvidé mi clave</button>'}
 <button class="lnk" data-n="local">Usar sin cuenta, solo en este ${este}</button>${bInst()}<p class="pie">Al entrar aceptas la <a href="privacidad.html" target="_blank" rel="noopener">nota de privacidad</a>.</p>`);
 puerta.querySelector('#n-ver').onchange=e=>puerta.querySelector('#n-cla').type=e.target.checked?'text':'password';
 puerta.querySelector('form').onsubmit=async e=>{ e.preventDefault(); const v=s=>puerta.querySelector(s)?.value||'', cor=v('#n-cor').trim(), cla=v('#n-cla'), nom=v('#n-nom').trim(), b=e.submitter||puerta.querySelector('.ok');
  if(nueva&&!nom) return mal('Escribe tu nombre, para saber quién anotó cada gasto.'); if(!/^\S+@\S+\.\S+$/.test(cor)) return mal('Revisa el correo: debe verse como nombre@gmail.com.'); if(!cla) return mal('Escribe tu clave.'); if(nueva&&cla.length<8) return mal('La clave debe tener 8 letras o números, o más.');
  b.disabled=true; mal(); try{ if(nueva){ nombreN=nom; const r=await createUserWithEmailAndPassword(auth,cor,cla); await updateProfile(r.user,{displayName:nom}).catch(()=>{}) } else await signInWithEmailAndPassword(auth,cor,cla) }catch(x){ mal(claro(x)); b.disabled=false } } }
let nombreN='';
const prov=q=>{ if(q==='google'){ const p=new GoogleAuthProvider; p.setCustomParameters({prompt:'select_account'}); return p } const p=new OAuthProvider('microsoft.com'); p.setCustomParameters({prompt:'select_account'}); return p };
Object.assign(N,{
 google:()=>signInWithPopup(auth,prov('google')).catch(e=>mal(claro(e))), microsoft:()=>signInWithPopup(auth,prov('microsoft')).catch(e=>mal(claro(e))),
 cambia(){ const c=puerta.querySelector('#n-cor')?.value; nueva=!nueva; entrada(); if(c) puerta.querySelector('#n-cor').value=c },
 async olvido(){ const c=puerta.querySelector('#n-cor').value.trim(); if(!/^\S+@\S+\.\S+$/.test(c)) return mal('Escribe arriba tu correo y vuelve a tocar «Olvidé mi clave».'); try{ await sendPasswordResetEmail(auth,c); avisa('Revisa tu correo',`<p>Si hay una cuenta con <b>${esc(c)}</b>, te llega un mensaje para poner una clave nueva. Mira también en correo no deseado.</p>`) }catch(e){ mal(claro(e)) } },
 empieza:b=>ocupa(b,async()=>{ const id=nid(), nom='Mis obras', w=writeBatch(fs); w.set(doc(fs,'espacios',id),{nombre:nom,dueno:yo.uid,creado:Date.now()}); w.set(doc(fs,'espacios',id,'personas',yo.uid),{rol:'dueno',nombre:miNombre(),desde:Date.now()}); await w.commit(); await anotaE(id,nom); entraE(id) }),
 codigo:b=>ocupa(b,()=>conCodigo(puerta.querySelector('#n-cod').value)), salir:()=>salir(), 'no-codigo':()=>{ LS.set('codigo',null); elige() }
});
const ocupa=async(b,f)=>{ b.disabled=true; mal(); try{ await f() }catch(e){ mal(claro(e)); b.disabled=false } };
const miNombre=()=>String(yo.displayName||nombreN||yo.email?.split('@')[0]||'Sin nombre').slice(0,60);
async function anotaE(id,nom){ ficha={...ficha,actual:id,espacios:{...ficha?.espacios,[id]:nom}}; await setDoc(doc(fs,'usuarios',yo.uid),ficha) }
function elige(m=''){ pinta(`<h1>Hola, ${esc(miNombre().split(' ')[0])}</h1>${m?`<p class="inv">${esc(m)}</p>`:''}<button class="btn ok" data-n="empieza">Empezar mis cuentas</button><div class="o"><span>o si te invitaron</span></div>
 <label for="n-cod">Código de invitación<input id="n-cod" autocapitalize="characters" autocomplete="off" maxlength="14"></label><p class="mal" role="alert"></p><button class="btn s" data-n="codigo">Entrar con el código</button><button class="lnk" data-n="salir">Usar otra cuenta (${esc(yo.email||'')})</button>`) }
async function conCodigo(x){ const c=limpiaC(x); if(c.length<10) throw {txt:'El código tiene 10 letras y números.'}; const s=await getDoc(doc(fs,'invitaciones',c)); if(!s.exists()||s.data().vence.toMillis()<Date.now()){ LS.set('codigo',null); throw {txt:'Ese código no existe o ya venció. Pide uno nuevo.'} } const i=s.data();
 if(ficha?.espacios?.[i.espacio]){ LS.set('codigo',null); ficha.actual=i.espacio; await setDoc(doc(fs,'usuarios',yo.uid),ficha); return entraE(i.espacio) }
 await setDoc(doc(fs,'espacios',i.espacio,'personas',yo.uid),{rol:i.rol,nombre:miNombre(),codigo:c,desde:Date.now()}); await anotaE(i.espacio,i.nombre); LS.set('codigo',null); entraE(i.espacio) }

// ---------- Entrar a unas cuentas ----------
let abierta=false;
async function entraE(id){ if(abierta){ LS.set('esp',id); location.reload(); return } espera('Abriendo las cuentas…'); E=id; let primera=true;
 onSnapshot(collection(fs,'espacios',id,'personas'),{includeMetadataChanges:true},s=>{ if(s.metadata.fromCache&&!s.docs.some(d=>d.id===yo.uid)) { if(navigator.onLine===false&&primera) espera('Conéctate a internet para abrir estas cuentas por primera vez.'); return }
   gente=Object.fromEntries(s.docs.map(d=>[d.id,d.data()])); const r=gente[yo.uid]?.rol; if(!r) return fuera(); if(!primera&&r!==rol&&!saliendo) return location.reload(); rol=r; if(primera){ primera=false; abre() } repinta() },
  e=>{ if(saliendo) return; e.code==='permission-denied'?fuera():primera&&espera('No se pudieron abrir las cuentas. Cierra y vuelve a intentar.') });
 getDoc(doc(fs,'espacios',id)).then(s=>{ if(s.exists()) nomE=s.data().nombre; repinta() }).catch(()=>{}) }
async function fuera(){ if(saliendo) return; saliendo=true; const {[E]:_,...q}=ficha.espacios||{}; ficha={...ficha,espacios:q,actual:Object.keys(q)[0]||null}; await Promise.race([setDoc(doc(fs,'usuarios',yo.uid),ficha),new Promise(r=>setTimeout(r,3000))]).catch(()=>{}); LS.set('aviso','Ya no estás en esas cuentas. Si es un error, pide otra invitación.'); await limpiaEquipo(true); location.reload() }
function abre(){ abierta=true; Object.assign(caps,{db,assets,sample:ai?sample:null,user:{id:async()=>yo.uid,can:async()=>rol!=='mirar',dueno:()=>rol==='dueno',profiles:async ids=>Object.fromEntries(ids.map(i=>[i,{name:gente[i]?.nombre||(i===yo.uid?miNombre():'alguien que ya no está')}])),nombres:()=>Object.fromEntries(Object.entries(gente).map(([i,p])=>[i,p.nombre]))}}); nube.panel=panel; entra(); if(LS.get('sube')&&rol!=='mirar') subeLocal() }
// Lo que estaba solo en este equipo pasa a la cuenta. Si se corta, se puede repetir: no se duplica nada.
const COLS=['obras','gastos','contratos','usos','trabajadores','asistencia','diario','aprendido','lecturas','peticiones','informes','control'];
async function subeLocal(){ let l; try{ l=await abreLocal() }catch{ return } if(l.vacio()){ LS.set('sube',null); return l.cierra() } const o={version:2}; for(const c of [...COLS,'historial']) o[c]=(await l.db.collection(c).get()).docs.map(d=>({...d.data(),id:d.id})); const P=[JSON.stringify(o).slice(0,-1)+',"fotos":[\n']; let n=0; for(const id of new Set([...o.gastos.map(g=>g.foto),...o.diario.flatMap(d=>d.fotos||[])].filter(Boolean))){ const f=await l.assets.lee(id); if(f) P.push((n++?',\n':'')+JSON.stringify({id,tipo:f.type,b64:await b64(f)})) } P.push('\n]}'); l.cierra(); const k=o.obras.filter(x=>!x.borrado).length; ventana('Subir lo de este '+este,`<p>En este ${este} hay ${k===1?'una obra':k+' obras'} con ${o.gastos.filter(x=>!x.borrado).length} gastos. ¿Las paso a <b>${esc(nomE||'estas cuentas')}</b>?</p>`,[['Sí, pasarlas',()=>{ cuandoApp(async a=>{ if(await a.traer(new File(P,'copia.json',{type:'application/json'}))) LS.set('sube',null) }) }],['No, dejarlas solo aquí',()=>{ LS.set('sube',null) },'s']]) }

// ---------- Salir y borrar ----------
let saliendo=false;
async function limpiaEquipo(sigue){ try{ await terminate(fs); await clearIndexedDbPersistence(fs) }catch{} try{ for(const k of Object.keys(localStorage)) if(!k.startsWith('nube-')&&!k.startsWith('firebase')&&!/(^|[-_.])z$/.test(k)) localStorage.removeItem(k); sessionStorage.clear() }catch{} if(!sigue) LS.set('esp',null) }
async function salir(fuerza,b){ if(!fuerza&&pend){ const ok=await Promise.race([waitForPendingWrites(fs).then(()=>true),new Promise(r=>setTimeout(()=>r(false),4000))]); if(!ok){ ventana('Hay cosas sin subir','<p>Lo último que anotaste todavía no ha subido, porque no hay internet. Si sales ahora, se pierde.</p>',[['Esperar',()=>{}],['Salir y perderlo',()=>salir(true),'s']]); return } }
 saliendo=true; espera('Saliendo…'); await signOut(auth).catch(()=>{}); await limpiaEquipo(); location.reload() }
async function vacia(col,q){ for(;;){ const s=await getDocs(q?query(collection(fs,...col),q,limit(200)):query(collection(fs,...col),limit(col.at(-1)==='fotos'?20:200))); if(s.empty) return; const w=writeBatch(fs); s.docs.forEach(d=>w.delete(d.ref)); await w.commit() } }
async function confirmaQuien(d){ const p=yo.providerData[0]?.providerId; if(p==='password'){ const c=d.querySelector('#b-cla').value; if(!c) throw {txt:'Escribe tu clave para confirmar que eres tú.'}; await reauthenticateWithCredential(yo,EmailAuthProvider.credential(yo.email,c)) } else await reauthenticateWithPopup(yo,prov(p==='google.com'?'google':'microsoft')) }
function borraCuenta(){ const soy=rol==='dueno', conClave=yo.providerData[0]?.providerId==='password';
 ventana('Borrar mi cuenta',`<p>${soy?'Eres el dueño: se borran <b>para siempre</b> todas las obras, gastos, fotos e historial de estas cuentas, también para las personas invitadas.':'Sales de estas cuentas y se borra tu ingreso. Lo que anotaste queda para el dueño.'}</p>${soy?'<p>Antes descarga el Excel o la copia si los necesitas.</p>':''}${conClave?'<label for="b-cla">Tu clave<input id="b-cla" type="password" autocomplete="current-password"></label>':''}<label for="b-si">Escribe BORRAR<input id="b-si" autocomplete="off" autocapitalize="characters"></label>`,
 [['No, volver',()=>{},'s'],['Borrar para siempre',async(d,b)=>{ if(d.querySelector('#b-si').value.trim().toUpperCase()!=='BORRAR') throw {txt:'Escribe la palabra BORRAR.'}; if(navigator.onLine===false) throw {txt:'Necesitas internet para borrar.'}; await confirmaQuien(d); b.textContent='Borrando…'; saliendo=true;
  try{ for(const id of Object.keys(ficha.espacios||{[E]:1})){ const r=(await getDoc(doc(fs,'espacios',id,'personas',yo.uid)).catch(()=>null))?.data()?.rol; if(!r) continue; if(r!=='dueno'){ await deleteDoc(doc(fs,'espacios',id,'personas',yo.uid)); continue }
    for(const c of [...COLS,'fotos','historial']) await vacia(['espacios',id,c]);
    for(const p of (await getDocs(collection(fs,'espacios',id,'personas'))).docs) if(p.id!==yo.uid) await deleteDoc(p.ref); const w=writeBatch(fs); w.delete(doc(fs,'espacios',id)); w.delete(doc(fs,'espacios',id,'personas',yo.uid)); await w.commit() }
   await vacia(['invitaciones'],where('dueno','==',yo.uid)); await deleteDoc(doc(fs,'usuarios',yo.uid)); await deleteUser(yo) }catch(e){ saliendo=false; throw e }
  await limpiaEquipo(); LS.set('aviso','Tu cuenta y tus datos quedaron borrados.'); location.reload(); return false },'mal']]) }

// ---------- Personas, invitaciones, copia (dentro de Ayuda y ajustes) ----------
const LETRAS='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
async function invita(r){ if(navigator.onLine===false) throw {txt:'Necesitas internet para invitar.'}; const c=Array.from(crypto.getRandomValues(new Uint8Array(10)),x=>LETRAS[x&31]).join(''); await setDoc(doc(fs,'invitaciones',c),{espacio:E,dueno:yo.uid,nombre:(nomE||'Mis obras').slice(0,80),rol:r,vence:Timestamp.fromMillis(Date.now()+7*864e5-6e4),de:miNombre()});
 const u=location.origin+location.pathname.replace(/index\.html$/,'')+'#codigo='+c, t=`${miNombre()} te invita a las cuentas de la obra${r==='mirar'?' (solo para mirar)':''}. Abre este enlace y entra con tu Gmail o tu correo: ${u}\nSi te pide el código, es ${c.slice(0,5)}-${c.slice(5)}. Vence en 7 días.`;
 const d=ventana(r==='mirar'?'Invitar a mirar':'Invitar a anotar',`<p class="cod">${c.slice(0,5)}-${c.slice(5)}</p><p>Envía el mensaje a la persona. Quien tenga este código puede entrar y ${r==='mirar'?'ver':'anotar y corregir'}; vence en 7 días.</p><a class="btn ok" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t)}">Enviar por WhatsApp</a>`,[['Copiar el mensaje',async(_,b)=>{ await navigator.clipboard.writeText(t); b.textContent='Copiado'; return false },'s'],['Listo',()=>{},'s']]); return d }
const repinta=()=>document.querySelectorAll('obra-personas').forEach(x=>x.pinta());
const panel={html(){ if(!rol) return ''; const d=rol==='dueno', l=Object.entries(gente).sort((a,b)=>(a[1].rol!=='dueno')-(b[1].rol!=='dueno')), otros=Object.entries(ficha.espacios||{}).filter(([i])=>i!==E);
  return `<div class="gn">${l.map(([i,p])=>`<div class="pe"><span><b>${esc(p.nombre)}</b>${i===yo.uid?' (tú)':''}<small>${PAPEL[p.rol]}</small></span>${d&&i!==yo.uid?`<button class="btn s" data-p="persona" data-i="${esc(i)}">Cambiar</button>`:''}</div>`).join('')}</div>
  ${d?`<div class="barra"><button class="btn" data-p="inv" data-r="editor">Invitar a anotar</button><button class="btn s" data-p="inv" data-r="mirar">Invitar solo a mirar</button></div><button class="lnk" data-p="anula">Anular los códigos enviados</button>`:'<p>Solo el dueño puede invitar a otras personas.</p>'}
  ${otros.length?`<h3>Otras cuentas tuyas</h3><div class="barra">${otros.map(([i,n])=>`<button class="btn s" data-p="ir" data-i="${esc(i)}">Abrir ${esc(n)}</button>`).join('')}</div>`:''}
  <h2>Mi cuenta</h2><p>${esc(miNombre())}<br>${esc(yo.email||'')}</p>${ai?`<label class="chk"><input type="checkbox" data-p="ia" ${ficha.ia?'checked':''}>Leer los recibos con Gemini, de Google</label>`:''}<div class="barra">${bInst('p')}<button class="btn s" data-p="nombre">Cambiar mi nombre</button>${yo.providerData[0]?.providerId==='password'?'<button class="btn s" data-p="clave">Cambiar mi clave</button>':''}<button class="btn s" data-p="otra">Entrar con otro código</button><button class="btn s" data-p="salir">Salir</button></div>
  <button class="lnk" data-p="borrar">Borrar mi cuenta</button>` },
 haz:{instala:()=>N.instala(),salir:()=>salir(),borrar:()=>borraCuenta(),inv:b=>invita(b.dataset.r),
   async ia(b){ ficha.ia=!!b.checked; await escribe(updateDoc(doc(fs,'usuarios',yo.uid),{ia:ficha.ia})) },
   async ir(b){ ficha.actual=b.dataset.i; await setDoc(doc(fs,'usuarios',yo.uid),ficha); await limpiaEquipo(true); location.reload() },
   async anula(){ await vacia(['invitaciones'],where('dueno','==',yo.uid)); avisa('Listo','<p>Los códigos que habías enviado ya no sirven. Quienes ya entraron siguen dentro.</p>') },
   nombre:()=>ventana('Mi nombre',`<label for="m-n">Así te ven los demás<input id="m-n" maxlength="60" value="${esc(miNombre())}"></label>`,[['Guardar',async d=>{ const n=d.querySelector('#m-n').value.trim(); if(!n) throw {txt:'Escribe un nombre.'}; await updateProfile(yo,{displayName:n}); await escribe(updateDoc(doc(fs,'espacios',E,'personas',yo.uid),{nombre:n})) }]]),
   async clave(){ await sendPasswordResetEmail(auth,yo.email); avisa('Revisa tu correo','<p>Te enviamos un mensaje para poner la clave nueva.</p>') },
   otra:()=>ventana('Entrar con otro código','<label for="m-c">Código de invitación<input id="m-c" autocapitalize="characters" maxlength="14"></label>',[['Entrar',async d=>{ await conCodigo(d.querySelector('#m-c').value); return false }]]),
   persona(b){ const i=b.dataset.i, p=gente[i], o=p.rol==='editor'?'mirar':'editor'; ventana(esc(p.nombre),`<p>Ahora: ${PAPEL[p.rol]}.</p>`,[[o==='mirar'?'Dejar solo mirando':'Dejar que anote',()=>updateDoc(doc(fs,'espacios',E,'personas',i),{rol:o})],['Quitar de estas cuentas',async()=>{ await vacia(['invitaciones'],where('dueno','==',yo.uid)); await deleteDoc(doc(fs,'espacios',E,'personas',i)) },'s'],['Volver',()=>{},'s']]) }}};

// ---------- Arranque ----------
function arranca(){ document.body.prepend(barra); red(); espera();
 const app=initializeApp(C.firebase), emu=enPrueba&&C.emulador;
 if(C.appCheck&&!emu) initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(C.appCheck),isTokenAutoRefreshEnabled:true});
 auth=initializeAuth(app,{persistence:[indexedDBLocalPersistence,browserLocalPersistence],popupRedirectResolver:browserPopupRedirectResolver}); auth.languageCode='es';
 fs=initializeFirestore(app,{ignoreUndefinedProperties:true,localCache:persistentLocalCache({tabManager:persistentMultipleTabManager(),cacheSizeBytes:200*1048576})});
 if(emu){ connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true}); connectFirestoreEmulator(fs,'127.0.0.1',8080) }
 if(C.lectura!==false) ai=getAI(app,{backend:new GoogleAIBackend()});
 onAuthStateChanged(auth,async u=>{ if(saliendo) return; yo=u; if(!u) { const a=LS.get('aviso'); entrada(); if(a){ LS.set('aviso',null); mal(a) } return } if(abierta) return; espera();
  try{ const s=await getDoc(doc(fs,'usuarios',u.uid)); ficha=s.exists()?s.data():{actual:null,espacios:{},creado:Date.now()};
   const c=LS.get('codigo'), a=LS.get('aviso'); LS.set('aviso',null); if(c) try{ return await conCodigo(c) }catch(e){ if(ficha.actual) return entraE(ficha.actual); return elige(e.txt||claro(e)) }
   ficha.actual?entraE(ficha.actual):elige(a||'') }
  catch(e){ pinta(`<h1>No se pudo abrir</h1><p>${esc(e.code==='unavailable'?'Conéctate a internet la primera vez que entras en este equipo.':claro(e))}</p><button class="btn ok">Intentar otra vez</button>`); puerta.querySelector('button').onclick=()=>location.reload() } }) }
arranca();
