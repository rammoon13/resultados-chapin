export const PRUEBAS={
 '60':{nombre:'60 metros',tipo:'tiempo'},
 '600':{nombre:'600 metros',tipo:'tiempo'},
 'longitud':{nombre:'Salto de longitud',tipo:'distancia'},
 'triple':{nombre:'Triple salto',tipo:'distancia'},
 'altura':{nombre:'Salto de altura',tipo:'distancia'},
 'peso':{nombre:'Lanzamiento de peso',tipo:'distancia'},
 'relevo':{nombre:'Relevo mixto',tipo:'tiempo'}
};
export const FASES={serie:'Serie',semifinal:'Semifinal',final:'Final',unica:'Prueba única'};
export const ESTADOS={valido:'Válido',nulo:'Nulo',pendiente:'Pendiente',no_presentado:'No presentado',descalificado:'Descalificado',no_terminado:'No terminado'};
const integer=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max;
export function normalizarDorsal(s) {
  const b=String(s).trim();
  return /^\d{1,3}$/.test(b)&&+b>0?b.padStart(3,'0'):null;
}
export function evaluar(registro) {
 const validos=registro.intentos.filter(x=>x.estado==='valido');
 if(validos.length) {
  const valores=validos.map(x=>x.valor);
  return {valor:PRUEBAS[registro.prueba].tipo==='tiempo'?Math.min(...valores):Math.max(...valores),estado:'valido'};
 }
 if(registro.intentos.some(x=>x.estado==='pendiente'))return {valor:null,estado:'pendiente'};
 for(const estado of ['descalificado','no_terminado','no_presentado'])if(registro.intentos.some(x=>x.estado===estado))return {valor:null,estado};
 return {valor:null,estado:'nulo'};
}
export const medal = puesto => ({1:'oro',2:'plata',3:'bronce'}[puesto]??null);
export function formato(valor,tipo) {
 if(tipo==='distancia')return (valor/100).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' m';
 const cs=valor%100,seg=Math.floor(valor/100)%60,min=Math.floor(valor/6000);
 return min?min+':'+String(seg).padStart(2,'0')+','+String(cs).padStart(2,'0'):seg+','+String(cs).padStart(2,'0')+' s';
}
export function validarFicha(f,b) {
 if(!f||f.schema!==1||f.dorsal!==b||!Array.isArray(f.marcas)||!f.marcas.length)throw Error('Ficha inválida');
 for(const m of f.marcas){
  if(!Object.hasOwn(PRUEBAS,m.prueba)||!Object.hasOwn(FASES,m.fase)||!Array.isArray(m.intentos)||!m.intentos.length||!(m.puesto===null||integer(m.puesto,1,999))||('sinMarcaRegistrada' in m&&typeof m.sinMarcaRegistrada!=='boolean'))throw Error('Prueba inválida');
  for(const a of m.intentos){
   if(!integer(a.numero,1,50)||!Object.hasOwn(ESTADOS,a.estado)||!(a.estado==='valido'?integer(a.valor,1,9999999):a.valor===null))throw Error('Marca inválida');
  }
 }
 return f;
}
export const DEMO={schema:1,dorsal:'123',marcas:[
 {prueba:'60',fase:'final',puesto:null,intentos:[{numero:1,estado:'valido',valor:932}]},
 {prueba:'triple',fase:'unica',puesto:null,intentos:[{numero:1,estado:'nulo',valor:null},{numero:2,estado:'valido',valor:512},{numero:3,estado:'valido',valor:535}]},
 {prueba:'relevo',fase:'final',puesto:null,intentos:[{numero:1,estado:'valido',valor:6235}]}
]};
