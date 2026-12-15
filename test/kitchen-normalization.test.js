'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{normalizeKitchens}=require('../src/kitchen-normalization'),A=require('../src/analytics'),raw=require('../data/normalized/dataset.json');
test('normalize verified variants without changing records or annual totals',()=>{
 const d=normalizeKitchens(raw),before=A.stats(raw.records),after=A.stats(d.records);
 assert.equal(after.actions,1514);assert.equal(after.participants,28001);assert.equal(after.kitchens,687);
 assert.deepEqual({...before,kitchens:after.kitchens},after);
 assert.deepEqual(d.records.map(r=>[r.id,r.kitchenRaw,r.participants]),raw.records.map(r=>[r.id,r.kitchenRaw,r.participants]));
 assert.equal(d.meta.kitchenNormalization.mergedGroups,61);assert.equal(d.meta.kitchenNormalization.compoundRecords,47);
 for(const type of ['seminario','trilha']){const f=A.filters(new URLSearchParams({type}));assert.deepEqual(A.stats(A.filter(d.records,f)).actions,A.stats(A.filter(raw.records,f)).actions)}
});
test('verified aliases share identity for filtering, profile and continuity',()=>{
 const d=normalizeKitchens(raw),rows=d.records.filter(r=>r.city==='maracanau'&&/centro de (r?e?cuperação|rcuperação)/i.test(r.kitchenRaw)&&/amiga/i.test(r.kitchenRaw));
 assert.equal(rows.length,4);assert.equal(new Set(rows.flatMap(r=>r.kitchens.map(k=>k.id))).size,1);
 const id=rows[0].kitchens[0].id,f=A.filters(new URLSearchParams({kitchen:id})),dashboard=A.dashboard(d,f);
 assert.equal(dashboard.summary.actions,4);assert.equal(dashboard.summary.seminars,2);assert.equal(dashboard.summary.trails,2);assert.equal(dashboard.kitchens[0].actions,4);
});
test('no cross-city merging, no splitting compound labels, no accidental merging similar unverified names',()=>{
 const d=normalizeKitchens(raw),a=d.records.filter(r=>r.city==='barreira'&&/Localidade de Urua/i.test(r.kitchenRaw));
 assert.equal(new Set(a.flatMap(r=>r.kitchens.map(k=>k.id))).size,2);
 const base=raw.records[0],mk=(city,name)=>({...base,city,kitchens:[{id:city+'|'+name,name}],kitchenRaw:name});
 const sample=normalizeKitchens({...raw,records:[mk('a','Cozinha A / Cozinha B'),mk('a','Cozinha A'),mk('b','Cozinha A')]});
 assert.equal(A.stats(sample.records).kitchens,3);assert.ok(sample.records.every(r=>r.kitchens.length===1));
});

test('COMPASA aliases, original locations and exports remain consistent',()=>{
 const d=normalizeKitchens(raw),rs=d.records.filter(r=>r.city==='fortaleza'&&/compasa/i.test(r.kitchenRaw));
 assert.equal(rs.length,4);assert.equal(new Set(rs.flatMap(r=>r.kitchens.map(k=>k.id))).size,1);
 assert.equal(rs.reduce((s,r)=>s+r.participants,0),85);
 const id=rs[0].kitchens[0].id,f=A.filters(new URLSearchParams({kitchen:id})),stats=A.dashboard(d,f).summary;
 assert.equal(stats.actions,4);assert.equal(stats.seminars,2);assert.equal(stats.trails,2);
 const C=require('../src/consolidated'),p=new URLSearchParams({kitchen:id}),result=C.select(d,f,p);
 assert.equal(new Set(result.rows.map(r=>r.kitchenRaw)).size,1);assert.equal(result.rows.length,4);
 assert.ok(result.rows.some(r=>r.venue==='Rua Guaíra 1464 - Bom Jardim'));
 assert.ok(result.rows.every(r=>r.kitchenRaw==='Conselho Comunitário do Parque Santo Amaro - COMPASA'));
});
test('groups with different addresses or multiple kitchens are not collapsed by name similarity alone',()=>{
 const d=normalizeKitchens(raw),rs=d.records.filter(r=>r.city==='fortaleza'&&/Anjos Solidários/i.test(r.kitchenRaw));
 assert.equal(new Set(rs.flatMap(r=>r.kitchens.map(k=>k.id))).size,2);
 const org=d.records.filter(r=>r.city==='pacatuba'&&/orgulho/i.test(r.kitchenRaw));
 assert.ok(new Set(org.flatMap(r=>r.kitchens.map(k=>k.id))).size>=3);
});

test('four user-approved identities are unified with history and activities preserved',()=>{
 const d=normalizeKitchens(raw),D=require('../data/kitchens/decisions.json'),{key}=require('../src/kitchen-match');
 for(const a of D.approvals){const names=[a.name,...a.variants].map(key);const rs=d.records.filter(r=>r.city===a.city&&r.kitchenSourceLinks.some(k=>names.includes(key(k.name))));assert.ok(rs.length>=2);assert.equal(new Set(rs.flatMap(r=>r.kitchens.map(k=>k.id))).size,1);assert.ok(rs.every(r=>r.kitchens[0].name===a.name))}
});
test('registry resolution is idempotent and preserves all historical fields',()=>{
 const R=require('../src/kitchen-resolver'),registry=require('../data/kitchens/registry.json'),a=R.resolve(raw,registry),b=R.resolve(a.data,a.registry);
 assert.deepEqual(a.data.records,b.data.records);assert.equal(R.validatePreservation(raw,a.data),true);
 assert.equal(a.summary.recordOverrides,7);
 assert.equal(a.summary.originalGroups,748);
});
