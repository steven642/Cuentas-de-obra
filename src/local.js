// Guarda las cuentas en el mismo equipo (IndexedDB), con la misma forma de uso que la nube.
const pide=r=>new Promise((ok,mal)=>{ r.onsuccess=()=>ok(r.result); r.onerror=()=>mal(r.error) });
const acaba=t=>new Promise((ok,mal)=>{ t.oncomplete=()=>ok(); t.onerror=t.onabort=()=>mal(t.error||new Error('guardar')) });
const error=e=>Object.assign(new Error(e?.message||'guardar'),{code:e?.name==='QuotaExceededError'?'quota_exceeded':'local'});
export async function abreLocal(nombre='obra'){
 const D=await new Promise((ok,mal)=>{ const r=indexedDB.open(nombre,1); r.onupgradeneeded=()=>{ const d=r.result; d.createObjectStore('docs',{keyPath:['c','id']}); d.createObjectStore('fotos'); d.createObjectStore('tumbas',{keyPath:'id'}) }; r.onsuccess=()=>ok(r.result); r.onerror=()=>mal(error(r.error)); r.onblocked=()=>mal(error()) });
 D.onversionchange=()=>D.close();
 const M=new Map(), T=new Map(), oye=new Set(), col=c=>{ if(!M.has(c)) M.set(c,new Map()); return M.get(c) };
 const t0=D.transaction(['docs','tumbas']); const [ds,ts]=await Promise.all([pide(t0.objectStore('docs').getAll()),pide(t0.objectStore('tumbas').getAll())]); for(const x of ds) col(x.c).set(x.id,hielo(x.d)); for(const x of ts) T.set(x.id,x.t);
 const canal='BroadcastChannel' in window?new BroadcastChannel('obra-'+nombre):null; if(canal) canal.onmessage=async e=>{ const cs=new Set(); const t=D.transaction(['docs','tumbas']); for(const [c,id] of e.data){ const x=await pide(t.objectStore('docs').get([c,id])); x?col(c).set(id,hielo(x.d)):col(c).delete(id); const q=await pide(t.objectStore('tumbas').get(c+'/'+id)); q?T.set(q.id,q.t):T.delete(c+'/'+id); cs.add(c) } avisa(cs) };
 const foto=(c,q)=>{ let l=[...col(c)].map(([id,d])=>({id,d})); if(q.por) l.sort((a,b)=>{ const x=a.d[q.por],y=b.d[q.por]; return (x<y?-1:x>y?1:0)*(q.desc?-1:1) }); if(q.max) l=l.slice(0,q.max); return {docs:l.map(({id,d})=>({id,exists:true,data:()=>d})),size:l.length,empty:!l.length,metadata:{fromCache:false}} };
 const avisa=cs=>{ for(const o of oye) if(cs.has(o.c)&&!o.va){ o.va=1; queueMicrotask(()=>{ o.va=0; if(oye.has(o)) o.f(foto(o.c,o.q)) }) } };
 const consulta=(c,q={})=>({orderBy:(por,d)=>consulta(c,{...q,por,desc:d==='desc'}),limit:max=>consulta(c,{...q,max}),get:async()=>foto(c,q),onSnapshot:f=>{ const o={c,q,f,va:1}; oye.add(o); queueMicrotask(()=>{ o.va=0; if(oye.has(o)) f(foto(c,q)) }); return ()=>oye.delete(o) }});
 // Todo o nada: si el equipo no puede guardar, la memoria queda como estaba
 async function escribe(W){ const t=D.transaction(['docs','tumbas'],'readwrite',{durability:'strict'}), s=t.objectStore('docs'), u=t.objectStore('tumbas'); try{ for(const [c,id,d] of W){ if(d){ s.put({c,id,d}); u.delete(c+'/'+id) } else { s.delete([c,id]); u.put({id:c+'/'+id,t:Date.now()}) } } }catch(e){ try{ t.abort() }catch{} throw error(e) } await acaba(t).catch(e=>{ throw error(e) }); const cs=new Set; for(const [c,id,d] of W){ if(d){ col(c).set(id,hielo(d)); T.delete(c+'/'+id) } else { col(c).delete(id); T.set(c+'/'+id,Date.now()) } cs.add(c) } canal?.postMessage(W.map(w=>w.slice(0,2))); avisa(cs) }
 const parte=p=>{ const i=p.indexOf('/'); return [p.slice(0,i),p.slice(i+1)] };
 const db={local:true,tope:1e5,collection:c=>consulta(c),doc:p=>{ const [c,id]=parte(p); return {set:d=>escribe([[c,id,JSON.parse(JSON.stringify(d))]]),delete:()=>escribe([[c,id,null]]),get:async()=>{ const d=col(c).get(id); return {exists:!!d,data:()=>d} }} },lote:async W=>{ for(let i=0;i<W.length;i+=500) await escribe(W.slice(i,i+500).map(([c,id,d])=>[c,id,JSON.parse(JSON.stringify(d))])) },tumbas:async()=>[...T].map(([id,t])=>({id,t}))};
 const fo=(m,f)=>{ const t=D.transaction('fotos',m), r=f(t.objectStore('fotos')); return m==='readonly'?pide(r):acaba(t).catch(e=>{ throw error(e) }) };
 const nid=()=>Array.from(crypto.getRandomValues(new Uint8Array(15)),x=>'abcdefghijkmnpqrstuvwxyz23456789'[x&31]).join('');
 // Se guardan como bytes: algunos navegadores viejos fallan al guardar archivos completos
 const pon=async(id,b)=>{ const a=await b.arrayBuffer(); await fo('readwrite',s=>s.put({a,tipo:b.type||'image/jpeg'},id)) };
 const assets={upload:async b=>{ const id=nid(); await pon(id,b); return {id} },pon,delete:id=>fo('readwrite',s=>s.delete(id)),lee:async id=>{ const x=await fo('readonly',s=>s.get(id)); return x?new Blob([x.a],{type:x.tipo}):null },hay:async id=>!!(await fo('readonly',s=>s.getKey(id)))};
 return {db,assets,vacio:()=>![...M.values()].some(m=>m.size),cuantos:c=>col(c).size,cierra(){ canal?.close(); D.close() }} }
export const borraLocal=(nombre='obra')=>new Promise(r=>{ const q=indexedDB.deleteDatabase(nombre); q.onsuccess=q.onerror=q.onblocked=()=>r() });
// Nadie cambia por accidente lo que está guardado: siempre se trabaja con copias
function hielo(o){ if(o&&typeof o==='object'&&!Object.isFrozen(o)){ Object.freeze(o); for(const k in o) hielo(o[k]) } return o }
