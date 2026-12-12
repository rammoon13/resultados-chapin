import {PRUEBAS,formato} from './modelo.js';
import {filasCompletas,ordenarFilas,mejorSentido,OPCIONES} from './tabla-modelo.js';
const colNombre={dorsal:'Dorsal',nombre:'Nombre',...Object.fromEntries(OPCIONES),equipo:'N.º de equipo',relevo:'Resultado del equipo'};
const el=(tag,c,t)=>{const a=document.createElement(tag);if(c)a.className=c;if(t!==undefined)a.textContent=t;return a;};
const estados={nulo:'Sin marca válida',descalificado:'Descalificado',no_presentado:'No presentado',no_terminado:'No terminó'};
export function iniciarTabla(abrir){
 const $=id=>document.getElementById(id);
 const [cat,sort,checks,head,body,cuenta,actualizar]=['categoria','orden','pruebas','cabeza','filas','cuenta','recargar'].map(id=>$('tabla-'+id));
 const visibles=new Set(OPCIONES.map(([id])=>id));
 let filas=filasCompletas(),clave='dorsal',sentido='asc',error=false;
 const cols=()=>['dorsal','nombre',...OPCIONES.filter(([id])=>visibles.has(id)).flatMap(([id])=>id==='relevo'?['equipo','relevo']:[id])];
 const nombresSort=k=>k==='relevo'?'Resultado del relevo':colNombre[k];
 function updateControls(){
  sort.replaceChildren(...cols().filter(c=>c!=='nombre').map(c=>new Option(nombresSort(c),c)));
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
   if(c==='nombre')th.textContent=colNombre[c];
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
  const selected=ordenarFilas(filas,{categoria:cat.value,clave,sentido});
  const f=document.createDocumentFragment();
  for(const row of selected){
   const tr=el('tr');tr.dataset.dorsal=row.dorsal;
   for(const c of columns){
    if(c==='dorsal'){
     const th=el('th','board-dorsal');th.scope='row';
     const b=el('button','board-bib',row.dorsal);b.type='button';b.setAttribute('aria-label','Ver ficha del dorsal '+row.dorsal);
     b.addEventListener('click',()=>abrir(row.dorsal));th.append(b);tr.append(th);continue;
    }
    const dato=row.pruebas[c], val=c==='nombre'?row.nombre:c==='equipo'?row.equipo:dato?.valor!=null?formato(dato.valor,PRUEBAS[c].tipo):estados[dato?.estado]??null;
    const td=el('td',val===null?'board-blank':null,val??'—');
    tr.append(td);
   }
   f.append(tr);
  }
  if(!selected.length){
   const tr=el('tr'),td=el('td','board-empty','Aún no hay dorsales registrados en esta categoría.');
   td.colSpan=columns.length;tr.append(td);f.append(tr);
  }
  body.replaceChildren(f);
  const marcas=selected.filter(p=>Object.values(p.pruebas).some(m=>m.valor!==null)).length;
  cuenta.textContent=selected.length+' de '+filas.length+' dorsales · '+marcas+' con marca publicada'+(error?' · No se pudo actualizar':'');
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
   const r=await fetch(new URL('clasificacion.json',document.baseURI),{cache:'no-store',credentials:'omit'});
   if(!r.ok||!r.headers.get('content-type')?.includes('application/json'))throw Error('Tabla no disponible');
   filas=filasCompletas(await r.json());error=false;
  }catch{error=true;}
  finally{actualizar.disabled=false;render();}
 }
 actualizar.addEventListener('click',recargar);
 updateControls();render();recargar();
}
