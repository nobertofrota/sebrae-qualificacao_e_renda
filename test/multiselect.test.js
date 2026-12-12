const test=require('node:test'),assert=require('node:assert/strict'),m=require('../public/multiselect');
const options=[{id:'1',name:'São Gonçalo'},{id:'2',name:'Fortaleza'},{id:'3',name:'Caucaia'}];
test('search ignores accents and case',()=>assert.deepEqual(m.search(options,'SAO').map(x=>x.id),['1']));
test('summary compacts long selections',()=>{assert.equal(m.summarize(options,[],'Todos'),'Todos');assert.equal(m.summarize(options,['1'],'Todos'),'São Gonçalo');assert.equal(m.summarize(options,['1','2'],'Todos'),'2 selecionados')});
test('visible selection preserves other choices',()=>{assert.deepEqual(m.toggleVisible(['3'],options.slice(0,2)),['3','1','2']);assert.deepEqual(m.toggleVisible(['3','1','2'],options.slice(0,2)),['3'])});
test('selection order is irrelevant',()=>assert.ok(m.same(['1','2'],['2','1'])));
test('markup escapes input and labels',()=>assert.ok(m.MultiSelect.markup('ug','UG',[{id:'1',name:'<img>'}],['1'],'Todas').includes('&lt;img&gt;')));
