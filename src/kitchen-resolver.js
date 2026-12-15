'use strict';
const M=require('./kitchen-match');
const {key,plain,unique,features,compound}=M;
const lookup=(city,name)=>city+'|'+key(name);
const clean=v=>String(v??'').replace(/\p{Cf}/gu,'').replace(/\s+/g,' ').trim();
const links=r=>r.kitchenSourceLinks||r.kitchens||[];
const canonicalName=r=>(r.kitchens||[]).map(k=>k.name).join('; ')||r.kitchenRaw||'';
function fingerprint(r){return [r.city,r.kitchenRaw,r.venue,r.address,r.ug].map(key).join('|')}
function originalGroups(data){
 const groups=new Map();for(const r of data.records)for(const k of links(r)){
  const id=lookup(r.city,k.name);
  if(!groups.has(id))groups.set(id,{key:id,city:r.city,name:clean(k.name),names:[],rows:[],addresses:[],ugs:[],venues:[],regions:[]});
  const g=groups.get(id);g.names.push(k.name);g.rows.push(r);g.addresses.push(r.address);g.ugs.push(r.ug);g.venues.push(r.venue);g.regions.push(r.region);
 }
 for(const g of groups.values())for(const field of ['names','addresses','ugs','venues','regions'])g[field]=unique(g[field]);
 return [...groups.values()];
}
function initialRegistry(data,decisions){
 const groups=originalGroups(data),keys=new Map(),entities=new Map(),overrides={};
 function get(city,name,reason,confidence='alta'){
  const id=lookup(city,name);if(!entities.has(id))entities.set(id,{id,name,city,lookupKeys:[],aliases:[],confidence,namingBasis:'Nome representativo da matriz; não verificado em cadastro oficial.',evidence:[reason]});return entities.get(id);
 }
 for(const a of decisions.aliases){const e=get(a.city,a.name,a.reason);for(const n of [a.name,...a.variants]){const k=lookup(a.city,n),prior=keys.get(k);if(prior&&prior!==e.id)throw Error('Alias conflitante: '+k);keys.set(k,e.id);e.lookupKeys.push(k);e.aliases.push(n)}}
 for(const o of decisions.overrides){const r=data.records.find(x=>x.id===o.recordId);if(!r||fingerprint(r)!==fingerprint({city:o.city,kitchenRaw:o.original,venue:o.venue,address:o.address,ug:o.ug}))throw Error('Exceção incompatível: '+o.recordId);const id=keys.get(lookup(o.city,o.name))||get(o.city,o.name,o.reason).id;const e=entities.get(id);if(!e.evidence.includes(o.reason))e.evidence.push(o.reason);overrides[o.recordId]={fingerprint:fingerprint(r),id,reason:o.reason};}
 // Index all original aliases except a label used only as a record-specific placeholder.
 for(const g of groups){
  const ordinary=g.rows.filter(r=>!overrides[r.id]);
  if(!ordinary.length)continue;
  const id=keys.get(g.key)||g.key;let e=entities.get(id);
  if(!e){const name=g.names.find(n=>n!==n.toUpperCase())||g.name;e={id,name,city:g.city,lookupKeys:[],aliases:[],confidence:'observada',namingBasis:'Nome representativo registrado; sem prova cadastral externa.',evidence:['Identidade textual dentro do município; não certifica cozinha individual.']};entities.set(id,e)}
  keys.set(g.key,id);e.lookupKeys.push(g.key);e.aliases.push(...g.names);
 }
 for(const e of entities.values()){e.lookupKeys=unique(e.lookupKeys);e.aliases=unique(e.aliases);if(e.lookupKeys.length>1)e.confidence='alta';}
 return {version:3,entities:[...entities.values()],overrides,held:decisions.held||[]};
}
function resolve(data,registry,{allowNewMatch=true}={}){
 const entities=new Map(),index=new Map(),overrides=registry.overrides||{},pending=[],assignments=[];
 for(const src of registry.entities){
  const e={...src,lookupKeys:unique(src.lookupKeys||[]),aliases:unique(src.aliases||[]),evidence:[...(src.evidence||[])],history:{ugs:[],addresses:[],venues:[],regions:[],recordIds:[]},records:[]};
  // Keep historical context for future import matching, without mutating the committed registry.
  e.priorHistory=src.history||{};entities.set(e.id,e);
  for(const k of e.lookupKeys){if(index.has(k)&&index.get(k)!==e.id)throw Error('Alias ambíguo no cadastro: '+k);index.set(k,e.id)}
 }
 const groups=originalGroups(data);
 const groupMap=new Map(groups.map(g=>[g.key,g]));
 const originalIds=new Set(data.records.flatMap(r=>links(r).map(k=>k.id)));
 // Resolve new names as a group, independent of row order.
 for(const g of groups.slice().sort((a,b)=>a.key.localeCompare(b.key))){
  if(index.has(g.key)||g.rows.every(r=>overrides[r.id]?.fingerprint===fingerprint(r)))continue;
  const matches=[];
  if(allowNewMatch)for(const e of entities.values()){
   if(e.city!==g.city||e.id===g.key)continue;
   const h=e.priorHistory||{},known={city:e.city,name:e.name,addresses:unique([...(h.addresses||[]),...(e.history.addresses||[])]),ugs:h.ugs||[],venues:h.venues||[]};
   const f=features(g,known);if(f.confidence==='alta'||f.confidence==='media')matches.push({id:e.id,name:e.name,...f});
  }
  const high=matches.filter(x=>x.confidence==='alta');
  // A strong unique match is allowed only with no competing medium/high identity.
  if(high.length===1&&matches.length===1){
   const e=entities.get(high[0].id);index.set(g.key,e.id);e.lookupKeys.push(g.key);e.aliases=unique([...e.aliases,...g.names]);e.evidence.push('Nova grafia vinculada: '+g.name+' — '+high[0].reason);e.confidence='alta';
  }else{
   const id=g.key;let e=entities.get(id);
   if(!e){e={id,name:g.names.find(n=>n!==n.toUpperCase())||g.name,city:g.city,lookupKeys:[g.key],aliases:g.names,confidence:'provisoria',namingBasis:'Nome da fonte; identidade provisória até revisão.',evidence:['Novo nome sem correspondência única suficientemente forte.'],history:{ugs:[],addresses:[],venues:[],regions:[],recordIds:[]},records:[],priorHistory:{}};entities.set(id,e)}
   index.set(g.key,id);pending.push({city:g.city,name:g.name,id,candidates:matches,reason:matches.length?'Correspondência ambígua; não consolidada.':'Novo nome; cadastro provisório para revisão.'});
  }
 }
 let changed=0;
 const records=data.records.map(r=>{
  const originals=links(r),ov=overrides[r.id],valid=ov&&ov.fingerprint===fingerprint(r)&&entities.has(ov.id);
  if(ov&&!valid)pending.push({city:r.city,name:r.kitchenRaw,recordId:r.id,reason:'Exceção não aplicada: contexto de origem mudou.'});
  const mapped=[];
  for(const k of originals){
   const originalKey=lookup(r.city,k.name),id=valid?ov.id:index.get(originalKey);
   if(!id||!entities.has(id))throw Error('Cozinha sem identidade: '+r.id);
   const e=entities.get(id),reason=valid?ov.reason:originalKey===id?'Chave textual municipal / nome cadastrado.':'Alias aprovado ou equivalência textual normalizada.';
   const row={recordId:r.id,city:r.city,region:r.region,year:r.year,type:r.type,original:k.name,rawId:k.id,canonicalId:id,canonicalName:e.name,confidence:valid?'alta':e.confidence,reason,ug:r.ug,address:r.address,venue:r.venue,source:r.source,participants:r.participants};
   assignments.push(row);e.records.push(row);e.aliases=unique([...e.aliases,k.name]);for(const [field,value] of [['ugs',r.ug],['addresses',r.address],['venues',r.venue],['regions',r.region],['recordIds',r.id]])if(value&&!e.history[field].includes(value))e.history[field].push(value);
   mapped.push({id,name:e.name});
  }
  if(mapped.some((k,i)=>k.name!==originals[i]?.name||k.id!==originals[i]?.id))changed++;
  return {...r,kitchenSourceLinks:originals.map(k=>({...k})),kitchens:[...new Map(mapped.map(k=>[k.id,k])).values()]};
 });
 const active=[...entities.values()].filter(e=>e.records.length);
 const entitiesOut=[...entities.values()].map(e=>{const {records,priorHistory,...rest}=e;const history={};for(const k of Object.keys(e.history))history[k]=unique([...(priorHistory[k]||[]),...e.history[k]]);return {...rest,history,kind:compound(e.name)?'agrupamento':'identificacao',records:records.map(r=>r.recordId),aliases:unique(e.aliases),lookupKeys:unique(e.lookupKeys)}});
 const confirmed=active.filter(e=>new Set(e.records.map(r=>r.rawId)).size>1);
 const totals=rs=>({actions:rs.length,participants:rs.reduce((s,r)=>s+r.participants,0),kitchens:new Set(rs.flatMap(r=>r.kitchens.map(k=>k.id))).size});
 const byType={};for(const type of ['all','seminario','trilha']){const raw=data.records.filter(r=>type==='all'||r.type===type).map(r=>({...r,kitchens:links(r)})),now=records.filter(r=>type==='all'||r.type===type);byType[type]={before:totals(raw),after:totals(now)}}
 const summary={version:3,records:records.length,originalGroups:originalIds.size,normalizedGroups:active.length,mergedGroups:originalIds.size-active.length,duplicateClusters:confirmed.length,changedRecords:changed,compoundRecords:records.filter(r=>String(r.kitchenRaw??'').includes('/')).length,compoundGroups:active.filter(e=>compound(e.name)).length,missingRecords:records.filter(r=>!r.kitchens.length).length,recordOverrides:assignments.filter(a=>overrides[a.recordId]?.fingerprint===fingerprint(data.records.find(r=>r.id===a.recordId))).length,byType,pendingNew:pending.length,method:'Cadastro canônico versionado; aliases verificados e exceções por registro; novos vínculos automáticos somente com evidências fortes e sem concorrência. Nomes agrupados não são desmembrados.'};
 return {data:{...data,records,meta:{...data.meta,kitchenNormalization:summary}},registry:{...registry,entities:entitiesOut},assignments,pending,summary,groups:groupMap};
}
function candidateAudit(data,result){
 const groups=[...result.groups.values()],assigned=new Map();for(const a of result.assignments){const k=lookup(a.city,a.original);if(!assigned.has(k))assigned.set(k,new Set());assigned.get(k).add(a.canonicalId)}
 const rows=[];let compared=0,scored=0;
 for(let i=0;i<groups.length;i++)for(let j=i+1;j<groups.length;j++){
  const a=groups[i],b=groups[j];compared++;
  // Across municipalities: block on exact distinctive names or specific address; never auto-merge.
  if(a.city!==b.city&&plain(a.name)!==plain(b.name)&&!a.addresses.some(v=>b.addresses.some(w=>M.strongAddress(v,w))))continue;
  scored++;const idsA=[...(assigned.get(a.key)||[])],idsB=[...(assigned.get(b.key)||[])],same=idsA.length===1&&idsB.length===1&&idsA[0]===idsB[0];
  const f=features(a,b);if(!same&&!f.confidence&&a.city!==b.city&&plain(a.name)===plain(b.name)){f.confidence='baixa';f.reason='Nome igual em municípios distintos; não consolidar.'}
  if(!same&&!f.confidence)continue;
  rows.push({cityA:a.city,cityB:b.city,nameA:a.name,nameB:b.name,idsA,idsB,confidence:same?'alta':f.confidence==='alta'?'media':f.confidence,status:same?'consolidada':f.confidence==='baixa'?'nao_consolidar':'pendente',reason:same?'Identidade canônica comum, ver cadastro e evidências.':f.reason,lev:f.lev,jw:f.jw,jaccard:f.jaccard,contain:f.contain,sameAddress:f.sameAddress,sameUG:f.sameUG,sameVenue:f.sameVenue,common:f.common,sig:f.sig,addressesA:a.addresses,addressesB:b.addresses,recordsA:a.rows.map(r=>r.id),recordsB:b.rows.map(r=>r.id)});
 }
 return {compared,scored,candidates:rows,counts:rows.reduce((n,x)=>(n[x.status]=(n[x.status]||0)+1,n),{}),pending:result.pending,held:result.registry.held||[]};
}
function validatePreservation(before,after){
 if(before.records.length!==after.records.length)throw Error('Número de ações alterado');
 for(let i=0;i<before.records.length;i++){const a=before.records[i],b=after.records[i];const {kitchens:ka,kitchenSourceLinks:la,...ra}=a,{kitchens:kb,kitchenSourceLinks:lb,...rb}=b;if(JSON.stringify(ra)!==JSON.stringify(rb))throw Error('Registro histórico alterado: '+a.id);if(ka.length&&!kb.length)throw Error('Vínculo perdido: '+a.id)}
 return true;
}
module.exports={initialRegistry,resolve,candidateAudit,validatePreservation,canonicalName,fingerprint};
