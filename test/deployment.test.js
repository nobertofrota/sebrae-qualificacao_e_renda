'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {validateDataset}=require('../src/private-dataset');
const dataset=require('../data/normalized/dataset.json');
const analytics=require('../src/analytics');
test('base versionada é completa e contém os dados oficiais',()=>{
 validateDataset(dataset);
 const s=analytics.stats(dataset.records);
 assert.deepEqual([s.actions,s.participants,s.seminars,s.seminarParticipants,s.trails,s.trailParticipants,s.cities,s.regions],[1514,28001,773,14435,741,13566,170,12]);
 const expected={'seminario:2024':[63,1266],'seminario:2025':[427,8264],'seminario:2026':[283,4905],'trilha:2024':[52,795],'trilha:2025':[409,7664],'trilha:2026':[280,5107]};
 for(const [key,values] of Object.entries(expected)){
  const [type,year]=key.split(':');
  const rows=dataset.records.filter(r=>r.type===type&&r.year===Number(year));
  assert.deepEqual([rows.length,rows.reduce((n,r)=>n+r.participants,0)],values);
 }
 assert.ok(!dataset.records.some(r=>r.ugId==='#ref!'));
});
test('modo Vercel carrega todas as abas sem Blob ou senha',async()=>{
 process.env.VERCEL='1';
 delete process.env.DASHBOARD_PASSWORD;
 delete process.env.DATASET_BLOB_URL;
 delete process.env.BLOB_READ_WRITE_TOKEN;
 const server=require('../server');
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 try{
  const base='http://127.0.0.1:'+server.address().port;
  const get=async path=>{const r=await fetch(base+path);assert.equal(r.status,200,path);return r.json()};
  assert.equal((await get('/api/status')).ready,true);
  const overview=await get('/api/overview');
  assert.equal(overview.summary.actions,1514);
  assert.deepEqual(overview.executionSummary.map(g=>g.id),['seminario','trilha','mentoria','oportunidade','missao','feira']);
  const totals=Object.fromEntries(overview.executionSummary.map(g=>[g.id,g.rows.map(r=>r.total)]));
  assert.deepEqual(totals,{seminario:[773,14435],trilha:[741,13566],mentoria:[56000],oportunidade:[43,1397],missao:[73,3739],feira:[3,192,83377.25]});
  assert.deepEqual(overview.executionSummary.find(g=>g.id==='feira').rows[2].years,[null,16522,66855.25]);
  assert.deepEqual(overview.executionSummary.find(g=>g.id==='missao').rows[1].years,[2000,857,882]);
  for(const g of overview.executionSummary){assert.equal(g.rows[0].goal,overview.goals.find(x=>x.id===g.id).goal);assert.ok(g.rows.slice(1).every(r=>r.goal===undefined&&r.pct===undefined))}
  assert.equal(overview.complementary.opportunities.reduce((n,x)=>n+x.actions,0),43);
  assert.equal(overview.complementary.missions.reduce((n,x)=>n+x.actions,0),73);
  assert.equal(overview.complementary.fairs.length,3);
  const html=await fetch(base+'/');assert.equal(html.status,200);const markup=await html.text();
  for(const type of ['oportunidade','missao','feira'])assert.ok(markup.includes('data-tab="'+type+'"'));
  assert.equal((await fetch(base+'/complementary.js')).status,200);
  const mentorship=overview.goals.find(g=>g.id==='mentoria');
  assert.equal(mentorship.actual,56000);
  assert.equal(mentorship.balance,-720);
  assert.equal(mentorship.unallocated,6709);
  assert.deepEqual(mentorship.years,[360,30043,18888]);
  assert.equal(mentorship.pct,100*56000/55280);
  assert.ok(overview.notes.some(n=>n.includes('16 horas')));
  assert.ok(!overview.notes.some(n=>n.includes('pendente de validação')));
  for(const [name,size] of [['projeto.png',633615],['parceiros.png',227885]]){
   const response=await fetch(base+'/assets/institutional/'+name);
   assert.equal(response.status,200,name);
   assert.match(response.headers.get('content-type'),/^image\/png/);
   const bytes=Buffer.from(await response.arrayBuffer());
   assert.equal(bytes.length,size);
   assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  }
  for(const [type,actions,participants] of [['all',1514,28001],['seminario',773,14435],['trilha',741,13566]]){
   const d=await get('/api/dashboard?type='+type);
   assert.equal(d.summary.actions,actions);
   assert.equal(d.summary.participants,participants);
  }
 }finally{server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve))}
});
