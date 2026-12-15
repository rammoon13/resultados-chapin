import {validarFicha} from './modelo.js?v=oficial1';
const endpoint='https://resultados-seritium-atletismo.formalabode256.chatgpt.site/marcas.json';
let last=null, inFlight=null, tried=0;
const listeners=new Set();
export function normalize(x){
 if(x?.schema!==1||!Number.isSafeInteger(x.revision)||!['pendiente','parciales','finales'].includes(x.estado)||!Array.isArray(x.dorsales)||x.dorsales.length>150)throw Error('Datos inválidos');
 const rows=new Map();
 for(const r of x.dorsales){
  if(typeof r.dorsal!=='string'||!/^\d{3}$/.test(r.dorsal)||r.dorsal<'001'||r.dorsal>'150'||rows.has(r.dorsal)||!Array.isArray(r.marcas)||!(r.equipo===null||Number.isInteger(r.equipo)&&r.equipo>=1&&r.equipo<=50))throw Error('Dorsal inválido');
  if((Object.hasOwn(r,'categoria')&&![null,'chicos','chicas'].includes(r.categoria))||
    (Object.hasOwn(r,'pruebas')&&(!Array.isArray(r.pruebas)||new Set(r.pruebas).size!==r.pruebas.length||
      !r.pruebas.every(p=>['60','600','longitud','triple','altura','peso'].includes(p))))||
    (Object.hasOwn(r,'relevo')&&typeof r.relevo!=='boolean')||
    (Object.hasOwn(r,'noParticipo')&&typeof r.noParticipo!=='boolean')||
    (r.equipoNombre!=null&&(typeof r.equipoNombre!=='string'||r.equipoNombre.length>16)))throw Error('Datos oficiales inválidos');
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
   const previo=prior.get(d)??{dorsal:d,categoria:null,equipo:null,marcas:[]};
   if(!r){dorsales.push(previo);continue;}
   const {pruebas,categoria,relevo,noParticipo}=r;
   dorsales.push({...previo,equipo:r.equipo,marcas:r.marcas,
    ...(Object.hasOwn(r,'categoria')?{categoria}:{}),...(Array.isArray(pruebas)?{pruebas}:{}),
    ...(typeof relevo==='boolean'?{relevo}:{}),...(typeof noParticipo==='boolean'?{noParticipo}:{}),
    ...(nombreEquipo(r)?{equipoNombre:nombreEquipo(r)}:{})
   });
 }
 return {schema:1,dorsales};
}
export function nombreEquipo(row){
 return row?.equipoNombre||(row?.relevo===true&&Number.isInteger(row?.equipo)&&row.equipo>=1&&row.equipo<=5?'1.º '+'ABCDE'[row.equipo-1]:null);
}
export function fichaEnDirecto(dorsal,reg,live){
 const row=live.rows.get(dorsal);
 if(row?.noParticipo)return {schema:1,dorsal,noParticipo:true,marcas:[]};
 const actual=row?.marcas??[];
 const ya=new Set(actual.map(m=>m.prueba));
 const individuales=row?.pruebas??reg?.individuales??[];
 const relevo=row?.relevo??reg?.relevo??false;
 const regPruebas=[...individuales,...(relevo?['relevo']:[])];
 return {schema:1,dorsal,equipoNombre:nombreEquipo(row),marcas:[...actual,...regPruebas.filter(p=>!ya.has(p)).map(prueba=>({prueba,fase:'unica',puesto:null,intentos:[{estado:'pendiente',numero:1,valor:null}]}))]};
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
