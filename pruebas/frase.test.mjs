// Frases dichas o escritas como habla la gente en la obra.
import test from 'node:test'; import assert from 'node:assert/strict'; import {readFileSync} from 'node:fs';
(0,eval)(readFileSync(new URL('../src/frase.js',import.meta.url),'utf8').replace('const FRASE=','globalThis.FRASE='));
const V=[[/cement/i,'bulto','cemento'],[/volqueta/i,'viaje','volqueta'],[/pintura/i,'galón','acabados'],[/varilla/i,'varilla','hierro'],[/arena|grava/i,'m³','arena'],[/ladrillo/i,'unidad','ladrillo']];
const F=(t,o={})=>FRASE.entiende(t,{hoy:'2026-12-24',adivina:q=>{ const v=V.find(v=>v[0].test(q)); return v?['',v[1],v[2]]:null },...o}), it=r=>r.items.map(i=>[i.cant,i.und,i.que,Math.round(i.precio),i.total]);
const casos=[
 ['Compré 20 bultos de cemento a 32 mil en la ferretería El Tornillo',[[20,'bulto','Cemento',32000,640000]],{proveedor:'Ferretería El Tornillo'}],
 ['Pagué 6 viajes de volqueta a 180 mil',[[6,'viaje','Volqueta',180000,1080000]]],
 ['Le pagué a Pedro 5 días a 90 mil',[[5,'día','Mano de obra',90000,450000]],{proveedor:'Pedro'}],
 ['veinte bultos de cemento a treinta y dos mil pesos',[[20,'bulto','Cemento',32000,640000]]],
 ['ayer compré 3 varillas de media por 85.000 y 2 galones de pintura a 74900 cada uno',[[3,'varilla','Varillas de 1/2',28333,85000],[2,'galón','Pintura',74900,149800]],{fecha:'2026-12-23'}],
 ['Dos viajes de arena, cada uno a 150 mil',[[2,'viaje','Arena',150000,300000]]],
 ['gasté 50 mil en puntillas',[[1,'','Puntillas',50000,50000]]],
 ['Pagué 1.200.000 al electricista',[[1,'','Electricista',1200000,1200000]]],
 ['un millón doscientos mil de mano de obra',[[1,'global','Mano de obra',1200000,1200000]]],
 ['medio viaje de arena 90 mil',[[.5,'viaje','Arena',180000,90000]]],
 ['Compramos 5 metros cúbicos de grava a 92 mil y 3 kilos de alambre a 8 mil donde don Luis',[[5,'m³','Grava',92000,460000],[3,'kg','Alambre',8000,24000]],{proveedor:'Don Luis'}],
 ['el lunes le pagué a don José 450 mil',[[1,'global','Mano de obra',450000,450000]],{fecha:'2026-12-21',proveedor:'Don José'}],
 ['compré 10 tubos pvc de 4 pulgadas en 320 mil, quedó fiado',[[10,'','Tubos pvc de 4 pulgadas',32000,320000]],{fiado:true}],
 ['8 horas de retroexcavadora a 120 mil la hora',[[8,'hora','Retroexcavadora',120000,960000]]],
 ['dos docenas de codos a 7 mil',[[24,'','Codos',7000,168000]]],
 ['20 bultos de cemento 640 mil',[[20,'bulto','Cemento',32000,640000]]]];
for(const [t,i,x={}] of casos) test(t,()=>{ const r=F(t); assert.deepEqual(it(r),i); assert.equal(r.legible,true); assert.equal(r.movimiento,'gasto'); for(const k in x) assert.equal(r[k],x[k]) });
test('material usado, no comprado',()=>{ for(const t of ['Hoy usamos 12 bultos de cemento','se gastaron 12 bultos de cemento','usé 12 bultos de cemento']){ const r=F(t); assert.equal(r.movimiento,'uso',t); assert.equal(r.items[0].cant,12); assert.equal(r.items[0].que,'Cemento') } });
test('si no dijo el valor, avisa y deja 0',()=>{ const r=F('compré cemento'); assert.equal(r.items[0].total,0); assert.match(r.aviso,/cuánto costó/) });
test('texto sin compras',()=>{ assert.equal(F('').legible,false); assert.equal(F('hola').items.every(i=>!i.total),true) });
test('valor que podría ser de cada uno o de todo: marca la duda con lo que ya se sabe',()=>{ const r=F('20 bultos de cemento a 640 mil',{precio:()=>32000}); assert.equal(r.items[0].dudoso,true) });
test('números en palabras',()=>{ for(const [t,v] of [['treinta y dos mil',32000],['un millón doscientos mil',1200000],['1,5 millones',1500000],['cien mil pesos',100000],['mil quinientos',1500],['dos millones quinientos',2500000],['un millón y medio',1500000],['ciento ochenta mil',180000],['veintiún mil',21000],['3 mil 500',3500],['novecientos noventa y nueve mil',999000],['2 palos',2000000],['cuarenta y cinco',45]]) assert.deepEqual(FRASE.numeros(t),[v],t) });
test('«constructor» se entiende como cualquier palabra',()=>{ const r=FRASE.entiende('compré 5 bultos de cemento a 32 mil en la ferretería el constructor',{hoy:'2026-12-24'}); assert.equal(r.proveedor,'Ferretería El Constructor'); assert.equal(r.items[0].total,160000); const p=FRASE.entiende('le pagué al constructor 500 mil',{hoy:'2026-12-24'}); assert.equal(p.items[0].total,500000) });
