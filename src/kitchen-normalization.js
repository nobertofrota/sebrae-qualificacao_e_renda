'use strict';
// A identidade é municipal. Pontuação editorial e diferenças de acentuação
// não criam uma nova entidade. Não separam-se nomes compostos por barras.
function key(value){return String(value??'').normalize('NFKD').replace(/\p{M}|\p{Cf}/gu,'').toLowerCase().replace(/[.,\-–—]/g,' ').replace(/\s*\/\s*/g,' / ').replace(/\s+/g,' ').trim()}
const aliases=[
 ['caucaia','Associação Educacional para Crianças, Adolescentes e Idosos - AECADI',['Associação Educacional Para Crianças, Adolecentes E Idosos - AECAD','Associação Educacional para Crianças Adolecentes e Idosos - AECADI']],
 ['caucaia','Comunidade Terapêutica Atos',['Comunidade Teraputica Atos']],
 ['fortaleza','Associação de Moradores do Conjunto São Cristovão',['Associação Dos Moradores Do Conjunto São Cristovão']],
 ['maracanau','Centro de Recuperação Mão Amiga',['Centro de rcuperação Mão Amiga']],
 ['ipaporanga','Sindicato dos Trabalhadores Rurais Agricultores e Agricultoras Familiares de Ipaporanga',['Sindicato Dos Trabalhadores Rurais Agricultores e Agricultoras Familiares De Ipaporanga-CE']]
];
const explicit=new Map();for(const [city,name,variants] of aliases)for(const v of [name,...variants])explicit.set(city+'|'+key(v),{id:city+'|'+key(name),name});
function normalizeKitchens(data){
 const catalog=new Map(),oldIds=new Set(),slashRecords=data.records.filter(r=>String(r.kitchenRaw??'').includes('/')).length;
 const clean=v=>String(v??'').replace(/\p{Cf}/gu,'').replace(/\s+/g,' ').trim();
 function resolve(r,k){const name=clean(k.name),id=r.city+'|'+key(name);return explicit.get(id)||{id,name}}
 // Escolha uma grafia estável por entidade, independente de filtros.
 for(const r of data.records)for(const k of r.kitchens){
  oldIds.add(k.id);const n=resolve(r,k),current=catalog.get(n.id);
  if(!current||current===current.toUpperCase()&&n.name!==n.name.toUpperCase())catalog.set(n.id,n.name);
 }
 const records=data.records.map(r=>({...r,kitchens:[...new Map(r.kitchens.map(k=>{const n=resolve(r,k);return [n.id,{id:n.id,name:catalog.get(n.id)}]})).values()]}));
 return {...data,records,meta:{...data.meta,kitchenNormalization:{version:1,originalGroups:oldIds.size,normalizedGroups:catalog.size,mergedGroups:oldIds.size-catalog.size,compoundRecords:slashRecords,method:'Município + nome normalizado, variantes verificadas nas matrizes. Agrupamentos com barras preservados; participações não rateadas.'}}};
}
module.exports={normalizeKitchens,key};
