// Deja la aplicación guardada en el equipo para abrirla sin internet. Las cuentas se guardan aparte.
const V='obra-__V__', VL='lector-__VL__', F=__F__;
self.addEventListener('install',e=>e.waitUntil(caches.open(V).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('obra-')&&x!==V||x.startsWith('lector-')&&x!==VL).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{ const u=new URL(e.request.url); if(u.origin!==location.origin||u.pathname.startsWith('/__/')||u.pathname.endsWith('.apk')) return;
 // Un recibo o una copia que otra aplicación comparte con esta
 if(e.request.method==='POST'&&u.pathname.endsWith('/recibe')) return e.respondWith((async()=>{ try{ const d=await e.request.formData(), c=await caches.open('entra'); let i=0; for(const f of d.getAll('archivo')) if(f&&f.size) await c.put('entra-'+(i++),new Response(f,{headers:{'content-type':f.type||'application/octet-stream','x-nombre':encodeURIComponent(f.name||'archivo')}})) }catch{} return Response.redirect('./#entra',303) })());
 if(e.request.method!=='GET') return;
 // El lector de recibos pesa más: se guarda la primera vez que se usa
 if(u.pathname.includes('/lector/')) return e.respondWith(caches.open(VL).then(async c=>{ const h=await c.match(e.request,{ignoreSearch:true}); if(h) return h; const r=await fetch(e.request); if(r.ok) await c.put(e.request,r.clone()).catch(()=>{}); return r }));
 if(u.pathname.endsWith('/config.js')) return e.respondWith(caches.open(V).then(async c=>{ const red=fetch(e.request).then(async r=>{ if(r.ok) await c.put('config.js',r.clone()); return r }), h=await c.match('config.js'); if(!h) return red; e.waitUntil(red.catch(()=>{})); return h }));
 const pide=e.request.mode==='navigate'&&!u.pathname.endsWith('privacidad.html')?'index.html':e.request;
 e.respondWith(caches.open(V).then(async c=>await c.match(pide,{ignoreSearch:true})||fetch(e.request))) });
