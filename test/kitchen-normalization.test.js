'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{normalizeKitchens}=require('../src/kitchen-normalization'),A=require('../src/analytics'),raw=require('../data/normalized/dataset.json');
test('normalize verified variants without changing records or annual totals',()=>{
 const d=normalizeKitchens(raw),before=A.stats(raw.records),after=A.stats(d.records);
 assert.equal(after.actions,1514);assert.equal(after.participants,28001);assert.equal(after.kitchens,738);
 assert.deepEqual({...before,kitchens:after.kitchens},after);
 assert.deepEqual(d.records.map(r=>[r.id,r.kitchenRaw,r.participants]),raw.records.map(r=>[r.id,r.kitchenRaw,r.participants]));
 assert.equal(d.meta.kitchenNormalization.mergedGroups,10);assert.equal(d.meta.kitchenNormalization.compoundRecords,47);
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
