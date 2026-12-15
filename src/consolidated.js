'use strict';
const A=require('./analytics');
const {actionDate,br}=require('./action-date');
const months=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
const columns=[
 ['type','Modalidade',false,true],['date','Data de realização',false,true],['year','Ano',true,true],['month','Mês de início',false,true],['start','Data inicial',false,false],['end','Data final',false,false],['region','Escritório regional',false,true],['city','Município',false,true],['ug','Unidade gerenciadora (UG)',false,true],['kitchenRaw','Cozinha participante',false,true],['kitchenOriginal','Nome original da cozinha',false,false],['venue','Local de realização',false,true],['address','Endereço',false,false],['neighborhood','Bairro',false,false],['participants','Participantes',true,true],['countNature','Natureza da contagem',false,false],['sourceId','Nº original',false,false],['sourceFile','Arquivo de origem',false,false],['sourceSheet','Aba de origem',false,false],['sourceRow','Linha da planilha',true,false]
].map(([id,label,numeric,visible])=>({id,label,numeric,visible}));
const map=new Map(columns.map(c=>[c.id,c]));
function project(data,r,cityNames,regionNames){
 const date=actionDate(r);
 return {sourceId:r.sourceId??'',type:r.type==='seminario'?'Seminário':'Trilha',date:date.display,year:r.year,month:months[r.month-1],monthNumber:r.month,start:br(date.start),end:br(date.end),region:regionNames.get(r.region)||r.region,city:cityNames.get(r.city)||r.city,ug:r.ug||'Não informado',kitchenOriginal:r.kitchenRaw||'',kitchenRaw:r.kitchens.length?r.kitchens.map(k=>k.name).join('; '):r.kitchenRaw||'Não informado',venue:String(r.venue??'').trim()||(r.year===2024?(r.kitchens.length?r.kitchens.map(k=>k.name).join('; '):String(r.kitchenRaw??'').trim()):''),address:r.address||'',neighborhood:r.neighborhood||'',participants:r.participants,countNature:r.countNature||'',sourceFile:r.source?.file||'',sourceSheet:r.source?.sheet||'',sourceRow:r.source?.row??''};
}
const collator=new Intl.Collator('pt-BR',{numeric:true,sensitivity:'base'});
function select(data,f,p){
 const cityNames=new Map(data.cities.map(c=>[c.id,c.name])),regionNames=new Map(data.regions.map(c=>[c.id,c.name]));
 const search=A.fold(p.get('q')),sort=map.has(p.get('sort'))?p.get('sort'):'date',direction=p.get('dir')==='desc'?-1:1;
 const pairs=A.filter(data.records,f).map(r=>({r,row:project(data,r,cityNames,regionNames),dates:actionDate(r)})).filter(({row})=>!search||search.split(/\s+/).every(term=>A.fold(Object.values(row).join(' ')).includes(term)));
 pairs.sort((a,b)=>{const x=a.row,y=b.row;const dateKey=sort==='date'||sort==='start'?'start':sort==='end'?'end':null;const key=sort==='month'?'monthNumber':sort;let v;if(dateKey){const aa=a.dates[dateKey],bb=b.dates[dateKey];if(Boolean(aa)!==Boolean(bb))return aa?-1:1;v=collator.compare(aa||'',bb||'');if(!v&&sort==='date')v=collator.compare(a.dates.end||'',b.dates.end||'')}else v=typeof x[key]==='number'&&typeof y[key]==='number'?x[key]-y[key]:collator.compare(String(x[key]??''),String(y[key]??''));return direction*v||x.year-y.year||x.monthNumber-y.monthNumber||collator.compare(a.r.id,b.r.id)});
 return {rows:pairs.map(x=>x.row),summary:A.stats(pairs.map(x=>x.r)),columns:columns.map(c=>({...c,visible:c.id==='type'&&f.type!=='all'?false:c.visible}))};
}
function exportTable(result,p){
 const requested=p.getAll('column'),selected=requested.length?result.columns.filter(c=>requested.includes(c.id)):result.columns;
 if(!selected.length)throw Error('Selecione ao menos uma coluna válida');
 return [selected.map(c=>c.label),...result.rows.map(r=>selected.map(c=>r[c.id]??''))];
}
module.exports={columns,select,exportTable};
