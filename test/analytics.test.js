const test=require('node:test'),assert=require('node:assert/strict'),a=require('../src/analytics');
const base={year:2025,month:1,city:'a',region:'r',ugId:'u',ug:'UG',kitchens:[{id:'c1',name:'C1'},{id:'c2',name:'C2'}],participants:12};
const records=[{...base,id:'1',type:'seminario'},{...base,id:'2',type:'trilha',participants:8,month:2},{...base,id:'3',type:'trilha',city:'b',year:2026,kitchens:[],participants:10}];
const data={records,regions:[{id:'r',name:'Regional'}],cities:[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}],meta:{}};
test('ações e participantes sem duplicar por cozinha',()=>{assert.equal(a.stats(records).actions,3);assert.equal(a.stats(records).participants,30);assert.equal(a.filter(records,{kitchens:['c1','c2']}).length,2)});
test('combinação de filtros',()=>assert.equal(a.filter(records,{type:'trilha',years:[2025],months:[2],cities:['a']}).length,1));
test('intervalo mensal inclusivo',()=>assert.equal(a.filter(records,{from:'2025-02',to:'2026-01'}).length,2));
test('cobertura distinta e municípios sem registro',()=>{let d=a.dashboard(data,{});assert.equal(d.summary.cities,2);assert.deepEqual(d.continuity.city.none,['c']);assert.deepEqual(d.continuity.city.both,['a']);assert.equal(d.cities.find(x=>x.id==='c').actions,0)});
test('mesma base para gráfico e tabela',()=>{let f={type:'trilha'};assert.equal(a.dashboard(data,f).summary.participants,a.table(data,f,'city').reduce((s,x)=>s+x.participants,0))});
test('filtros inválidos',()=>assert.throws(()=>a.filters(new URLSearchParams('month=13'))));
test('baseline real quando fornecida',()=>{const fs=require('node:fs');const file='data/normalized/dataset.json';if(!fs.existsSync(file))return;let d=JSON.parse(fs.readFileSync(file));let s=a.stats(d.records);assert.equal(s.actions,1514);assert.equal(s.participants,28001);assert.equal(s.cities,170);assert.equal(s.seminars,773);assert.equal(s.trails,741)});

test('identificadores com vírgula permanecem íntegros',()=>assert.deepEqual(a.filters(new URLSearchParams('ug=instituto%2C+ceara')).ugs,['instituto, ceara']));
test('cozinha repetida no mesmo registro não duplica agrupamento',()=>{let r={...base,type:'seminario',kitchens:[{id:'a',name:'A'},{id:'a',name:'A'}]};assert.equal(a.group([r],'kitchen')[0].actions,1)});
