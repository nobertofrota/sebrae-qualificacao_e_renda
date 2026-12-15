'use strict';
const $=s=>document.querySelector(s),main=$('#main'),modal=$('#modal'),fmt=n=>n==null?'—':Number(n).toLocaleString('pt-BR',{maximumFractionDigits:1});
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const en=v=>esc(encodeURIComponent(String(v??''))),de=v=>decodeURIComponent(v||'');
const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const months=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
const titles={overview:'Visão geral',all:'Todos',seminario:'Seminários de Sensibilização',trilha:'Trilhas Quero Empreender',oportunidade:'Seminários de Oportunidades',missao:'Missões Regionais',feira:'Feiras de Oportunidades',intencao:'Intenção Empreendedora'};
const state={tab:'overview',mode:'total',years:[],months:[],regions:[],cities:[],ugs:[],kitchens:[],from:'2024-01',to:'2026-12',metric:'actions',mapMetric:'coverage',group:'region',q:'',page:1,size:25,sort:'actions',dir:'desc',stage:0,continuity:'city',compare:{aFrom:'2025-01',aTo:'2025-12',bFrom:'2026-01',bTo:'2026-12'},profile:null};
let serial=0,tableSerial=0,data=null,overview=null,geoPromise=null,profileData=null,tableData=null,compareData=null;
const fieldNames={years:'Ano',months:'Mês',regions:'Escritório regional',cities:'Município',ugs:'Unidade gerenciadora',kitchens:'Cozinha'};
const paramsNames={years:'year',months:'month',regions:'region',cities:'city',ugs:'ug',kitchens:'kitchen'};
const palette=['#91bc51','#548dc5','#c6a321','#526670','#d74949','#0066b3'];
async function api(path,params){const url=path+(params?'?'+params.toString():'');const r=await fetch(url,{headers:{Accept:'application/json'}});let body;try{body=await r.json()}catch{throw Error('Resposta indisponível.')}if(!r.ok)throw Error(body.error||'Falha ao carregar dados');return body}
function query(extra={}){const p=new URLSearchParams();p.set('type',state.tab==='overview'?'all':state.tab);
 for(const [k,n] of Object.entries(paramsNames))if(k!=='years'||state.mode==='specific')for(const x of state[k])p.append(n,x);
 if(state.mode==='range'){p.set('from',state.from);p.set('to',state.to)}
 for(const [k,v] of Object.entries(extra))if(v!==undefined&&v!==null&&v!=='')p.set(k,v);return p}
function tabQuery(extra={}){return query({by:state.group,q:state.q,page:state.page,size:state.size,sort:state.sort,dir:state.dir,...extra})}
function reset(){Object.assign(state,{mode:'total',years:[],months:[],regions:[],cities:[],ugs:[],kitchens:[],from:'2024-01',to:'2026-12',page:1,q:'',profile:null});profileData=null}
function navigate(tab){if(!titles[tab])tab='overview';state.tab=tab;state.page=1;state.profile=null;profileData=null;location.hash=tab;refresh()}
function renderTabs(){for(const b of document.querySelectorAll('#tabs button')){const active=b.dataset.tab===state.tab;b.classList.toggle('active',active);b.setAttribute('aria-current',active?'page':'false')}}
const panel=(title,body,sub='',extra='')=>'<section class="panel '+extra+'"><div class="section-heading"><div><h2>'+esc(title)+'</h2>'+(sub?'<p class="data-label">'+esc(sub)+'</p>':'')+'</div></div>'+body+'</section>';
const kpi=(label,value,note='',cls='',suffix='')=>'<div class="kpi '+cls+'"><span>'+esc(label)+'</span><strong>'+esc(fmt(value)+suffix)+'</strong><small>'+esc(note)+'</small></div>';
const note=s=>s?'<div class="notice">'+esc(s)+'</div>':'';
const btn=(text,action,value='',cls='secondary')=>'<button type="button" class="'+cls+'" data-action="'+action+'" data-value="'+en(value)+'">'+esc(text)+'</button>';
function metricControl(name='metric',options=[['actions','Ações'],['participants','Participações']]){return '<div class="metric-switch">'+options.map(([v,l])=>btn(l,name,v,'seg '+(state[name]===v?'active':''))).join('')+'</div>'}
function legend(){return '<div class="legend">'+(state.tab!=='trilha'?'<span><b style="background:var(--blue)"></b>Seminários</span>':'')+(state.tab!=='seminario'?'<span><b style="background:var(--trail)"></b>Trilhas</span>':'')+'</div>'}
function values(r){return state.metric==='participants'?[r.seminarParticipants||0,r.trailParticipants||0]:[r.seminars||0,r.trails||0]}
function bars(rows,dimension,limit=Infinity){
 const metricValue=r=>values(r).reduce((x,y)=>x+y,0);const filtered=rows.filter(r=>r.actions&&(dimension!=='kitchen'||r.id!=='__missing')).slice().sort((a,b)=>metricValue(b)-metricValue(a)||(dimension==='kitchen'?(state.metric==='participants'?b.actions-a.actions:b.participants-a.participants):0)||String(a.name).localeCompare(String(b.name),'pt-BR')||String(a.id).localeCompare(String(b.id),'pt-BR')).slice(0,limit);
 if(!filtered.length)return '<p class="empty">Nenhuma ação no recorte.</p>';
 const max=Math.max(1,...filtered.map(r=>values(r).reduce((x,y)=>x+y,0)));
 return '<div class="bar-list">'+filtered.map(r=>{let [s,t]=values(r);return '<button type="button" class="bar-row" data-action="drill" data-dimension="'+dimension+'" data-value="'+en(r.id)+'" title="'+esc(r.name+': '+fmt(s+t))+'"><div class="bar-label"><span>'+esc(r.name)+'</span><strong>'+fmt(s+t)+'</strong></div><div class="track"><i style="width:'+100*s/max+'%"></i><i class="t" style="width:'+100*t/max+'%"></i></div></button>'}).join('')+'</div>'+legend()
}
function chart(rows,kind='bar',dimension='year'){
 if(!rows.length)return '<p class="empty">Nenhum registro no período.</p>';
 const w=760,h=250,l=48,r=18,top=16,b=42,iw=w-l-r,ih=h-top-b,max=Math.max(1,...rows.map(o=>values(o).reduce((a,b)=>a+b,0)));
 const x=i=>l+(i+.5)*iw/rows.length,y=v=>top+ih-v*ih/max;
 const tick=Array.from({length:5},(_,i)=>max*i/4).map(v=>'<line x1="'+l+'" y1="'+y(v)+'" x2="'+(w-r)+'" y2="'+y(v)+'"/><text x="'+(l-7)+'" y="'+(y(v)+3)+'" text-anchor="end">'+fmt(Math.round(v))+'</text>').join('');
 const marks=rows.map((o,i)=>{let [a,bv]=values(o),cx=x(i),bw=Math.min(62,iw/rows.length*.54),label=dimension==='year'?o.id:months[Number(o.id.slice(5))-1]+'/'+o.id.slice(2,4);
 let labelSvg=i%Math.max(1,Math.ceil(rows.length/12))===0?'<text x="'+cx+'" y="'+(h-15)+'" text-anchor="middle">'+esc(label)+'</text>':'';
 let attrs=' tabindex="0" role="button" data-action="drill" data-dimension="'+dimension+'" data-value="'+en(o.id)+'" aria-label="'+esc(label+', '+fmt(a+bv))+'"';
 if(kind==='line')return '<g'+attrs+'><title>'+esc(label+': '+fmt(a)+' seminários / '+fmt(bv)+' trilhas')+'</title><circle cx="'+cx+'" cy="'+y(a)+'" r="4" fill="#0066b3"/><circle cx="'+cx+'" cy="'+y(bv)+'" r="4" fill="#2b967b"/><rect x="'+(cx-iw/rows.length/2)+'" y="'+top+'" width="'+iw/rows.length+'" height="'+ih+'" fill="transparent"/>'+labelSvg+'</g>';
 return '<g'+attrs+'><title>'+esc(label+': '+fmt(a+bv))+'</title><rect x="'+(cx-bw/2)+'" y="'+y(a)+'" width="'+bw+'" height="'+(a*ih/max)+'" rx="2" fill="#0066b3"/><rect x="'+(cx-bw/2)+'" y="'+y(a+bv)+'" width="'+bw+'" height="'+(bv*ih/max)+'" rx="2" fill="#2b967b"/>'+labelSvg+'</g>'
 }).join('');
 const lines=kind==='line'?[0,1].map(j=>'<polyline fill="none" stroke="'+(j?'#2b967b':'#0066b3')+'" stroke-width="2.5" points="'+rows.map((o,i)=>x(i)+','+y(values(o)[j])).join(' ')+'"/>').join(''):'';
 return '<svg class="chart" viewBox="0 0 '+w+' '+h+'" role="img" aria-label="Série temporal">'+tick+lines+marks+'</svg>'+legend()
}
function coverageChart(rows){
 const c=CoverageAnalytics.analyze(rows),points=c.points,period=CoverageAnalytics.periodLabel;
 const mini=(label,value,note)=>'<div class="coverage-kpi"><small>'+esc(label)+'</small><strong>'+esc(value)+'</strong><span>'+esc(note)+'</span></div>';
 const summary='<div class="coverage-summary">'+mini('Municípios atendidos',fmt(c.cities),'de '+c.total+' municípios')+mini('Cobertura do Ceará',fmt(c.pct)+'%','no recorte atual')+mini(c.year?'Novos em '+c.year:'Novos municípios','+'+fmt(c.yearGain),'primeiro registro no recorte')+'</div>';
 const insights='<div class="coverage-insights">'+
  '<div><small>Maior expansão mensal</small><strong>'+(c.peak?esc(period(c.peak.id))+' · +'+fmt(c.peak.newCities):'—')+'</strong></div>'+
  '<div><small>Marco de 50% do estado</small><strong>'+(c.halfway?esc(period(c.halfway.id)):'Não atingido no recorte')+'</strong></div>'+
  '<div><small>Municípios sem ação no recorte</small><strong>'+fmt(c.remaining)+'</strong></div></div>';
 if(!points.length)return summary+'<div class="coverage-plot empty">Nenhuma ação no recorte selecionado.</div>'+insights+'<p class="muted coverage-note">Municípios distintos acumulados no recorte; a cobertura usa os 184 municípios do Ceará como referência.</p>';
 const w=650,h=315,l=44,r=38,t=25,b=42,m=c.total;
 const first=CoverageAnalytics.monthIndex(points[0].id),last=CoverageAnalytics.monthIndex(points.at(-1).id);
 const x=i=>last===first?(l+w-r)/2:l+(CoverageAnalytics.monthIndex(points[i].id)-first)*(w-l-r)/(last-first);
 const y=v=>t+(h-t-b)*(1-v/m),baseline=y(0);
 const line=points.map((p,i)=>x(i)+','+y(p.cities)).join(' ');
 const area='M '+x(0)+' '+baseline+' L '+points.map((p,i)=>x(i)+' '+y(p.cities)).join(' L ')+' L '+x(points.length-1)+' '+baseline+' Z';
 const ticks=[0,46,92,138,184].map(v=>'<line x1="'+l+'" y1="'+y(v)+'" x2="'+(w-r)+'" y2="'+y(v)+'"/><text x="'+(l-8)+'" y="'+(y(v)+4)+'" text-anchor="end">'+v+'</text>').join('');
 const labels=CoverageAnalytics.axisIndices(points).map(i=>'<text x="'+x(i)+'" y="'+(h-16)+'" text-anchor="'+(points.length===1?'middle':i===0?'start':i===points.length-1?'end':'middle')+'">'+esc(period(points[i].id))+'</text>').join('');
 const marks=points.map((p,i)=>'<g class="coverage-point" tabindex="0" role="img" data-coverage-index="'+i+'" aria-label="'+esc(period(p.id)+': '+p.cities+' municípios acumulados, '+p.newCities+' novos')+'"><circle cx="'+x(i)+'" cy="'+y(p.cities)+'" r="12" fill="transparent"/><circle class="coverage-dot" cx="'+x(i)+'" cy="'+y(p.cities)+'" r="'+(i===points.length-1?5:3)+'" fill="#0066b3" stroke="white" stroke-width="1.5"/></g>').join('');
 const end=points.at(-1),endX=x(points.length-1),endY=y(end.cities);
 const plot='<div class="coverage-plot"><svg class="chart coverage-svg" viewBox="0 0 '+w+' '+h+'" role="group" aria-label="Evolução da cobertura territorial acumulada">'+ticks+'<path d="'+area+'" fill="#0066b3" fill-opacity=".09"/><polyline fill="none" stroke="#0066b3" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" points="'+line+'"/>'+labels+marks+'<text class="coverage-end-label" x="'+endX+'" y="'+(endY-11)+'" text-anchor="middle">'+fmt(end.cities)+'</text></svg></div>';
 return summary+plot+insights+'<p class="muted coverage-note">Municípios distintos acumulados no recorte. Novos = primeiro registro no período filtrado, não necessariamente a primeira ação histórica.</p>'
}
function bindCoverageTooltip(rows){
 const c=CoverageAnalytics.analyze(rows),tip=$('#tooltip');if(!tip)return;
 for(const target of document.querySelectorAll('.coverage-point')){
  const show=(x,y)=>{const p=c.points[Number(target.dataset.coverageIndex)];if(!p)return;tip.className='map-tooltip';tip.innerHTML='<strong>'+esc(CoverageAnalytics.periodLabel(p.id))+'</strong><div class="map-tooltip-values"><div><span>Municípios acumulados</span><b>'+fmt(p.cities)+'</b></div><div><span>Novos no mês</span><b>+'+fmt(p.newCities)+'</b></div><div><span>Cobertura do Ceará</span><b>'+fmt(p.pct)+'%</b></div></div>';tip.hidden=false;placeMapTooltip(x,y)};
  target.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')show(e.clientX,e.clientY)});
  target.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')placeMapTooltip(e.clientX,e.clientY)});
  target.addEventListener('pointerleave',hideMapTooltip);
  target.addEventListener('focus',()=>{const r=target.getBoundingClientRect();show(r.left+r.width/2,r.top+r.height/2)});
  target.addEventListener('blur',hideMapTooltip);
 }
}
function tableHTML(headers,rows,foot=''){
 const numeric=headers.map((h,i)=>{const cells=rows.map(row=>row[i]).filter(v=>v!==null&&v!==undefined&&v!=='');return cells.length>0&&cells.every(v=>typeof v==='number'||(typeof v==='string'&&/^[+-]?\d+(?:[.,]\d+)*\s*%$/.test(v.trim())))});
 return '<div class="table-scroll"><table><thead><tr>'+headers.map((h,i)=>'<th scope="col"'+(numeric[i]?' class="num"':'')+'>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>'<td'+(numeric[i]?' class="num"':'')+'>'+esc(typeof v==='number'?fmt(v):v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody>'+foot+'</table></div>'
}
function goalsView(goals){
 return '<div class="goal-list">'+goals.map(g=>{
  const p=GoalProgress.progress(g.goal,g.actual),unit=g.unit==='horas'?' h':' ações';
  const percentage=p.valid?(p.pct>100&&Number(fmt(p.pct).replace(/\./g,'').replace(',','.'))===100?p.pct.toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:3}):fmt(p.pct))+'%':'—';
  const difference=!p.valid?'':p.delta>0?'+'+fmt(p.delta)+unit+' acima da meta':p.delta<0?'Faltam '+fmt(-p.delta)+unit:'Meta cumprida integralmente';
  return '<article class="goal-item goal-'+p.tone+'"><div class="goal-head"><h3>'+esc(g.name)+'</h3><strong class="goal-percent">'+esc(percentage)+'</strong></div>'+
  '<div class="goal-figures"><span><b>'+esc(fmt(g.actual))+'</b> <span class="goal-unit">'+esc(g.unit==='horas'?'h':g.unit)+'</span> realizadas</span><span>Meta: <b>'+esc(fmt(g.goal))+'</b></span></div>'+
  '<div class="goal-bar" role="progressbar" aria-label="'+esc(g.name)+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+p.width+'" aria-valuetext="'+esc(percentage+' · '+p.status)+'"><span style="width:'+p.width+'%"></span></div>'+
  '<div class="goal-foot"><span class="goal-status"><i aria-hidden="true"></i>'+esc(p.status)+'</span><span class="goal-difference">'+esc(difference)+'</span></div></article>'
 }).join('')+'</div><p class="muted goal-caption">Barras limitadas a 100% da meta; percentuais e excedentes mostram a execução real. Status baseado na meta total pactuada, não no cronograma mensal.</p>'
}
function executionSummaryView(groups){
 const currency=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const format=(v,unit)=>v==null?'—':unit==='BRL'?currency.format(v):fmt(v)+(unit==='hours'?' h':'');
 const body=groups.map(group=>'<tbody>'+group.rows.map((r,i)=>'<tr class="'+(i===0?'execution-primary':'execution-detail')+'">'+(i===0?'<th class="execution-group" scope="rowgroup" rowspan="'+group.rows.length+'">'+esc(group.name)+'</th>':'')+'<th scope="row" class="execution-indicator">'+esc(r.label)+'</th><td class="num execution-goal">'+esc(format(r.goal,r.unit))+'</td>'+r.years.map(v=>'<td class="num">'+esc(format(v,r.unit))+'</td>').join('')+'<td class="num execution-total">'+esc(format(r.total,r.unit))+'</td><td class="num execution-pct '+(r.pct==null?'execution-na':r.pct>=100?'execution-met':'')+'">'+esc(r.pct==null?'—':fmt(r.pct)+'%')+'</td></tr>').join('')+'</tbody>').join('');
 return '<div class="table-scroll execution-scroll" role="region" aria-label="Metas e execução de 2024 a 2026" tabindex="0"><table class="execution-table"><thead><tr><th scope="col">Ação</th><th scope="col">Indicador</th><th class="num" scope="col">Meta</th><th class="num" scope="col">2024</th><th class="num" scope="col">2025</th><th class="num" scope="col">2026</th><th class="num execution-total" scope="col">Acumulado<br><small>2024–2026</small></th><th class="num" scope="col">Execução</th></tr></thead>'+body+'</table></div><p class="muted execution-note">— indica ausência de meta ou indicador não aplicável. Participantes, expositores e volume de negócios não possuem metas pactuadas.</p>';
}
function overviewView(){
 const o=overview,s=o.summary;const active=o.stages[state.stage],g=o.goals.find(x=>x.id===active.metric);
 main.innerHTML=(s?note(o.warning):'')+'<section class="panel intro"><div><p class="eyebrow">INCLUSÃO PRODUTIVA E SOCIAL</p><h2>Sobre o projeto</h2><p>'+esc(o.origin)+'</p><p>'+esc(o.purpose)+'</p>'+btn('Explorar resultados','navigate','all','primary')+'</div><img class="brand-photo" src="/assets/institutional/projeto.png" alt="Projeto + Qualificação e Renda — Empreendedorismo e desenvolvimento" width="1384" height="808"></section>'+
 (s?'<div class="kpis">'+kpi('Ações de sensibilização e capacitação',s.actions,'Seminários + trilhas','blue')+kpi('Participações registradas',s.participants,'Inclui inscritos registrados de 2024 a 2026')+kpi('Municípios atendidos',s.cities,'De 184 municípios do Ceará')+kpi('Cobertura territorial',s.cities/184*100,'Dos municípios do Ceará','','%')+'</div>':'')+
 '<div class="kpis">'+o.goals.map(g=>kpi(g.name,g.actual,g.unit+' executadas · '+fmt(g.pct)+'% da meta',g.id==='seminario'?'blue':g.id==='trilha'?'green':'',g.id==='mentoria'?' h':'')).join('')+'</div>'+
 panel('Jornada empreendedora','<div class="journey">'+o.stages.map((st,i)=>'<button class="stage '+(i===state.stage?'active':'')+'" data-action="stage" data-value="'+i+'" aria-pressed="'+(i===state.stage)+'"><span class="stage-num" style="background:'+palette[i]+'">'+st.icon+'</span><b>'+esc(st.name)+'</b></button>').join('')+'</div><div class="stage-detail"><h3>'+esc(active.name)+' · '+fmt(g.actual)+' '+esc(g.unit==='horas'?'h':g.unit)+'</h3><p>'+esc(active.description)+'</p>'+(active.modules?'<div class="modules">'+active.modules.map((m,i)=>'<span>'+esc((i+1)+'. '+m)+'</span>').join('')+'</div><p class="muted">Carga horária total: '+esc(active.hours)+' horas.</p>':'')+(active.metric==='seminario'||active.metric==='trilha'||Complementary.has(active.metric)?btn('Ver análise detalhada','navigate',active.metric):'')+'</div>','Seis fases conforme metodologia do documento institucional.')+
 panel('Metas repactuadas × execução',goalsView(o.goals)+executionSummaryView(o.executionSummary||[])+'<p class="muted">As modalidades complementares utilizam os totais institucionais.</p>'+(o.goals.find(g=>g.id==='mentoria')?.unallocated?'<p class="muted">Mentorias: '+fmt(o.goals.find(g=>g.id==='mentoria').unallocated)+' h acrescidas ao total acumulado, sem distribuição anual informada.</p>':''))+
 (s?panel('Abrangência territorial','<div class="controls">'+metricControl('mapMetric',[['coverage','Cobertura'],['actions','Ações'],['participants','Participações']])+'</div><div id="mapHolder" class="empty">Carregando malha geográfica...</div>','Clique em um município para abrir a análise em Todos.'):'')+
 '<section class="panel institutional-partners-card" aria-label="Instituições parceiras"><img class="institutional-partners" src="/assets/institutional/parceiros.png" alt="Ceará Sem Fome, Sebrae e Governo do Ceará" width="1499" height="166"></section>';
 if(s)drawMap(o.coverage,'overview');
}
function options(field){let rows=data.facets[field]||[],chosen=state[field];let set=new Set(rows.map(r=>String(r.id)));rows=[...rows,...chosen.filter(x=>!set.has(String(x))).map(x=>({id:x,name:x+' (sem registros no recorte)'}))];return rows}
const placeholders={years:'Todos os anos',months:'Todos os meses',regions:'Todas as regionais',cities:'Todos os municípios',ugs:'Todas as UGs',kitchens:'Todas as cozinhas'};
function multi(field){return FilterSelect.MultiSelect.markup(field,fieldNames[field],options(field),state[field],placeholders[field])}
function applySelection(k,values){
 const next=values.map(String);if(FilterSelect.same(state[k].map(String),next))return;
 state[k]=next;
 if(k==='regions'){state.cities=[];state.ugs=[];state.kitchens=[]}
 if(k==='cities'){state.ugs=[];state.kitchens=[];if(next.length)state.regions=[...new Set(data.cities.filter(x=>next.includes(x.id)).map(x=>x.region))]}
 if(k==='ugs')state.kitchens=[];
 state.page=1;state.profile=null;refresh()
}
function bindMultiSelect(){for(const el of document.querySelectorAll('[data-multiselect]')){const field=el.dataset.multiselect;new FilterSelect.MultiSelect(el,{options:options(field),selected:state[field],onApply:values=>applySelection(field,values)})}}
function filtersView(){
 const active=Object.entries(fieldNames).filter(([k])=>(k!=='years'||state.mode==='specific')&&state[k].length);
 const chips=active.flatMap(([k,l])=>state[k].length<=2?state[k].map(v=>'<button class="chip" data-action="remove" data-field="'+k+'" data-value="'+en(v)+'">'+esc(l+': '+(options(k).find(x=>String(x.id)===String(v))?.name||v))+' ×</button>'):['<button class="chip" data-action="clearField" data-field="'+k+'">'+esc(l+': '+state[k].length+' selecionados')+' ×</button>']).join('');
 return '<section class="panel compact-filters"><div class="section-heading"><div><p class="eyebrow">EXPLORAÇÃO</p><h2>Filtros globais</h2></div>'+btn('Limpar filtros','reset')+'</div><div class="filter-period-row"><div class="period-controls">'+[['total','Período total'],['specific','Ano específico'],['range','Intervalo']].map(([v,l])=>btn(l,'mode',v,'seg '+(state.mode===v?'active':''))).join('')+'</div>'+(state.mode==='specific'?'<div class="filter-year">'+multi('years')+'</div>':state.mode==='range'?'<div class="filter-range"><label>De<input type="month" data-field="from" value="'+esc(state.from)+'"></label><label>Até<input type="month" data-field="to" value="'+esc(state.to)+'"></label></div>':'')+'</div><div class="filters filter-main">'+['months','regions','cities','ugs','kitchens'].map(multi).join('')+'</div><div class="filter-status">'+(active.length?'<div class="chips">'+chips+'</div>':'<span class="muted">Nenhum filtro de seleção aplicado · '+(state.mode==='range'?'Intervalo selecionado':'Exibindo todos os resultados do período')+'</span>')+'</div></section>'
}
function heat(rows,timeline){const keys=timeline.map(x=>x.id),m=Math.max(1,...rows.flatMap(r=>r.months.map(v=>v[state.metric])));if(!keys.length)return '<p class="empty">Nenhum período.</p>';
 return '<div class="table-scroll"><table class="heat"><thead><tr><th>Regional</th>'+keys.map(x=>'<th>'+esc(months[+x.slice(5)-1]+'/'+x.slice(2,4))+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(r.name)+'</td>'+keys.map(k=>{const v=r.months.find(x=>x.id===k)?.[state.metric]||0;return '<td style="background:rgba(0,102,179,'+(.04+.78*v/m)+');color:'+(v/m>.65?'white':'inherit')+'"><button data-action="heat" data-region="'+en(r.id)+'" data-value="'+en(k)+'" title="'+esc(r.name+' · '+k+' · '+fmt(v))+'">'+fmt(v)+'</button></td>'}).join('')+'</tr>').join('')+'</tbody></table></div><p class="muted">Clique numa célula para filtrar região e mês. Zero indica nenhuma ação registrada no recorte.</p>'
}
function continuityView(){if(state.tab!=='all')return '';let c=data.continuity[state.continuity],isCity=state.continuity==='city',names=isCity?data.cities:state.continuity==='ug'?data.ugs:data.kitchens;
 return panel('Continuidade da jornada','<div class="controls">'+metricControl('continuity',[['city','Município'],['ug','UG'],['kitchen','Cozinha']])+'</div><div class="summary-strip">'+[['Ambas as modalidades',c.both],['Somente seminários',c.onlySeminars],['Somente trilhas',c.onlyTrails],...(isCity?[['Sem ação no recorte',c.none]]:[])].map(([l,v])=>'<div><small>'+esc(l)+'</small><strong>'+fmt(v.length)+'</strong></div>').join('')+'</div><p class="muted">Não representa conversão de pessoas; somente presença das modalidades no mesmo território ou instituição identificada.</p><div class="controls">'+btn('Ver somente seminários','continuityList','onlySeminars')+btn('Ver somente trilhas','continuityList','onlyTrails')+btn('Ver ambas','continuityList','both')+(isCity?btn('Ver sem ações','continuityList','none'):'')+'</div>','Comparativo de conjuntos dentro dos filtros atuais.','span2')}
function profileView(){if(!state.profile)return panel('Perfil analítico','<p class="empty">Selecione uma regional, município, UG ou cozinha nos gráficos ou na tabela. O perfil abre sem perder os filtros.</p>','','profile');
 if(!profileData)return panel('Perfil analítico','<p class="loading">Carregando perfil...</p>','','profile');
 const p=profileData,s=p.summary;return panel(p.profile.name,'<div class="controls">'+btn('Aplicar ao painel','applyProfile')+btn('Fechar perfil','closeProfile')+'</div><div class="summary-strip"><div><small>Ações</small><strong>'+fmt(s.actions)+'</strong></div><div><small>Participações</small><strong>'+fmt(s.participants)+'</strong></div><div><small>Seminários</small><strong>'+fmt(s.seminars)+'</strong></div><div><small>Trilhas</small><strong>'+fmt(s.trails)+'</strong></div></div>'+chart(p.annual,'bar','year')+'<p class="muted">'+fmt(s.cities)+' municípios · '+fmt(s.ugs)+' UGs identificadas · '+fmt(s.kitchens)+' cozinhas identificadas</p>'+btn('Ver ações individuais','profileActions')+(p.ugs.length?'<h3>UGs no perfil</h3>'+bars(p.ugs,'ug',5):'')+(p.kitchens.length?'<h3>Cozinhas no perfil</h3>'+bars(p.kitchens,'kitchen',5):''),'Perfil no recorte atual · '+p.profile.by,'profile')}
function comparisonView(){return panel('Comparar períodos','<div class="comparison">'+Object.entries(state.compare).map(([k,v])=>'<label>'+({aFrom:'Período A · início',aTo:'Período A · fim',bFrom:'Período B · início',bTo:'Período B · fim'}[k])+'<input type="month" data-compare="'+k+'" value="'+esc(v)+'"></label>').join('')+'</div><div class="controls" style="margin-top:12px">'+btn('Comparar','compare')+'</div><div id="comparisonResult"><p class="muted">Selecione intervalos. A comparação mantém os filtros territoriais e de modalidade, substituindo os filtros temporais.</p></div>','Análise independente do intervalo temporal global.')}
function analyticView(){ConsolidatedRecords.unmount();FilterSelect.MultiSelect.closeActive();hideMapTooltip();const s=data.summary;const all=state.tab==='all';const k=[kpi('Total de ações',s.actions,'No recorte atual','blue'),kpi('Participações',s.participants,'Não pessoas únicas'),kpi('Municípios atendidos',s.cities,'De 184 no cadastro'),kpi('Escritórios regionais SEBRAE atendidos',s.regions,'De 12 escritórios')];
 if(all)k.push(kpi('Seminários',s.seminars,fmt(s.seminarParticipants)+' participações','blue'),kpi('Trilhas',s.trails,fmt(s.trailParticipants)+' participações','green'));
 k.push(kpi('Média por ação',s.average,'Participações / ações'),kpi('UGs identificadas',s.ugs,'Exclui não informado'),kpi('Cozinhas identificadas',s.kitchens,'Entidades ou agrupamentos normalizados'));
 const target=state.tab==='seminario'?714:724;if(!all)k.push(kpi('Ações do recorte / meta global',s.actions/target*100,'% · Meta repactuada do triênio'));
 main.innerHTML=note(data.warning)+filtersView()+'<div class="section-heading"><div><p class="eyebrow">RESULTADOS DO RECORTE</p><h2>'+esc(titles[state.tab])+'</h2></div>'+metricControl()+'</div><div class="kpis">'+k.join('')+'</div>'+
 (state.tab==='trilha'?panel('Trilha Quero Empreender','<div class="modules">'+['Descoberta','Ideação','Modelagem','Implantação I','Implantação II'].map((v,i)=>'<span>'+esc((i+1)+'. '+v)+'</span>').join('')+'</div><p class="muted">Cada registro representa uma trilha de 16 horas; os módulos não são ações adicionais.</p>'):'')+
 '<div class="grid">'+panel('Evolução anual',chart(data.annual,'bar','year'),'Clique em um ano para filtrar.')+panel('Evolução mensal',chart(data.timeline,'line','month'),'Mês de início; apenas períodos com registros.')+
 panel('Distribuição por Escritório Regional SEBRAE',bars(data.regions,'region'),'Clique para cruzar os filtros.')+
 panel('Mapa do Ceará','<div class="controls">'+metricControl('mapMetric',[['coverage','Cobertura'],['actions','Ações'],['participants','Participações']])+'</div><div id="mapHolder" class="empty">Carregando malha geográfica...</div>','184 municípios; clique para filtrar.')+
 panel('Municípios em destaque',bars(data.cities,'city',12),'12 maiores no indicador selecionado.')+panel('Cobertura acumulada',coverageChart(data.coverage),'Evolução do alcance territorial no recorte.','coverage-card')+
 panel('Distribuição por unidade gerenciadora',bars(data.ugs,'ug',10),'10 maiores · use a tabela para ver todos.')+panel('Cozinhas participantes',bars(data.kitchens,'kitchen',10),'10 maiores')+
 panel('Matriz regional × mês',heat(data.heat,data.timeline),'Concentração temporal e territorial.','span2')+continuityView()+profileView()+comparisonView()+'</div><section class="panel" style="margin-top:16px" id="tableSection"><div class="section-heading"><div><h2>Tabela analítica</h2><p class="data-label">Agrupe, pesquise, ordene e exporte o recorte completo.</p></div><div class="actions"><a class="secondary" id="csvLink">CSV</a><a class="secondary" id="xlsxLink">Excel</a><a class="secondary" target="_blank" rel="noopener" id="pdfLink">PDF / imprimir</a></div></div><div class="controls"><label>Agrupar por<select data-field="group">'+[['region','Regional'],['city','Município'],['ug','UG'],['kitchen','Cozinha'],['year','Ano'],['month','Mês'],['action','Ação individual']].map(([v,l])=>'<option value="'+v+'" '+(state.group===v?'selected':'')+'>'+l+'</option>').join('')+'</select></label><label>Pesquisar<input type="search" id="tableSearch" placeholder="Pesquisar no recorte..." value="'+esc(state.q)+'"></label><label>Linhas<select data-field="size">'+[10,25,50,100].map(v=>'<option '+(state.size===v?'selected':'')+'>'+v+'</option>').join('')+'</select></label></div><div id="tableContent" class="loading">Carregando registros...</div></section><section class="panel cr-card" id="consolidatedSection"></section>';
 ConsolidatedRecords.mount($('#consolidatedSection'),{type:state.tab,query,api});bindMultiSelect();bindCoverageTooltip(data.coverage);drawMap(data.cities,'analytics');loadTable();if(compareData)renderCompare();
}
function mapLegend(scale){
 const entry=(color,label,count)=>'<div class="map-legend-item"><span class="map-swatch" style="background:'+color+'"></span><span>'+esc(label)+'</span><small>'+fmt(count)+' mun.</small></div>';
 let items=entry(scale.colors.none,'Sem ações',scale.none);
 if(scale.metric==='coverage')items+=entry(scale.colors.covered,'Com ações',scale.covered);
 else{
  if(scale.zero)items+=entry(scale.colors.zero,'0 '+(scale.metric==='actions'?'ações':'participações')+' (com ação)',scale.zero);
  items+=scale.classes.map(c=>entry(c.color,c.min===c.max?fmt(c.max):fmt(c.min)+'–'+fmt(c.max),c.count)).join('');
 }
 const title=scale.metric==='coverage'?'Cobertura territorial':scale.metric==='actions'?'Ações por município':'Participações por município';
 return '<div class="map-legend" aria-label="Legenda do mapa"><h3>'+title+'</h3><div class="map-legend-grid">'+items+'</div><p class="muted">'+(scale.metric==='coverage'?'Municípios atendidos e não atendidos no recorte.':'Até cinco faixas por quantis dos valores positivos; empates mantêm a mesma cor. A escala é recalculada com os filtros e não é fixa entre recortes.')+'</p></div>';
}
function hideMapTooltip(){const t=$('#tooltip');if(t)t.hidden=true}
function placeMapTooltip(x,y){const t=$('#tooltip');if(t.hidden)return;const margin=10,offset=16,r=t.getBoundingClientRect();t.style.left=Math.max(margin,Math.min(x+offset,innerWidth-r.width-margin))+'px';t.style.top=Math.max(margin,Math.min(y+offset,innerHeight-r.height-margin))+'px'}
function bindMapTooltip(el,rows,mode){
 const lookup=new Map(rows.map(r=>[r.id,r])),tip=$('#tooltip');if(!tip)return;
 const show=(target,x,y)=>{const r=lookup.get(de(target.dataset.value));if(!r)return;
 const region=(data?.regions||[]).find(g=>g.id===r.region)?.name||r.region||'';
 const all=mode==='overview'||state.tab==='all';
 const lines=[['Ações',r.actions],['Participações',r.participants]];
 if(all)lines.push(['Seminários',r.seminars],['Part. em seminários',r.seminarParticipants],['Trilhas',r.trails],['Part. em trilhas',r.trailParticipants]);
 lines.push(['Média por ação',r.average]);
 tip.className='map-tooltip';tip.innerHTML='<strong>'+esc(r.name)+'</strong>'+(region?'<small>'+esc(region)+'</small>':'')+'<div class="map-tooltip-status">'+(r.actions?'Município atendido':'Sem ações no recorte')+'</div><div class="map-tooltip-values">'+lines.map(([k,v])=>'<div><span>'+esc(k)+'</span><b>'+esc(fmt(v))+'</b></div>').join('')+'</div><small>Clique para filtrar</small>';
 tip.hidden=false;placeMapTooltip(x,y)
 };
 for(const target of el.querySelectorAll('.map path[data-value], .map-fallback button[data-value]')){
  target.addEventListener('pointerenter',e=>{if(e.pointerType!=='touch')show(target,e.clientX,e.clientY)});
  target.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')placeMapTooltip(e.clientX,e.clientY)});
  target.addEventListener('pointerleave',hideMapTooltip);
  target.addEventListener('focus',()=>{const b=target.getBoundingClientRect();show(target,b.left+b.width/2,b.top+b.height/2)});
  target.addEventListener('blur',hideMapTooltip);target.addEventListener('click',hideMapTooltip);
 }
}
window.addEventListener('scroll',hideMapTooltip,true);window.addEventListener('resize',hideMapTooltip);
async function drawMap(rows,mode){hideMapTooltip();const el=$('#mapHolder');if(!el)return;const drawFallback=()=>{if(!el.isConnected)return;el.className='map-fallback';el.innerHTML='<p class="muted">Malha geográfica indisponível. Selecione um município pela lista territorial.</p>'+rows.slice().sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(r=>'<button data-action="'+(mode==='overview'?'overviewCity':'drill')+'" data-dimension="city" data-value="'+en(r.id)+'">'+esc(r.name)+' · '+fmt(r.actions)+' ações</button>').join('');bindMapTooltip(el,rows,mode)};
 try{if(!geoPromise)geoPromise=api('/api/map').catch(e=>{geoPromise=null;throw e});const geo=await geoPromise;if(!el.isConnected)return;
 const pts=geo.features.flatMap(f=>f.geometry.type==='Polygon'?f.geometry.coordinates.flat():f.geometry.coordinates.flat(2));if(!pts.length)throw Error('Malha vazia');
 const [minX,maxX,minY,maxY]=pts.reduce((a,p)=>[Math.min(a[0],p[0]),Math.max(a[1],p[0]),Math.min(a[2],p[1]),Math.max(a[3],p[1])],[Infinity,-Infinity,Infinity,-Infinity]);
 const w=620,h=470,scale=Math.min((w-24)/(maxX-minX),(h-24)/(maxY-minY)),x=v=>(w-(maxX-minX)*scale)/2+(v-minX)*scale,y=v=>(h-(maxY-minY)*scale)/2+(maxY-v)*scale;
 const lookup=new Map(rows.map(r=>[r.id,r]));const mapScale=CearaMapScale.buildScale(rows,state.mapMetric);
 const geographicIds=new Set(geo.features.map(f=>f.properties.city));
 if(geographicIds.size!==184||rows.length!==184||rows.some(r=>!geographicIds.has(r.id)))throw Error('Cadastro municipal e malha divergentes');
 const action=mode==='overview'?'overviewCity':'drill';let paths=geo.features.map(f=>{let key=f.properties.city,r=lookup.get(key);let poly=f.geometry.type==='Polygon'?[f.geometry.coordinates]:f.geometry.coordinates;
 let d=poly.map(p=>p.map(ring=>ring.map((pt,i)=>(i?'L':'M')+x(pt[0]).toFixed(1)+' '+y(pt[1]).toFixed(1)).join('')+'Z').join('')).join('');
 let fill=mapScale.colorFor(r);
 return '<path d="'+d+'" fill="'+fill+'" fill-rule="evenodd" tabindex="0" role="button" data-action="'+action+'" data-dimension="city" data-value="'+en(key)+'" aria-label="'+esc(r.name+', '+fmt(r.actions)+' ações, '+fmt(r.participants)+' participações')+'"></path>'}).join('');
 el.className='';el.innerHTML='<svg class="map" viewBox="0 0 '+w+' '+h+'" aria-label="Mapa municipal do Ceará">'+paths+'</svg>'+mapLegend(mapScale)+'<p class="muted">Fonte cartográfica: IBGE · Passe o cursor ou navegue com Tab para consultar os valores exatos. Clique para filtrar.</p>';bindMapTooltip(el,rows,mode);
 }catch{drawFallback()}
}
function headers(){if(state.group==='action')return [['id','ID'],['type','Modalidade'],['year','Ano'],['month','Mês'],['region','Regional'],['city','Município'],['ug','UG'],['participants','Participações'],['detail','Detalhes']];return [['name','Nome'],['actions','Ações'],['participants','Participações'],...(state.tab==='all'?[['seminars','Seminários'],['seminarParticipants','Part. sem.'],['trails','Trilhas'],['trailParticipants','Part. trilhas']]:[]),['average','Média']]}
function nameFor(kind,id){return (kind==='city'?data?.cities:kind==='region'?data?.regions:kind==='ug'?data?.ugs:data?.kitchens)?.find(r=>r.id===id)?.name||id}
function setLinks(){for(const [id,f] of [['csvLink','csv'],['xlsxLink','xlsx'],['pdfLink','pdf']]){const el=$('#'+id);if(el)el.href='/api/export?'+tabQuery({format:f}).toString()}}
async function loadTable(){const el=$('#tableContent');if(!el)return;const run=++tableSerial;setLinks();
 try{const t=await api('/api/table',tabQuery());if(run!==tableSerial||!el.isConnected)return;tableData=t;renderTable(t)}
 catch(e){if(el.isConnected)el.innerHTML='<p class="error">'+esc(e.message)+'</p>'}}
function renderTable(t){const el=$('#tableContent');if(!el)return;const hs=headers(),a=state.group==='action';const numericKeys=new Set(['year','actions','participants','seminars','seminarParticipants','trails','trailParticipants','average']);const row=r=>'<tr>'+hs.map(([key,label])=>{let v=r[key];if(a&&key==='detail')return '<td>'+btn('Abrir','actionDetail',r.id)+'</td>';if(key==='type')v=r.type==='seminario'?'Seminário':'Trilha';if(a&&['city','region'].includes(key))v=nameFor(key,r[key]);if(a&&key==='month')v=months[r.month-1];if(key==='name'&&['region','city','ug','kitchen'].includes(state.group))return '<td><button class="inline" data-action="profile" data-dimension="'+state.group+'" data-value="'+en(r.id)+'">'+esc(v)+'</button></td>';if(key==='name'&&['year','month'].includes(state.group))return '<td><button class="inline" data-action="drill" data-dimension="'+state.group+'" data-value="'+en(r.id)+'">'+esc(v)+'</button></td>';return '<td class="'+(numericKeys.has(key)?'num':key==='ug'?'wrap':'')+'">'+esc(typeof v==='number'?fmt(v):v??'—')+'</td>'}).join('')+'</tr>';
 const pages=Math.max(1,Math.ceil(t.total/t.size));el.className='';el.innerHTML='<p class="muted">'+fmt(t.total)+' registros de '+esc(state.group==='action'?'ações':'agrupamento')+' · '+fmt(t.summary.actions)+' ações e '+fmt(t.summary.participants)+' participações no recorte global.</p>'+(state.group==='kitchen'?'<p class="indicator-note">Uma ação pode aparecer em mais de uma cozinha. Não some os grupos para calcular o total.</p>':'')+'<div class="table-scroll"><table><thead><tr>'+hs.map(([k,l])=>'<th scope="col"'+(numericKeys.has(k)?' class="num"':'')+'>'+ (k==='detail'?esc(l):'<button data-action="sort" data-value="'+k+'">'+esc(l+(state.sort===k?(state.dir==='asc'?' ↑':' ↓'):''))+'</button>')+'</th>').join('')+'</tr></thead><tbody>'+t.rows.map(row).join('')+'</tbody></table></div>'+(!t.rows.length?'<p class="empty">Nenhum registro encontrado.</p>':'')+'<div class="pagination"><button class="secondary" data-action="page" data-value="'+(t.page-1)+'" '+(t.page<=1?'disabled':'')+'>Anterior</button><span>'+t.page+' / '+pages+'</span><button class="secondary" data-action="page" data-value="'+(t.page+1)+'" '+(t.page>=pages?'disabled':'')+'>Próxima</button></div>';
}
async function compare(){let el=$('#comparisonResult');if(!el)return;el.innerHTML='<p class="loading">Comparando...</p>';try{compareData=await api('/api/compare',query(state.compare));renderCompare()}catch(e){el.innerHTML='<p class="error">'+esc(e.message)+'</p>'}}
function renderCompare(){let el=$('#comparisonResult'),c=compareData;if(!el||!c)return;el.innerHTML=tableHTML(['Indicador','Período A','Período B','Diferença'],[['Ações',c.a.actions,c.b.actions,c.delta.actions],['Participações',c.a.participants,c.b.participants,c.delta.participants],['Municípios',c.a.cities,c.b.cities,c.delta.cities]])+'<p class="muted">Variação de ações: '+fmt(c.percent.actions)+'% · participações: '+fmt(c.percent.participants)+'% (— quando a base é zero).</p>'}
function drill(dim,id,force=false){state.page=1;compareData=null;profileData=null;
 if(dim==='year'){state.mode='specific';state.years=[id];state.months=[];state.profile=null}
 else if(dim==='month'){state.mode='specific';state.years=[id.slice(0,4)];state.months=[String(+id.slice(5))];state.profile=null}
 else{const f={region:'regions',city:'cities',ug:'ugs',kitchen:'kitchens'}[dim];if(!f)return;
 const same=!force&&state[f].length===1&&state[f][0]===id;state[f]=same?[]:[id];
 if(dim==='region'){state.cities=[];state.ugs=[];state.kitchens=[]}
 if(dim==='city'){state.ugs=[];state.kitchens=[];let reg=data?.cities.find(x=>x.id===id)?.region;if(!same&&reg)state.regions=[reg]}
 if(dim==='ug')state.kitchens=[];
 state.profile=same?null:{by:dim,id};
 }
 refresh()
}
async function refresh(){ConsolidatedRecords.unmount();FilterSelect.MultiSelect.closeActive();hideMapTooltip();const token=++serial;renderTabs();compareData=null;main.setAttribute('aria-busy','true');main.innerHTML='<p class="loading">Atualizando indicadores...</p>';
 try{if(state.tab==='overview'){const o=await api('/api/overview');if(token!==serial)return;overview=o;overviewView();$('#version').textContent='2024–2026 · Visão institucional'}
 else if(state.tab==='intencao'){const s=await api('/api/entrepreneurial-intention');if(token!==serial)return;Intention.mount(main,s);$('#version').textContent='Dezembro de 2026 · Pesquisa com 102 participantes'}
 else if(Complementary.has(state.tab)){const o=await api('/api/overview');if(token!==serial)return;overview=o;Complementary.mount(main,state.tab,o);$('#version').textContent='2024–2026 · Dados institucionais'}
 else{const d=await api('/api/dashboard',query());if(token!==serial)return;data=d;
 if(state.profile){try{profileData=await api('/api/profile',query(state.profile));if(token!==serial)return}catch{profileData=null}}
 analyticView();$('#version').textContent='Base '+new Date(d.meta.importedAt).toLocaleString('pt-BR')}
 }catch(e){if(token===serial)main.innerHTML='<section class="panel error"><h2>Dados indisponíveis</h2><p>'+esc(e.message)+'</p>'+btn('Tentar novamente','retry')+' '+btn('Voltar à visão geral','navigate','overview')+'</section>'}
 finally{if(token===serial)main.removeAttribute('aria-busy')}
}
function openModal(html){$('#modalContent').innerHTML=html;if(!modal.open)modal.showModal()}
function actionDetail(id){const r=tableData?.rows.find(x=>x.id===id)||profileData?.actions?.find(x=>x.id===id);if(!r)return;openModal('<h2>Ação '+esc(r.id)+'</h2>'+tableHTML(['Campo','Registro'],[['Modalidade',r.type==='seminario'?'Seminário':'Trilha'],['Ano/mês',r.year+'/'+r.month],['Município',nameFor('city',r.city)],['Regional',nameFor('region',r.region)],['UG',r.ug||'Não informado'],['Cozinhas',(r.kitchens||[]).map(k=>k.name).join('; ')||r.kitchenRaw||'Não informado'],['Nome original da cozinha',r.kitchenRaw||'Não informado'],['Período original',r.period],['Data inicial',r.start||'Não informada'],['Data final',r.end||'Não informada'],['Local',r.venue],['Endereço',r.address],['Bairro',r.neighborhood],['Quantidade',r.participants],['Natureza',r.countNature],['Fonte',r.source.file+' · '+r.source.sheet+' · linha '+r.source.row]])+'<p class="muted">As agregações usam ano e mês declarados; a data original é preservada.</p>')}
let timer;
document.addEventListener('click',async e=>{const tab=e.target.closest('[data-tab]');if(tab){navigate(tab.dataset.tab);return}const b=e.target.closest('[data-action]');if(!b)return;const a=b.dataset.action,v=de(b.dataset.value),dim=b.dataset.dimension;
 switch(a){
 case 'navigate':navigate(v);break;
 case 'retry':refresh();break;
 case 'reset':reset();refresh();break;
 case 'mode':state.mode=v;if(v!=='specific')state.years=[];state.page=1;refresh();break;
 case 'remove':applySelection(b.dataset.field,state[b.dataset.field].filter(x=>String(x)!==v));break;
 case 'clearField':applySelection(b.dataset.field,[]);break;
 case 'stage':state.stage=Number(v);overviewView();break;
 case 'metric':state.metric=v;analyticView();break;
 case 'mapMetric':state.mapMetric=v;if(state.tab==='overview')overviewView();else analyticView();break;
 case 'continuity':state.continuity=v;analyticView();break;
 case 'drill':drill(dim,v);break;
 case 'overviewCity':reset();state.cities=[v];state.profile={by:'city',id:v};navigate('all');state.profile={by:'city',id:v};break;
 case 'heat':state.regions=[de(b.dataset.region)];state.cities=[];state.ugs=[];state.kitchens=[];drill('month',v);break;
 case 'profile':state.profile={by:dim,id:v};profileData=null;refresh();break;
 case 'applyProfile':if(state.profile)drill(state.profile.by,state.profile.id,true);break;
 case 'closeProfile':state.profile=null;profileData=null;analyticView();break;
 case 'profileActions':if(profileData){const rows=profileData.actions;openModal('<h2>Ações do perfil</h2><p>'+fmt(rows.length)+' registros</p>'+tableHTML(['ID','Ano','Mês','Município','Participações'],rows.map(r=>[r.id,r.year,months[r.month-1],nameFor('city',r.city),r.participants])))}break;
 case 'continuityList':{let arr=data.continuity[state.continuity][v];openModal('<h2>Continuidade territorial</h2><p>'+fmt(arr.length)+' registros</p><div class="map-fallback">'+arr.map(id=>btn(nameFor(state.continuity,id),'profileList',id)).join(' ')+'</div>');break}
 case 'profileList':modal.close();state.profile={by:state.continuity,id:v};refresh();break;
 case 'compare':compare();break;
 case 'sort':state.dir=state.sort===v&&state.dir==='desc'?'asc':'desc';state.sort=v;state.page=1;loadTable();break;
 case 'page':state.page=Number(v);loadTable();break;
 case 'actionDetail':actionDetail(v);break;
 }});
document.addEventListener('change',e=>{const el=e.target,k=el.dataset.field;if(el.dataset.compare){state.compare[el.dataset.compare]=el.value;return}if(!k)return;
 if(k==='group'||k==='size'){state[k]=k==='size'?Number(el.value):el.value;state.page=1;state.sort=k==='group'&&el.value==='action'?'year':'actions';loadTable();return}
 if(k==='from'||k==='to'){state[k]=el.value;if(!state.from||!state.to||state.from>state.to){el.setCustomValidity('Intervalo inválido');el.reportValidity();return}el.setCustomValidity('')}
 else if(Array.isArray(state[k])){state[k]=[...el.selectedOptions].map(o=>o.value);if(k==='regions'){state.cities=[];state.ugs=[];state.kitchens=[]}if(k==='cities'){state.ugs=[];state.kitchens=[];if(state.cities.length)state.regions=[...new Set(data.cities.filter(x=>state.cities.includes(x.id)).map(x=>x.region))]}if(k==='ugs')state.kitchens=[]}
 state.page=1;state.profile=null;refresh()
});
document.addEventListener('input',e=>{if(e.target.id==='tableSearch'){state.q=e.target.value;state.page=1;clearTimeout(timer);timer=setTimeout(loadTable,250)}});
document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches('svg [data-action]')){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}});
$('#quality').addEventListener('click',async()=>{try{const d=await api('/api/data-quality');openModal('<h2>Qualidade e rastreabilidade</h2>'+note(d.warning)+'<p>Última base válida: '+esc(d.meta.importedAt)+'</p>'+tableHTML(['Ocorrência','Quantidade'],Object.entries(d.meta.issues||{}))+(d.meta.kitchenNormalization?'<h3>Normalização de cozinhas</h3>'+tableHTML(['Indicador','Quantidade'],[['Grupos antes da normalização',d.meta.kitchenNormalization.originalGroups],['Grupos normalizados',d.meta.kitchenNormalization.normalizedGroups],['Grupos de duplicidades',d.meta.kitchenNormalization.duplicateClusters??'—'],['Registros normalizados',d.meta.kitchenNormalization.changedRecords??'—'],['Registros com nomes compostos por barra',d.meta.kitchenNormalization.compoundRecords]])+'<p class="muted">'+esc(d.meta.kitchenNormalization.method)+' O ranking usa a quantidade de ações ou participações conforme o indicador escolhido; empates são resolvidos pelo outro indicador.</p>':'')+'<div class="actions"><a class="secondary" href="/api/kitchen-audit/export?kind=assignments">Nomes originais × canônicos (Excel)</a><a class="secondary" href="/api/kitchen-audit/export?kind=registry">Cadastro de cozinhas (Excel)</a><a class="secondary" href="/api/kitchen-audit/export?kind=candidates">Correspondências e pendências (Excel)</a><a class="secondary" href="/api/kitchen-audit" target="_blank" rel="noopener">Auditoria JSON</a></div><details><summary>Auditoria completa</summary><pre>'+esc(JSON.stringify(d.audit,null,2))+'</pre></details>')}catch(e){openModal('<h2>Qualidade dos dados</h2><p>'+esc(e.message)+'</p>')}});
$('#closeModal').addEventListener('click',()=>modal.close());window.addEventListener('hashchange',()=>{let t=location.hash.slice(1);if(titles[t]&&t!==state.tab){state.tab=t;state.profile=null;refresh()}});
state.tab=titles[location.hash.slice(1)]?location.hash.slice(1):'overview';refresh();
