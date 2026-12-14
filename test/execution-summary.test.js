'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{buildExecutionSummary}=require('../src/execution-summary'),institution=require('../data/institutional.json');
test('institutional annual fallback, exact totals and no invented fair metrics',()=>{
 const rows=buildExecutionSummary(institution,institution.goals);
 assert.deepEqual(rows.map(g=>g.rows.map(r=>r.total)),[[773,14435],[741,13566],[56000],[43,1397],[73,3739],[3,192,83377.25]]);
 assert.equal(rows[5].rows[1].years[0],null);
 assert.equal(rows[5].rows[2].years[0],null);
});
test('analytical counts reflect active records without modifying institutional complementary indicators',()=>{
 const goals=institution.goals.map(g=>g.id==='seminario'?{...g,years:[0,1,0]}:g);
 const rows=buildExecutionSummary(institution,goals,[{type:'seminario',year:2025,participants:11}]);
 assert.deepEqual(rows[0].rows[0].years,[0,1,0]);assert.deepEqual(rows[0].rows[1].years,[0,11,0]);assert.equal(rows[0].rows[1].total,11);
 assert.deepEqual(rows[3].rows[1].years,[24,954,419]);
});
test('goals and percentages only apply to actions and hours, preserving accumulated mentorship hours',()=>{
 const groups=buildExecutionSummary(institution,institution.goals);
 for(const g of groups){const goal=institution.goals.find(x=>x.id===g.id);assert.equal(g.rows[0].goal,goal.goal);assert.equal(g.rows[0].pct,100*g.rows[0].total/goal.goal);for(const r of g.rows.slice(1)){assert.equal(r.goal,undefined);assert.equal(r.pct,undefined)}}
 const m=groups.find(g=>g.id==='mentoria').rows[0];assert.equal(m.unit,'hours');assert.equal(m.total,56000);assert.deepEqual(m.years,[360,30043,18888]);
});
