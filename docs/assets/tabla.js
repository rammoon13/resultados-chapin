import {PRUEBAS,formato} from './modelo.js';
import {filasCompletas,ordenarFilas,mejorSentido,OPCIONES,mapaInscripciones,inscripcionPorPrueba} from './tabla-modelo.js?v=categorias1';
import {pedirNombres} from './nombres.js';
const colNombre={dorsal:'Dorsal',nombre:'Nombre',categoria:'M/F',...Object.fromEntries(OPCIONES),equipo:'N.º de equipo',relevo:'Resultado del equipo'};
const el=(tag,c,t)=>{const a=document.createElement(tag);if(c)a.className=c;if(t!==undefined)a.textContent=t;return a;};
const estados={nulo:'Sin marca válida',descalificado:'Descalificado',no_presentado:'No presentado',no_terminado:'No terminó'};
let lectura;
export function leerInscripciones(refrescar=false) {
 if(!lectura||refrescar){
  lectura=fetch(new URL('inscripciones.json',document.baseURI),{cache:'no-store',credentials:'omit'})
   .then(r=>{if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('Inscripciones no disponibles');return r.json();})
   .then(mapaInscripciones).catch(e=>{lectura=undefined;throw e;});
 }
 return lectura;
}
export function iniciarTabla(abrir){
 const $=id=>document.getElementById(id);
 const [cat,sort,checks,head,body,cuenta,actualizar]=['categoria','orden','pruebas','cabeza','filas','cuenta','recargar'].map(id=>$('tabla-'+id));
 const visibles=new Set(OPCIONES.map(([id])=>id));
 let clasificacion={schema:1,dorsales:[]},inscripciones=new Map(),nombres=new Map(),filas=filasCompletas(),clave='dorsal',sentido='asc',error=false;
 function regenerar(){filas=filasCompletas(clasificacion,inscripciones,nombres);render();}
 const cols=()=>['dorsal','nombre','categoria',...OPCIONES.filter(([id])=>visibles.has(id)).flatMap(([id])=>id==='relevo'?['equipo','relevo']:[id])];
 const nombresSort=k=>k==='relevo'?'Resultado del relevo':colNombre[k];
 function updateControls(){
  sort.replaceChildren(...cols().filter(c=>c!=='nombre'&&c!=='categoria').map(c=>new Option(nombresSort(c),c)));
  if(!cols().includes(clave)){clave='dorsal';sentido='asc';}
  sort.value=clave;
 }
 function seleccion(k,s,origen){
  clave=k;sentido=s;updateControls();render();
  if(origen==='cabecera')head.querySelector('button[data-sort="'+k+'"]')?.focus({preventScroll:true});
 }
 function render(){
  const columns=cols(),r=el('tr');
  for(const c of columns){
   const th=el('th',c==='dorsal'?'board-dorsal':null);th.scope='col';
   if(c==='nombre'||c==='categoria'){
    th.textContent=colNombre[c];
    if(c==='categoria'){th.title='Categoría de competición';th.className='board-categoria';}
    else th.className='board-nombre';
   }
   else{
    const b=el('button','board-sort',colNombre[c]);b.type='button';b.dataset.sort=c;
    if(c===clave)th.setAttribute('aria-sort',sentido==='asc'?'ascending':'descending');
    const icon=el('span','board-sort-icon',c===clave?(sentido==='asc'?'↑':'↓'):'↕');
    icon.setAttribute('aria-hidden','true');b.append(icon);
    b.addEventListener('click',()=>seleccion(c,c===clave?(sentido==='asc'?'desc':'asc'):mejorSentido(c),'cabecera'));
    th.append(b);
   }
   r.append(th);
  }
  head.replaceChildren(r);
  const selected=ordenarFilas(filas,{categoria:cat.value,clave,sentido,visibles:[...visibles]});
  const f=document.createDocumentFragment();
  for(const row of selected){
   const tr=el('tr');tr.dataset.dorsal=row.dorsal;
   for(const c of columns){
    if(c==='dorsal'){
     const th=el('th','board-dorsal');th.scope='row';
     const b=el('button','board-bib',row.dorsal);b.type='button';b.setAttribute('aria-label','Ver ficha del dorsal '+row.dorsal);
     b.addEventListener('click',()=>abrir(row.dorsal));th.append(b);tr.append(th);continue;
    }
    if(c==='nombre'){
     const td=el('td','board-nombre');
     td.append(el('span','board-nombre-texto'+(row.nombre?'':' board-blank'),row.nombre??'—'));
     tr.append(td);continue;
    }
    if(c==='categoria'){
     const detalle=row.categoria==='chicos'?['M','Masculino']:row.categoria==='chicas'?['F','Femenino']:['—','Por confirmar'];
     const td=el('td','board-categoria');
     const badge=el('span',row.categoria?'board-categoria-asignada':'board-categoria-pendiente',detalle[0]);
     badge.setAttribute('aria-hidden','true');
     td.append(badge,el('span','sr-only',detalle[1]));
     td.title=detalle[1];
     tr.append(td);continue;
    }
    const dato=row.pruebas[c], val=c==='equipo'?row.equipo:dato?.valor!=null?formato(dato.valor,PRUEBAS[c].tipo):estados[dato?.estado]??null;
    const td=el('td',val===null?'board-blank':null,val??'—');
    if(val===null&&Object.hasOwn(PRUEBAS,c)){
     const estado=inscripcionPorPrueba(row,c);
     const [glyph,description,estilo]=estado==='si'?['—','Inscrito, sin marca publicada','board-pendiente']:
         estado==='no'?['✕','No participa','board-no-participa']:['?','Inscripción por confirmar','board-inscripcion-pendiente'];
     const symbol=el('span',estilo,glyph);
     symbol.setAttribute('aria-hidden','true');
     td.append(symbol,el('span','sr-only',description));
     td.firstChild.remove();
     td.title=description;
    }
    tr.append(td);
   }
   f.append(tr);
  }
  if(!selected.length){
   const tr=el('tr'),td=el('td','board-empty',['chicos','chicas'].includes(cat.value)?'No hay dorsales con esta categoría confirmada para estos filtros.':'No hay dorsales registrados con estos filtros.');
   td.colSpan=columns.length;tr.append(td);f.append(tr);
  }
  body.replaceChildren(f);
  const marcas=selected.filter(p=>Object.values(p.pruebas).some(m=>m.valor!==null)).length;
  const sinCategoria=cat.value==='todos'?selected.filter(p=>p.categoria===null).length:0;
  cuenta.textContent=selected.length+' de '+filas.length+' dorsales · '+marcas+' con marca publicada'+(sinCategoria?' · '+sinCategoria+' sin categoría confirmada':'')+(error?' · No se pudo actualizar':'');
 }
 for(const [id,nombre] of OPCIONES){
  const label=el('label','board-check'),box=el('input');box.type='checkbox';box.checked=true;box.value=id;
  box.addEventListener('change',()=>{if(box.checked)visibles.add(id);else visibles.delete(id);updateControls();render();});
  label.append(box,el('span',null,nombre));checks.append(label);
 }
 cat.addEventListener('change',render);
 sort.addEventListener('change',()=>seleccion(sort.value,mejorSentido(sort.value)));
 async function recargar(){
  actualizar.disabled=true;
  try{
   const l=Promise.allSettled([
    fetch(new URL('clasificacion.json',document.baseURI),{cache:'no-store',credentials:'omit'}).then(r=>{if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('Tabla no disponible');return r.json();}),
    leerInscripciones(true),
    pedirNombres()
   ]);
   const [c,i,n]=await l;
   error=c.status!=='fulfilled'||i.status!=='fulfilled';
   if(c.status==='fulfilled')clasificacion=c.value;
   if(i.status==='fulfilled')inscripciones=i.value;
   if(n.status==='fulfilled')nombres=n.value;
   regenerar();
  }catch{error=true;render();}
  finally{actualizar.disabled=false;}
 }
 actualizar.addEventListener('click',recargar);
 updateControls();render();recargar();
}
