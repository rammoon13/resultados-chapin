const ORIGEN='https://resultados-seritium-atletismo.formalabode256.chatgpt.site';
let lectura;
export function pedirNombres() {
 if(lectura)return lectura;
 lectura=new Promise(resolve=>{
  const marco=document.createElement('iframe');
  marco.hidden=true;marco.title='Nombres de los dorsales';marco.referrerPolicy='no-referrer';
  let listo=false;
  const terminar=(resultado)=>{
   if(listo)return;
   listo=true;clearTimeout(limite);window.removeEventListener('message',mensaje);marco.remove();resolve(resultado);
  };
  const mensaje=e=>{
   if(e.origin!==ORIGEN||e.source!==marco.contentWindow||e.data?.tipo!=='chapin-dorsales-v1'||!Array.isArray(e.data?.dorsales))return;
   const mapa=new Map();
   for(const r of e.data.dorsales){
    if(!/^\d{3}$/.test(r?.dorsal)||typeof r?.nombre!=='string'||!r.nombre||r.nombre.length>140||mapa.has(r.dorsal))return;
    mapa.set(r.dorsal,r.nombre);
   }
   if(mapa.size!==150)return;
   terminar(mapa);
  };
  const limite=setTimeout(()=>terminar(new Map()),4500);
  marco.addEventListener('error',()=>terminar(new Map()),{once:true});
  window.addEventListener('message',mensaje);
  marco.src=ORIGEN+'/datos-participantes.html?v=1';
  document.body.append(marco);
 });
 return lectura;
}
