'use strict';
const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const distinct=a=>[...new Set(a.filter(Boolean))];
const monthNames=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const kinds=['seminario','trilha'];
function list(p,key){const v=p.getAll(key)||[];return (['year','month'].includes(key)?v.flatMap(s=>s.split(',')):v).filter(Boolean)}
function filters(p){const type=p.get('type')||'all';if(!['all',...kinds].includes(type))throw Error('Tipo inválido');
  const f={type,years:list(p,'year').map(Number),months:list(p,'month').map(Number),regions:list(p,'region'),cities:list(p,'city'),ugs:list(p,'ug'),kitchens:list(p,'kitchen'),from:p.get('from')||'',to:p.get('to')||'',search:fold(p.get('search'))};
  if(f.years.some(y=>!Number.isInteger(y)||y<1900||y>2100)||f.months.some(m=>!Number.isInteger(m)||m<1||m>12)||[f.from,f.to].some(x=>x&&!/^\d{4}-(0[1-9]|1[0-2])$/.test(x))||f.from&&f.to&&f.from>f.to)throw Error('Período inválido');return f}
const includes=(arr,x)=>!arr.length||arr.includes(x);
function filter(records,f={},omit=''){return records.filter(r=>{
  const period=r.year+'-'+String(r.month).padStart(2,'0');
  return (!f.type||f.type==='all'||r.type===f.type)&&
    (omit==='year'||includes(f.years||[],r.year))&&(omit==='month'||includes(f.months||[],r.month))&&(!f.from||period>=f.from)&&(!f.to||period<=f.to)&&
    (omit==='region'||includes(f.regions||[],r.region))&&(omit==='city'||includes(f.cities||[],r.city))&&(omit==='ug'||includes(f.ugs||[],r.ugId||'__missing'))&&
    (omit==='kitchen'||!(f.kitchens||[]).length||(r.kitchens.length?r.kitchens.some(k=>f.kitchens.includes(k.id)):f.kitchens.includes('__missing')))&&
    (!f.search||fold([r.id,r.ug,r.kitchenRaw,...r.kitchens.map(k=>k.name),r.city,r.venue,r.address].join(' ')).includes(f.search))
})}
function stats(rows){const s=rows.filter(r=>r.type==='seminario'),t=rows.filter(r=>r.type==='trilha');const sum=a=>a.reduce((n,r)=>n+r.participants,0);return {actions:rows.length,participants:sum(rows),seminars:s.length,seminarParticipants:sum(s),trails:t.length,trailParticipants:sum(t),cities:distinct(rows.map(r=>r.city)).length,regions:distinct(rows.map(r=>r.region)).length,ugs:distinct(rows.map(r=>r.ugId)).length,kitchens:distinct(rows.flatMap(r=>r.kitchens.map(k=>k.id))).length,average:rows.length?sum(rows)/rows.length:null}}
function group(rows,key,catalog=[]){const groups=new Map(catalog.map(x=>[x.id,{id:x.id,name:x.name,region:x.region,rows:[]}]));
 for(const r of rows){let entries=key==='kitchen'?(r.kitchens.length?r.kitchens:[{id:'__missing',name:'Não informado'}]):[{id:key==='ug'?r.ugId||'__missing':key==='year'?String(r.year):key==='month'?r.year+'-'+String(r.month).padStart(2,'0'):r[key],name:key==='ug'?r.ug||'Não informado':undefined}];
  for(const x of new Map(entries.map(x=>[x.id,x])).values()){if(!groups.has(x.id))groups.set(x.id,{id:x.id,name:x.name||x.id,rows:[]});groups.get(x.id).rows.push(r)}}
 return [...groups.values()].map(({rows,...g})=>({...g,...stats(rows)})).sort((a,b)=>b.actions-a.actions||String(a.name).localeCompare(String(b.name),'pt-BR'))}
function facets(data,f){const fields=[['year','years'],['month','months'],['region','regions'],['city','cities'],['ug','ugs'],['kitchen','kitchens']];let out={};for(const [key,name] of fields){const rs=filter(data.records,f,key);let opts=group(rs,key,key==='region'?data.regions:key==='city'?data.cities:[]).filter(g=>g.actions>0);if(key==='month')opts=[...new Set(rs.map(r=>r.month))].sort((a,b)=>a-b).map(m=>({id:String(m),name:monthNames[m-1]}));if(key==='year')opts.sort((a,b)=>a.id.localeCompare(b.id));else if(key!=='month')opts.sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));out[name]=opts.map(({id,name})=>({id,name}))}return out}
function continuity(rows,key='city',catalog=[]){const a=new Set(rows.filter(r=>r.type==='seminario').flatMap(r=>key==='kitchen'?r.kitchens.map(k=>k.id):[key==='ug'?r.ugId:r.city]).filter(Boolean));const b=new Set(rows.filter(r=>r.type==='trilha').flatMap(r=>key==='kitchen'?r.kitchens.map(k=>k.id):[key==='ug'?r.ugId:r.city]).filter(Boolean));return {both:[...a].filter(x=>b.has(x)),onlySeminars:[...a].filter(x=>!b.has(x)),onlyTrails:[...b].filter(x=>!a.has(x)),none:catalog.filter(x=>!a.has(x.id)&&!b.has(x.id)).map(x=>x.id)}}
function dashboard(data,f){const rows=filter(data.records,f),summary=stats(rows);const regions=group(rows,'region',data.regions),cities=group(rows,'city',data.cities);
 const timeline=group(rows,'month').sort((a,b)=>a.id.localeCompare(b.id));const annual=group(rows,'year').sort((a,b)=>a.id.localeCompare(b.id));
 const heat=regions.map(r=>({id:r.id,name:r.name,months:group(rows.filter(x=>x.region===r.id),'month')}));
 let covered=new Set();const coverage=timeline.map(x=>{rows.filter(r=>r.year+'-'+String(r.month).padStart(2,'0')===x.id).forEach(r=>covered.add(r.city));return {id:x.id,cities:covered.size}});
 return {summary,regions,cities,annual,timeline,heat,coverage,ugs:group(rows,'ug'),kitchens:group(rows,'kitchen'),continuity:{city:continuity(rows,'city',data.cities),ug:continuity(rows,'ug'),kitchen:continuity(rows,'kitchen')},facets:facets(data,f),meta:data.meta}}
function table(data,f,by='region'){const rows=filter(data.records,f);if(by==='action')return rows.slice().sort((a,b)=>a.year-b.year||a.month-b.month||a.id.localeCompare(b.id));if(!['region','city','ug','kitchen','year','month'].includes(by))throw Error('Agrupamento inválido');return group(rows,by,by==='region'?data.regions:by==='city'?data.cities:[]).filter(x=>x.actions)}
module.exports={filter,filters,stats,group,dashboard,table,facets,continuity,fold};
