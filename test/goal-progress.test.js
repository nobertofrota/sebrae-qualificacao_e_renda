const test=require('node:test'),assert=require('node:assert/strict'),{progress}=require('../public/goal-progress');
test('superação preserva percentual real e excedente',()=>{const p=progress(714,773);assert.equal(p.status,'Meta superada');assert.equal(p.delta,59);assert.equal(p.width,100);assert.ok(p.pct>108&&p.pct<109)});
test('100% exatos não significam superação',()=>{assert.equal(progress(3,3).status,'Meta atingida');assert.equal(progress(3,3).delta,0)});
test('metas próximas e parciais usam diferenças nas unidades originais',()=>{const a=progress(75,73),b=progress(55280,49291);assert.equal(a.tone,'near');assert.equal(a.delta,-2);assert.equal(b.tone,'pending');assert.equal(b.delta,-5989);assert.equal(progress(100,79).tone,'low')});
test('zero e meta inválida',()=>{assert.equal(progress(10,0).width,0);assert.equal(progress(0,1).valid,false);assert.equal(progress(10,-1).valid,false)});
