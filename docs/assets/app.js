import {leerEnDirecto,fichaEnDirecto,escucharEnDirecto} from './en-directo.js?v=oficial1';
import {iniciarTabla,leerInscripciones} from './tabla.js?v=oficial1';
import {PRUEBAS,FASES,ESTADOS,normalizarDorsal,validarFicha,evaluar,formato,medal} from './modelo.js?v=oficial1';
const $=id=>document.getElementById(id);
const form=$('form'),input=$('dorsal'),results=$('results'),submit=form.querySelector('button');
const statuses={pendiente:'Aún sin resultados',parciales:'Publicación en curso',finales:'Resultados publicados'};
const notices=$('notices');
let last=null,generation=0;
const el=(tag,c,t)=>{const a=document.createElement(tag);if(c)a.className=c;if(t!==undefined)a.textContent=t;return a;};
function notice(t='',kind=''){notices.textContent=t;notices.dataset.kind=kind;}
async function get(path,optional=false){
 const r=await fetch(new URL(path,document.baseURI),{cache:'no-store',credentials:'omit'});
 if(optional&&r.status===404)return null;
 const type=r.headers.get('content-type')||'';
 // Algunos alojamientos estáticos devuelven el índice con 200 si falta un archivo.
 if(optional&&r.ok&&type.includes('text/html')&&(await r.text()).includes('id="dorsal"'))return null;
 if(!r.ok||!type.includes('application/json'))throw Error('No se pudo leer '+path);
 return r.json();
}
async function status(live){
 const v=live??await get('estado.json');
 if(v.schema!==1||!Object.hasOwn(statuses,v.estado))throw Error('Estado inválido');
 const dt=v.actualizado?new Date(v.actualizado):null;
 $('status').textContent=statuses[v.estado];
 $('status').dataset.state=v.estado;
 $('status').title=dt&&!Number.isNaN(+dt)?'Última actualización: '+new Intl.DateTimeFormat('es-ES',{dateStyle:'short',timeStyle:'short',timeZone:'Europe/Madrid'}).format(dt):'';
 return v;
}
const t=(label,tone)=>{const span=el('span','chip',label);if(tone)span.dataset.tone=tone;return span;};
const resumenEstado={pendiente:'Pendiente de publicar',nulo:'Sin marca válida',no_presentado:'No presentado',descalificado:'Descalificado',no_terminado:'No terminó'};
function card(m,equipo){
 const p=PRUEBAS[m.prueba], e=evaluar(m), play=el('article','mark');
 const top=el('div','mark-top');
 top.append(el('h3',null,p.nombre),t(m.prueba==='relevo'?'Por equipo':m.fase!=='unica'?FASES[m.fase]:p.tipo==='tiempo'?'Tiempo':'Marca'));
 const value=e.valor===null?(m.sinMarcaRegistrada?'Sin marca registrada':resumenEstado[e.estado]):formato(e.valor,p.tipo);
 const marca=el('strong',e.valor===null?'no-mark':null), premio=e.valor!==null&&medal(m.puesto);
 if(premio){const marco=el('span','medal-frame',value);marco.dataset.medal=premio;marca.append(marco);}
 else marca.textContent=value;
 play.append(top,marca);
 if(m.puesto!==null&&e.valor!==null)play.append(t('Puesto '+m.puesto,'good'));
 if(m.prueba==='relevo')play.append(el('p','small',equipo?'Marca compartida por '+equipo+'.':'Marca compartida por el equipo.'));
 else if(p.tipo==='distancia'&&e.valor!==null)play.append(el('p','small','Mejor intento válido'));
 if(m.prueba!=='relevo'&&(p.tipo==='distancia'||m.intentos.length>1)&&!m.intentos.every(a=>a.estado==='pendiente')){
  const dt=el('details');dt.append(el('summary',null,'Ver intentos'));
  const list=el('ul','attempts');
  for(const a of [...m.intentos].sort((a,b)=>a.numero-b.numero))list.append(el('li',null,'Intento '+a.numero+': '+(a.estado==='valido'?formato(a.valor,p.tipo):ESTADOS[a.estado])));
  dt.append(list);play.append(dt);
 }
 return play;
}
function render(f,focus=true){
 $('result-title').textContent='Dorsal '+f.dorsal;
 $('marks').replaceChildren(...(f.noParticipo?[el('p','no-participo-individual','No participó')]:f.marcas.map(m=>card(m,f.equipoNombre))));
 results.hidden=false;
 if(focus)results.focus({preventScroll:true});
 if(focus)results.scrollIntoView({block:'start'});
}
async function lookup(b,focus=true){
 const seq=++generation;last=b;input.value=b;
 submit.disabled=true;notice('Consultando el dorsal '+b+'…');
 if(focus)results.hidden=true;
 try{
  const live=await leerEnDirecto();
  const v=await status(live);if(seq!==generation)return;
  if(live){
   const reg=(await leerInscripciones().catch(()=>null))?.get(b);
   if(seq!==generation)return;
   const f=fichaEnDirecto(b,reg,live);
   if(f.noParticipo){render(f,focus);notice();return;}
   if(!f.marcas.length){results.hidden=true;notice('No hay resultados para este dorsal.');return;}
   render(validarFicha(f,b),focus);
   notice(live.rows.get(b)?.marcas.length?'':reg?.individuales?'Este dorsal aún no tiene marcas publicadas.':'Aún no constan las pruebas individuales de este dorsal.');
   return;
  }
  if(v.estado==='pendiente'){
   const reg=(await leerInscripciones().catch(()=>null))?.get(b);
   if(seq!==generation)return;
   if(reg){
    const pruebas=[...(reg.individuales??[]),...(reg.relevo?['relevo']:[])];
    if(pruebas.length)render({schema:1,dorsal:b,marcas:pruebas.map(prueba=>({prueba,fase:'unica',puesto:null,intentos:[{estado:'pendiente',numero:1,valor:null}]}))},focus);
    notice(reg.individuales?'Aún no se han publicado las marcas.':'Aún no constan las pruebas individuales de este dorsal.');
   }else{results.hidden=true;notice('Todavía no se han publicado las marcas. Vuelve a abrir este mismo enlace después de la jornada o cuando avise la organización.');}
   return;
  }
  const f=await get('resultados/'+b+'.json',true);if(seq!==generation)return;
  if(!f){results.hidden=true;notice('Por ahora no hay resultados para el dorsal '+b+'. Revisa el número o vuelve más tarde.');return;}
  render(validarFicha(f,b),focus);notice(focus?'':'Resultados actualizados.');
 }catch{if(seq===generation)notice('No hemos podido cargar las marcas. Comprueba tu conexión e inténtalo otra vez.','error');}
 finally{if(seq===generation)submit.disabled=false;}
}
form.addEventListener('submit',e=>{
 e.preventDefault();const b=normalizarDorsal(input.value);
 if(!b){input.setAttribute('aria-invalid','true');notice('Escribe un dorsal válido, por ejemplo, 7 o 007.','error');input.focus();return;}
 input.removeAttribute('aria-invalid');lookup(b);
});
input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');if(notices.dataset.kind==='error')notice();});
$('refresh').addEventListener('click',async()=>{if(last){await leerEnDirecto(true);lookup(last,false);}});
escucharEnDirecto(live=>{status(live);if(last)lookup(last,false);});
leerEnDirecto().then(status).catch(()=>{$('status').textContent='Estado no disponible';notice('No se pudo comprobar el estado de la publicación. Puedes volver a intentarlo con tu dorsal.','error');});

iniciarTabla(b=>{
 input.removeAttribute('aria-invalid');
 document.getElementById('buscador').scrollIntoView({block:'start'});
 results.hidden=true;
 lookup(b,false);
});
