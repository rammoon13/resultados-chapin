import {validarFicha} from './modelo.js?v=vivo1';
const endpoint='https://resultados-seritium-atletismo.formalabode256.chatgpt.site/marcas.json';
let last=null, inFlight=null, tried=0;
const listeners=new Set();
function normalize(x){
 if(x?.schema!==1||!Number.isSafeInteger(x.revision)||!['pendiente','parciales','finales'].includes(x.estado)||!Array.isArray(x.dorsales)||x.dorsales.length>150)throw Error('Datos inválidos');
 const rows=new Map();
 for(const r of x.dorsales){
  if(typeof r.dorsal!=='string'||!/^\d{3}$/.test(r.dorsal)||r.dorsal<'001'||r.dorsal>'150'||rows.has(r.dorsal)||!Array.isArray(r.marcas)||!(r.equipo===null||Number.isInteger(r.equipo)&&r.equipo>=1&&r.equipo<=50))throw Error('Dorsal inválido');
  if(r.marcas.length)validarFicha({schema:1,dorsal:r.dorsal,marcas:r.marcas},r.dorsal);
  rows.set(r.dorsal,r);
 }
 return {...x,rows};
}
export function leerEnDirecto(ahora=false){
 if(inFlight)return inFlight;
 if(!ahora&&Date.now()-tried<2000)return Promise.resolve(last);
 tried=Date.now();
 inFlight=fetch(endpoint,{mode:'cors',credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(8500)})
  .then(r=>{if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('En directo no disponible');return r.json();})
  .then(x=>last=normalize(x)).catch(()=>last).finally(()=>{inFlight=null;});
 return inFlight;
}
export function combinar(staticData,live){
 if(!live)return staticData;
 const prior=new Map(staticData.dorsales.map(r=>[r.dorsal,r]));
 const dorsales=[];
 for(const d of new Set([...prior.keys(),...live.rows.keys()])){
   const r=live.rows.get(d);
   dorsales.push({dorsal:d,categoria:prior.get(d)?.categoria??null,equipo:r?.equipo??null,marcas:r?.marcas??[]});
 }
 return {schema:1,dorsales};
}
export function fichaEnDirecto(dorsal,reg,live){
 const actual=live.rows.get(dorsal)?.marcas??[];
 const ya=new Set(actual.map(m=>m.prueba));
 const regPruebas=[...(reg?.individuales??[]),...(reg?.relevo?['relevo']:[])];
 return {schema:1,dorsal,marcas:[...actual,...regPruebas.filter(p=>!ya.has(p)).map(prueba=>({prueba,fase:'unica',puesto:null,intentos:[{estado:'pendiente',numero:1,valor:null}]}))]};
}
async function actualizar(){
 if(document.hidden)return;
 const rev=last?.revision;
 const n=await leerEnDirecto(true);
 if(n&&n.revision!==rev)for(const cb of listeners)cb(n);
}
export function escucharEnDirecto(cb){listeners.add(cb);}
if(typeof document!=='undefined'){
 setInterval(actualizar,12000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)actualizar();});
}
