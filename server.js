'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const A=require('./src/analytics');
const {buildExecutionSummary}=require('./src/execution-summary');
const C=require('./src/consolidated');
const {workbook}=require('./src/xlsx');
const {validateDataset}=require('./src/private-dataset');
const K=require('./src/kitchen-resolver');
const kitchenRegistry=require('./data/kitchens/registry.json');
let kitchenAudit=null;
function normalizeKitchens(data){const result=K.resolve(data,kitchenRegistry);K.validatePreservation(data,result.data);kitchenAudit=result;return result.data}
const root=__dirname,raw=path.join(root,'data/raw'),dataset=path.join(root,'data/normalized/dataset.json'),audit=path.join(root,'data/audit/last-import.json'),pub=path.join(root,'public');
const institution=require('./data/institutional.json');
const entrepreneurialIntention=require('./data/entrepreneurial-intention.json');
const host=process.env.HOST||'127.0.0.1',password=process.env.DASHBOARD_PASSWORD||'',user=process.env.DASHBOARD_USER||'sebrae';
const python=process.env.PYTHON||'python3';
const cloud=Boolean(process.env.VERCEL);
let current=null,signature='',importError='',lastCheck=0,mapCache=null;
function load(){if(fs.existsSync(dataset)){current=normalizeKitchens(validateDataset(JSON.parse(fs.readFileSync(path.join(__dirname,'data/normalized/dataset.json'),'utf8'))));importError=''}}
function version(){if(!fs.existsSync(raw))return '';return fs.readdirSync(raw).filter(x=>x.endsWith('.xlsx')).sort().map(x=>{const s=fs.statSync(path.join(raw,x));return x+':'+s.size+':'+s.mtimeMs}).join('|')}
function refresh(force=false){if(!force&&Date.now()-lastCheck<1500)return;lastCheck=Date.now();
 try{const sig=version();if(!force&&sig===signature)return;signature=sig;
  if(sig){const out=spawnSync(python,[path.join(root,'scripts/import-data.py')],{encoding:'utf8',timeout:30000});if(out.status!==0){importError='Importação não publicada. Verifique data/audit/last-import.json e os arquivos de origem.';console.error(out.stderr||out.error);return}load();importError=''}else if(!current)importError='Copie as cinco fontes para data/raw e execute npm run import.';
 }catch(e){importError='Falha ao verificar a base. A última versão válida foi mantida.';console.error(e.message)}}
// A base versionada integra o deploy; a Vercel não executa importação ou grava arquivos.
if(cloud){
 try{current=normalizeKitchens(validateDataset(require('./data/normalized/dataset.json')));importError=''}
 catch(e){importError=e.code==='MODULE_NOT_FOUND'?'Base de dados não incluída no deploy.':'Base de dados inválida.';console.error('[dataset]',e.message)}
}else{load();refresh(true)}

const eq=(a,b)=>{const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&crypto.timingSafeEqual(x,y)};
function auth(req,res){if(!password)return true;const got=req.headers.authorization||'';if(eq(got,'Basic '+Buffer.from(user+':'+password).toString('base64')))return true;res.writeHead(401,{'WWW-Authenticate':'Basic realm="Painel Sebrae", charset="UTF-8"','Cache-Control':'no-store'});res.end('Autenticação necessária.');return false}
function send(res,status,body,type='application/json; charset=utf-8',headers={}){res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff',...headers});res.end(body)}
const json=(res,status,body)=>send(res,status,JSON.stringify(body));
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const csv=v=>'"'+String(typeof v==='string'&&/^[\s]*[=+@-]/.test(v)?"'"+v:v??'').replace(/"/g,'""')+'"';
const cityName=(d,k)=>d.cities.find(x=>x.id===k)?.name||k;
const regionName=(d,k)=>d.regions.find(x=>x.id===k)?.name||k;
function sortRows(rows,key,dir){const allowed=['name','actions','participants','seminars','seminarParticipants','trails','trailParticipants','average','year','month','type','city','region','ug','id'];if(!allowed.includes(key))return rows;return rows.slice().sort((a,b)=>{let x=a[key],y=b[key];let c=typeof x==='number'&&typeof y==='number'?x-y:String(x??'').localeCompare(String(y??''),'pt-BR',{numeric:true});return dir==='asc'?c:-c})}
function tabular(d,rows,by){
 if(by==='action')return [['ID','Modalidade','Ano','Mês','Regional','Município','UG','Cozinhas','Período original','Data inicial','Data final','Local','Endereço','Bairro','Participantes','Natureza','Arquivo','Aba','Linha'],...rows.map(r=>[r.id,r.type==='seminario'?'Seminário':'Trilha',r.year,r.month,regionName(d,r.region),cityName(d,r.city),r.ug,K.canonicalName(r),r.period,r.start,r.end,r.venue,r.address,r.neighborhood,r.participants,r.countNature,r.source.file,r.source.sheet,r.source.row])];
 return [['Agrupamento','Regional','Ações','Participações','Seminários','Part. seminários','Trilhas','Part. trilhas','Média'],...rows.map(r=>[r.name,r.region?regionName(d,r.region):'',r.actions,r.participants,r.seminars,r.seminarParticipants,r.trails,r.trailParticipants,r.average==null?'':Math.round(r.average*100)/100])]
}
function report(d,f,rows,by,prepared,summary){const t=prepared||tabular(d,rows,by),s=summary||A.stats(A.filter(d.records,f));return '<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Relatório de resultados</title><style>body{font:12px system-ui;color:#19324d;margin:28px}h1{color:#0066b3}table{border-collapse:collapse;width:100%;font-size:9px}th,td{border:1px solid #dfe7ee;padding:5px;overflow-wrap:anywhere}th{background:#e3edf6}tr{break-inside:avoid}thead{display:table-header-group}@page{size:A4 landscape;margin:10mm}@media print{button{display:none}body{margin:0}}</style><h1>+ Qualificação e Renda — Sebrae</h1><h2>Relatório do recorte selecionado</h2><p>'+esc(s.actions)+' ações | '+esc(s.participants)+' participações | '+esc(s.cities)+' municípios</p><p>Filtros: '+esc(JSON.stringify(f))+'</p><p>Participações não representam pessoas distintas. Agrupamentos por cozinha podem se sobrepor.</p><button onclick="window.print()">Imprimir / Salvar como PDF</button><table><thead><tr>'+t[0].map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+t.slice(1).map(r=>'<tr>'+r.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></html>'}
async function geographic(){if(mapCache)return mapCache;
 const local=path.join(raw,'ceara.geojson');let geo,names;
 const named=path.join(raw,'ibge-municipios.json');
 const get=async url=>{const r=await fetch(url,{signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('IBGE indisponível');return r.json()};
 geo=fs.existsSync(local)?JSON.parse(fs.readFileSync(local,'utf8')):await get('https://servicodados.ibge.gov.br/api/v3/malhas/estados/23?formato=application%2Fvnd.geo%2Bjson&intrarregiao=municipio&qualidade=minima');
 names=fs.existsSync(named)?JSON.parse(fs.readFileSync(named,'utf8')):await get('https://servicodados.ibge.gov.br/api/v1/localidades/estados/23/municipios');
 const ids=new Map(names.map(x=>[String(x.id),A.fold(x.nome)]));
 const features=geo.features?.map(x=>({type:'Feature',properties:{city:ids.get(String(x.properties?.codarea??x.id)),code:String(x.properties?.codarea??x.id)},geometry:x.geometry})).filter(x=>x.properties.city&&['Polygon','MultiPolygon'].includes(x.geometry?.type));
 if(features?.length!==184)throw Error('Malha não contém os 184 municípios identificados');
 mapCache={type:'FeatureCollection',features};return mapCache
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{
 if(!auth(req,res))return;
 try{const u=new URL(req.url,'http://localhost'),p=u.searchParams;if(req.method!=='GET')return json(res,405,{error:'Método não permitido'});
 if(u.pathname.startsWith('/api/')){
  if(!cloud)refresh();
  if(u.pathname==='/api/status')return json(res,200,{ready:!!current,warning:importError,meta:current?.meta||null});
  if(u.pathname==='/api/map'){try{return json(res,200,await geographic())}catch(e){return json(res,503,{error:'Malha geográfica indisponível. Use a distribuição territorial.'})}}
  if(u.pathname==='/api/entrepreneurial-intention')return json(res,200,entrepreneurialIntention);
  if(u.pathname==='/api/overview'){
   const s=current?A.stats(current.records):null;const goals=institution.goals.map(g=>{let years=g.years;if(current&&['seminario','trilha'].includes(g.id))years=[2024,2025,2026].map(y=>current.records.filter(r=>r.type===g.id&&r.year===y).length);const annualTotal=years.reduce((a,b)=>a+b,0),actual=g.id==='mentoria'&&Number.isFinite(g.actual)?g.actual:annualTotal;return {...g,years,actual,unallocated:actual-annualTotal,pct:100*actual/g.goal,balance:g.goal-actual}});
   return json(res,200,{...institution,goals,executionSummary:buildExecutionSummary(institution,goals,current?.records),summary:s,coverage:current?A.group(current.records,'city',current.cities):[],warning:current&&importError?'A última base validada está sendo exibida.':''});
  }
  if(!current)return json(res,503,{error:'Os dados analíticos ainda não estão disponíveis.',code:'DATASET_UNAVAILABLE'});
  const d=current,f=A.filters(p);
  if(u.pathname==='/api/dashboard')return json(res,200,{...A.dashboard(d,f),warning:importError?'A última base validada está sendo exibida.':''});
  if(u.pathname==='/api/filters')return json(res,200,A.facets(d,f));
  if(u.pathname==='/api/regions'||u.pathname==='/api/municipalities')return json(res,200,A.group(A.filter(d.records,f),u.pathname.endsWith('regions')?'region':'city',u.pathname.endsWith('regions')?d.regions:d.cities));
  if(u.pathname==='/api/kitchen-audit'){
   const a=K.candidateAudit(d,kitchenAudit);
   return json(res,200,{summary:kitchenAudit.summary,compared:a.compared,scored:a.scored,counts:a.counts,candidates:a.candidates,pending:a.pending,held:a.held,registry:kitchenAudit.registry,assignments:kitchenAudit.assignments});
  }
  if(u.pathname==='/api/kitchen-audit/export'){
   const kind=p.get('kind')||'assignments';
   let table;
   if(kind==='candidates'){const a=K.candidateAudit(d,kitchenAudit);table=[['Município A','Nome A','Município B','Nome B','Confiança','Situação','Justificativa','Levenshtein','Jaro-Winkler','Tokens','Endereço específico coincidente'],...a.candidates.map(x=>[x.cityA,x.nameA,x.cityB,x.nameB,x.confidence,x.status,x.reason,x.lev,x.jw,x.jaccard,x.sameAddress?'Sim':'Não'])]}
   else if(kind==='registry'){table=[['ID canônico','Nome padronizado','Município','Confiança','Nomes alternativos','UGs históricas','Endereços','Locais','Registros','Evidências'],...kitchenAudit.registry.entities.filter(e=>e.records.length).map(e=>[e.id,e.name,e.city,e.confidence,e.aliases.join(' | '),e.history.ugs.join(' | '),e.history.addresses.join(' | '),e.history.venues.join(' | '),e.records.join(' | '),e.evidence.join(' | ')])]}
   else if(kind==='assignments'){table=[['Ação','Município','Ano','Modalidade','Nome original','ID original','ID canônico','Nome padronizado','Confiança','Justificativa','UG','Endereço','Local','Participantes','Arquivo','Aba','Linha'],...kitchenAudit.assignments.map(x=>[x.recordId,x.city,x.year,x.type,x.original,x.rawId,x.canonicalId,x.canonicalName,x.confidence,x.reason,x.ug,x.address,x.venue,x.participants,x.source?.file,x.source?.sheet,x.source?.row])]}
   else throw Error('Tipo de auditoria inválido');
   return send(res,200,workbook(table),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',{'Content-Disposition':'attachment; filename="auditoria-cozinhas-'+kind+'.xlsx"'});
  }
  if(u.pathname==='/api/data-quality')return json(res,200,{warning:importError,meta:d.meta,audit:fs.existsSync(audit)?JSON.parse(fs.readFileSync(audit,'utf8')):null});
  if(u.pathname==='/api/profile'){
   const by=p.get('by')||'city',id=p.get('id');const names={region:'regions',city:'cities',ug:'ugs',kitchen:'kitchens'};
   if(!names[by]||!id)throw Error('Perfil inválido');let ff={...f,[names[by]]:[id]};
   let result=A.dashboard(d,ff);return json(res,200,{...result,profile:{by,id,name:by==='city'?cityName(d,id):by==='region'?regionName(d,id):A.group(A.filter(d.records,ff),by).find(x=>x.id===id)?.name||id},actions:A.table(d,ff,'action')});
  }
  if(u.pathname==='/api/compare'){
   const base={...f,years:[],months:[],from:'',to:''};
   const parse=key=>{let from=p.get(key+'From'),to=p.get(key+'To');if(!from||!to||!(/^\d{4}-(0[1-9]|1[0-2])$/).test(from)||!(/^\d{4}-(0[1-9]|1[0-2])$/).test(to)||from>to)throw Error('Intervalo de comparação inválido');return {...base,from,to}};
   const a=A.stats(A.filter(d.records,parse('a'))),b=A.stats(A.filter(d.records,parse('b')));return json(res,200,{a,b,delta:{actions:b.actions-a.actions,participants:b.participants-a.participants,cities:b.cities-a.cities},percent:{actions:a.actions?(b.actions-a.actions)/a.actions*100:null,participants:a.participants?(b.participants-a.participants)/a.participants*100:null}});
  }
  if(u.pathname==='/api/consolidated'||u.pathname==='/api/consolidated/export'){
   const result=C.select(d,f,p);
   if(u.pathname==='/api/consolidated')return json(res,200,result);
   const format=p.get('format')||'csv',table=C.exportTable(result,p),filename='relacao-consolidada-'+f.type;
   if(format==='pdf')return send(res,200,report(d,f,[],'action',table,result.summary),'text/html; charset=utf-8');
   if(format==='xlsx')return send(res,200,workbook(table),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',{'Content-Disposition':'attachment; filename="'+filename+'.xlsx"'});
   if(format==='csv')return send(res,200,'\uFEFF'+table.map(r=>r.map(csv).join(';')).join('\r\n'),'text/csv; charset=utf-8',{'Content-Disposition':'attachment; filename="'+filename+'.csv"'});
   throw Error('Formato inválido');
  }
  if(['/api/actions','/api/table','/api/export','/api/export.csv'].includes(u.pathname)){
   const by=p.get('by')||(u.pathname==='/api/actions'?'action':'region');let rows=A.table(d,f,by);
   const q=A.fold(p.get('q'));if(q)rows=rows.filter(r=>A.fold([r.name,r.id,r.ug,r.city,r.kitchenRaw,K.canonicalName(r),r.venue,r.address].join(' ')).includes(q));
   rows=sortRows(rows,p.get('sort'),p.get('dir'));
   if(u.pathname==='/api/table'||u.pathname==='/api/actions'){const size=Math.max(10,Math.min(100,Number(p.get('size'))||25)),page=Math.max(1,Number(p.get('page'))||1);return json(res,200,{rows:rows.slice((page-1)*size,page*size),total:rows.length,page,size,summary:A.stats(A.filter(d.records,f))})}
   const format=p.get('format')||'csv',table=tabular(d,rows,by);
   if(format==='pdf')return send(res,200,report(d,f,rows,by),'text/html; charset=utf-8');
   if(format==='xlsx')return send(res,200,workbook(table),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',{'Content-Disposition':'attachment; filename="qualificacao-renda.xlsx"'});
   if(format!=='csv')throw Error('Formato inválido');return send(res,200,'\uFEFF'+table.map(r=>r.map(csv).join(';')).join('\r\n'),'text/csv; charset=utf-8',{'Content-Disposition':'attachment; filename="qualificacao-renda.csv"'})
  }
  return json(res,404,{error:'Endpoint inexistente'});
 }
 // Caminhos explícitos para incluir as imagens no tracing da função Node da Vercel.
 if(u.pathname==='/assets/institutional/projeto.png')return send(res,200,fs.readFileSync(path.join(__dirname,'public/assets/institutional/projeto.png')),'image/png');
 if(u.pathname==='/assets/institutional/parceiros.png')return send(res,200,fs.readFileSync(path.join(__dirname,'public/assets/institutional/parceiros.png')),'image/png');
 const requested=u.pathname==='/'?'index.html':decodeURIComponent(u.pathname.slice(1));const target=path.resolve(pub,requested);
 if(!target.startsWith(pub+path.sep)||!mime[path.extname(target)]||requested.split('/').some(s=>s.startsWith('.')))return send(res,404,'Não encontrado','text/plain');
 fs.readFile(target,(e,b)=>e?send(res,404,'Não encontrado','text/plain'):send(res,200,b,mime[path.extname(target)]));
 }catch(e){json(res,400,{error:e.message})}
});
if(require.main===module){if(!['127.0.0.1','localhost','::1'].includes(host)&&!password){console.error('Defina DASHBOARD_PASSWORD para publicar fora do localhost.');process.exit(1)}server.listen(Number(process.env.PORT)||3000,host,()=>console.log('Painel disponível em http://'+host+':'+(process.env.PORT||3000)))}
module.exports=server;
