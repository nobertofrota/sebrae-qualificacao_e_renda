'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),{buildExecutionSummary}=require('../src/execution-summary'),institution=require('../data/institutional.json');
test('institutional annual fallback, exact totals and no invented fair metrics',()=>{
 const rows=buildExecutionSummary(institution,institution.goals);
 assert.deepEqual(rows.map(g=>g.rows.map(r=>r.total)),[[773,14435],[741,13566],[43,1397],[73,3739],[3,192,83377.25]]);
 assert.equal(rows[4].rows[1].years[0],null);
 assert.equal(rows[4].rows[2].years[0],null);
});
test('analytical counts reflect active records without modifying institutional complementary indicators',()=>{
 const goals=institution.goals.map(g=>g.id==='seminario'?{...g,years:[0,1,0]}:g);
 const rows=buildExecutionSummary(institution,goals,[{type:'seminario',year:2025,participants:11}]);
 assert.deepEqual(rows[0].rows[0].years,[0,1,0]);assert.deepEqual(rows[0].rows[1].years,[0,11,0]);assert.equal(rows[0].rows[1].total,11);
 assert.deepEqual(rows[2].rows[1].years,[24,954,419]);
});
