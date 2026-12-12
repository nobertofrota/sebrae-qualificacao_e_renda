'use strict';
function validateDataset(d){
 if(!d||!Array.isArray(d.records)||!Array.isArray(d.cities)||!Array.isArray(d.regions)||!d.meta)throw Error('Base normalizada inválida');
 const cities=new Map(d.cities.map(c=>[c.id,c.region])),regions=new Set(d.regions.map(r=>r.id)),ids=new Set();
 if(cities.size!==184||regions.size!==12||d.cities.length!==184||d.regions.length!==12||[...cities.values()].some(r=>!regions.has(r)))throw Error('Cadastro territorial inválido');
 for(const r of d.records){if(!r.id||ids.has(r.id)||!['seminario','trilha'].includes(r.type)||!Number.isInteger(r.year)||!Number.isInteger(r.month)||r.month<1||r.month>12||!Number.isInteger(r.participants)||r.participants<0||!cities.has(r.city)||cities.get(r.city)!==r.region||!Array.isArray(r.kitchens))throw Error('Registro analítico inválido');ids.add(r.id)}
 return d;
}
function privateBlobUrl(value){
 const u=new URL(value);
 if(u.protocol!=='https:'||!u.hostname.endsWith('.private.blob.vercel-storage.com')||u.username||u.password||u.port||u.hash)throw Error('DATASET_BLOB_URL deve apontar para um Blob privado da Vercel');
 return u.href;
}
async function fetchDataset(url,token,fetcher=fetch){
 if(!token)throw Error('BLOB_READ_WRITE_TOKEN ausente');
 const response=await fetcher(privateBlobUrl(url),{headers:{Authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
 if(!response.ok)throw Error('Falha ao carregar Blob privado: HTTP '+response.status);
 return validateDataset(await response.json());
}
module.exports={validateDataset,privateBlobUrl,fetchDataset};
