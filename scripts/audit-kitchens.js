'use strict';
const fs=require('node:fs'),path=require('node:path'),R=require('../src/kitchen-resolver');
const root=path.resolve(__dirname,'..'),base=path.join(root,'data/kitchens'),raw=JSON.parse(fs.readFileSync(path.join(root,'data/normalized/dataset.json'),'utf8')),registry=JSON.parse(fs.readFileSync(path.join(base,'registry.json'),'utf8')),result=R.resolve(raw,registry);
R.validatePreservation(raw,result.data);
const a=R.candidateAudit(raw,result);
const report={summary:result.summary,compared:a.compared,scored:a.scored,counts:a.counts,candidates:a.candidates,pending:a.pending,held:a.held};
function write(file,value){const tmp=file+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value)+'\n');fs.renameSync(tmp,file)}
if(process.argv.includes('--write-registry')){write(path.join(base,'registry.json.backup'),registry);write(path.join(base,'registry.json'),result.registry);write(path.join(base,'audit.json'),report)}
console.log(JSON.stringify({summary:result.summary,compared:a.compared,scored:a.scored,counts:a.counts,pending:a.pending.length},null,2));
