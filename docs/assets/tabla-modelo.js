import {PRUEBAS,evaluar,validarFicha} from './modelo.js';
export const LIMITE_DORSALES=150;
export const OPCIONES=[
 ['60','60 m'],['600','600 m'],['longitud','Longitud'],['triple','Triple salto'],['altura','Altura'],['peso','Peso'],['relevo','Relevo mixto']
];
export const CATEGORIAS=['chicos','chicas'];
export const DORSALES=Array.from({length:LIMITE_DORSALES},(_,i)=>String(i+1).padStart(3,'0'));
export function filasCompletas(datos={schema:1,dorsales:[]}){
 if(datos.schema!==1||!Array.isArray(datos.dorsales))throw Error('Datos de tabla inválidos');
 const vistos=new Map();
 for(const x of datos.dorsales){
  if(!DORSALES.includes(x.dorsal)||vistos.has(x.dorsal)||!Array.isArray(x.marcas)||!(x.categoria===null||CATEGORIAS.includes(x.categoria))||!(x.equipo===null||Number.isInteger(x.equipo)&&x.equipo>=1&&x.equipo<=999))throw Error('Dorsal inválido en la tabla');
  if(x.marcas.length)validarFicha({schema:1,dorsal:x.dorsal,marcas:x.marcas},x.dorsal);
  const pruebas={};
  for(const m of x.marcas){
   const marca=evaluar(m),anterior=pruebas[m.prueba];
   if(!anterior||
      (marca.valor!==null&&(anterior.valor===null||(PRUEBAS[m.prueba].tipo==='tiempo'?marca.valor<anterior.valor:marca.valor>anterior.valor)))||
      (marca.valor===null&&anterior.valor===null&&anterior.estado==='pendiente'&&marca.estado!=='pendiente'))pruebas[m.prueba]=marca;
  }
  vistos.set(x.dorsal,{dorsal:x.dorsal,nombre:null,categoria:x.categoria,equipo:x.equipo,pruebas});
 }
 return DORSALES.map(d=>vistos.get(d)??{dorsal:d,nombre:null,categoria:null,equipo:null,pruebas:{}});
}
export function ordenarFilas(filas,{categoria='todos',clave='dorsal',sentido='asc'}={}){
 const orden=sentido==='desc'?-1:1;
 const dato=f=>clave==='dorsal'?+f.dorsal:clave==='equipo'?f.equipo:f.pruebas[clave]?.valor??null;
 return filas.filter(f=>categoria==='todos'||f.categoria===categoria).sort((a,b)=>{
  const x=dato(a),y=dato(b);
  if(x===null&&y!==null)return 1;
  if(x!==null&&y===null)return -1;
  return (x!==null&&y!==null?orden*(x-y):0)||+a.dorsal-+b.dorsal;
 });
}
export function mejorSentido(id){return PRUEBAS[id]?.tipo==='distancia'?'desc':'asc';}
