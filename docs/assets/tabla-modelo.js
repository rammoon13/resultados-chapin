import {PRUEBAS,evaluar,validarFicha} from './modelo.js?v=oficial1';
export const LIMITE_DORSALES=150;
export const OPCIONES=[
 ['60','60 m'],['600','600 m'],['longitud','Longitud'],['triple','Triple salto'],['altura','Altura'],['peso','Peso'],['relevo','Relevo mixto']
];
export const INDIVIDUALES=OPCIONES.map(([id])=>id).filter(id=>id!=='relevo');
export const CATEGORIAS=['chicos','chicas'];
export const DORSALES=Array.from({length:LIMITE_DORSALES},(_,i)=>String(i+1).padStart(3,'0'));
export function mapaInscripciones(datos={schema:1,dorsales:[],relevoTodos:false}){
 if(datos.schema!==1||!Array.isArray(datos.dorsales)||typeof datos.relevoTodos!=='boolean')throw Error('Inscripciones inválidas');
 const mapa=new Map();
 for(const x of datos.dorsales){
  if(!DORSALES.includes(x.dorsal)||mapa.has(x.dorsal)||!(x.pruebas===null||Array.isArray(x.pruebas)&&x.pruebas.length>=1&&x.pruebas.length<=2&&new Set(x.pruebas).size===x.pruebas.length&&x.pruebas.every(p=>INDIVIDUALES.includes(p))))throw Error('Inscripción inválida');
  mapa.set(x.dorsal,{individuales:x.pruebas,relevo:datos.relevoTodos});
 }
 return mapa;
}
export function inscripcionPorPrueba(f,prueba){
 if(Object.hasOwn(f.pruebas,prueba))return 'si';
 if(f.noParticipo)return 'no';
 if(prueba==='relevo')return f.relevoOficial===false?'no':f.relevoOficial===true||f.inscripcion?.relevo?'si':'pendiente';
 if(!f.inscripcion?.individuales)return 'pendiente';
 return f.inscripcion.individuales.includes(prueba)?'si':'no';
}
export function filasCompletas(datos={schema:1,dorsales:[]},inscripciones=new Map(),nombres=new Map()){
 if(datos.schema!==1||!Array.isArray(datos.dorsales))throw Error('Datos de tabla inválidos');
 const vistos=new Map();
 for(const x of datos.dorsales){
  if(!DORSALES.includes(x.dorsal)||vistos.has(x.dorsal)||!Array.isArray(x.marcas)||!(x.categoria===null||CATEGORIAS.includes(x.categoria))||!(x.equipo===null||Number.isInteger(x.equipo)&&x.equipo>=1&&x.equipo<=999))throw Error('Dorsal inválido en la tabla');
  if(x.marcas.length)validarFicha({schema:1,dorsal:x.dorsal,marcas:x.marcas},x.dorsal);
  const pruebas={};
  for(const m of x.marcas){
   const marca={...evaluar(m),puesto:m.puesto,sinMarcaRegistrada:m.sinMarcaRegistrada===true},anterior=pruebas[m.prueba];
   if(!anterior||
      (marca.valor!==null&&(anterior.valor===null||(PRUEBAS[m.prueba].tipo==='tiempo'?marca.valor<anterior.valor:marca.valor>anterior.valor)))||
      (marca.valor===null&&anterior.valor===null&&anterior.estado==='pendiente'&&marca.estado!=='pendiente'))pruebas[m.prueba]=marca;
  }
  vistos.set(x.dorsal,{dorsal:x.dorsal,nombre:null,categoria:x.categoria,equipo:x.equipo,equipoNombre:x.equipoNombre??null,
   noParticipo:x.noParticipo===true,individualesOficiales:x.pruebas,relevoOficial:x.relevo,pruebas});
 }
 return DORSALES.map(d=>{
  const fila=vistos.get(d)??{dorsal:d,categoria:null,equipo:null,pruebas:{}}, registro=inscripciones.get(d);
  return {...fila,nombre:nombres.get(d)??null,inscripcion:registro||Array.isArray(fila.individualesOficiales)||typeof fila.relevoOficial==='boolean'?{
   individuales:fila.individualesOficiales??registro?.individuales??null,relevo:fila.relevoOficial??registro?.relevo
  }:null};
 });
}
export function ordenarFilas(filas,{categoria='todos',clave='dorsal',sentido='asc',visibles=INDIVIDUALES}={}){
 const orden=sentido==='desc'?-1:1;
 const dato=f=>clave==='dorsal'?+f.dorsal:clave==='equipo'?f.equipo:f.pruebas[clave]?.valor??null;
 const pruebasVisibles=INDIVIDUALES.filter(p=>visibles.includes(p));
 const filtraPrueba=pruebasVisibles.length>0&&pruebasVisibles.length<INDIVIDUALES.length;
 return filas.filter(f=>(categoria==='todos'||f.categoria===null||f.categoria===categoria)&&
  (!filtraPrueba||pruebasVisibles.some(p=>inscripcionPorPrueba(f,p)==='si'))).sort((a,b)=>{
  const x=dato(a),y=dato(b);
  if(x===null&&y!==null)return 1;
  if(x!==null&&y===null)return -1;
  return (x!==null&&y!==null?orden*(x-y):0)||+a.dorsal-+b.dorsal;
 });
}
export function mejorSentido(id){return PRUEBAS[id]?.tipo==='distancia'?'desc':'asc';}
