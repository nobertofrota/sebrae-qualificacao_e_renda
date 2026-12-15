'use strict';
(function(root){
 const types=['oportunidade','missao','feira'],years=[2024,2025,2026];
 const has=type=>types.includes(type),sum=(a,key)=>a.reduce((s,x)=>s+(x[key]??0),0),moneySum=a=>a.reduce((s,x)=>s+Math.round((x.sales??0)*100),0)/100;
 const num=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:1}),brl=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const fmt=v=>v==null?'—':num.format(v),money=v=>v==null?'—':brl.format(v),ratio=(a,b)=>b?a/b:null,pct=(a,b)=>b?fmt(a/b*100)+'%':'—';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const configs={
  oportunidade:{title:'Seminários de Oportunidades',intro:'Conexão com oportunidades de mercado, qualificação profissional e desenvolvimento socioeconômico.'},
  missao:{title:'Missões Regionais',intro:'Visitas técnicas, intercâmbio de experiências e acesso a eventos e oportunidades de negócios.'},
  feira:{title:'Feiras de Oportunidades',intro:'Vitrine de comercialização, networking e promoção dos empreendimentos do projeto.'}
 };
 function model(type,o){
  if(!has(type))throw Error('Modalidade inválida');
  const goal=o.goals.find(g=>g.id===type),group=o.executionSummary.find(g=>g.id===type),detail=o.complementary;
  if(!goal||!group||!detail)throw Error('Dados institucionais complementares indisponíveis');
  const byMetric=id=>group.rows.find(r=>r.id===id);
  const annual=years.map((year,i)=>({year,actions:goal.years[i],participants:byMetric('participants')?.years[i]??null,exhibitors:byMetric('exhibitors')?.years[i]??null,sales:byMetric('businessVolume')?.years[i]??null}));
  const items=type==='oportunidade'?detail.opportunities:type==='missao'?detail.missions:detail.fairs;
  if(!Array.isArray(items))throw Error('Detalhamento institucional indisponível');
  return {type,goal,annual,items,source:detail.source,actions:goal.actual,participants:byMetric('participants')?.total??null,exhibitors:byMetric('exhibitors')?.total??null,sales:byMetric('businessVolume')?.total??null};
 }
 const kpi=(label,value,sub='')=>'<div class="kpi"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(sub)+'</small></div>';
 const panel=(title,body,sub='',cls='')=>'<section class="panel '+cls+'"><div class="section-heading"><div><h2>'+esc(title)+'</h2>'+(sub?'<p class="data-label">'+esc(sub)+'</p>':'')+'</div></div>'+body+'</section>';
 const note=s=>'<p class="muted comp-note">'+esc(s)+'</p>';
 function table(headers,rows,numeric=[]){
  const n=new Set(numeric);return '<div class="table-scroll comp-table-scroll" role="region" tabindex="0" aria-label="Detalhamento dos resultados"><table class="comp-table"><thead><tr>'+headers.map((h,i)=>'<th scope="col" class="'+(n.has(i)?'num':'')+'">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((v,i)=>'<td class="'+(n.has(i)?'num':'')+'">'+esc(v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }
 function bars(rows,label,key,format=fmt,denominator=null,green=false){
  const max=Math.max(1,...rows.map(r=>r[key]??0));
  return '<div class="comp-bars">'+rows.map(r=>{
   const value=r[key],width=value==null?0:Math.max(0,Math.min(100,value/max*100));
   return '<div class="comp-bar"><div class="comp-bar-label"><span>'+esc(label(r))+'</span><strong>'+esc(format(value))+(denominator!=null&&value!=null?' <small>'+esc(pct(value,denominator))+'</small>':'')+'</strong></div><div class="comp-track" aria-hidden="true"><span class="'+(green?'comp-green':'')+'" style="width:'+width+'%"></span></div></div>';
  }).join('')+'</div>';
 }
 function annualBars(rows,key,title,format=fmt,green=false){
  const max=Math.max(1,...rows.map(r=>r[key]??0));
  return '<div class="comp-annual" role="img" aria-label="'+esc(title+': '+rows.map(r=>r.year+' '+format(r[key])).join('; '))+'">'+rows.map(r=>'<div class="comp-year"><strong>'+esc(format(r[key]))+'</strong><div class="comp-year-track"><span class="'+(green?'comp-green':'')+'" style="height:'+Math.max(0,Math.min(100,(r[key]??0)/max*100))+'%"></span></div><b>'+r.year+'</b></div>').join('')+'</div>';
 }
 function goalPanel(m){
  const g=m.goal,rate=ratio(m.actions,g.goal),status=m.actions>=g.goal?(m.actions===g.goal?'Meta atingida':'Meta superada'):'Meta parcialmente atingida';
  return panel('Execução da meta pactuada','<div class="comp-goal"><div><span class="muted">Realizado no triênio</span><strong>'+fmt(m.actions)+' <small>de '+fmt(g.goal)+' ações</small></strong></div><div class="comp-goal-result"><strong>'+pct(m.actions,g.goal)+'</strong><small>'+status+'</small></div></div><div class="comp-goal-track" role="progressbar" aria-label="Execução da meta" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.min(100,(rate??0)*100)+'"><span style="width:'+Math.min(100,(rate??0)*100)+'%"></span></div><p class="muted comp-note">'+esc(m.actions>g.goal?fmt(m.actions-g.goal)+' ações acima da meta.':m.actions<g.goal?fmt(g.goal-m.actions)+' ações restantes para a meta.':'Meta cumprida integralmente.')+'</p>','Meta global de 2024–2026.');
 }
 const selection={oportunidade:'all',missao:'all',feira:'all'};
 function controls(type){return '<div class="comp-filter"><span>Detalhamento por ano</span><div class="metric-switch">'+['all',...years.map(String)].map(y=>'<button type="button" class="seg '+(selection[type]===y?'active':'')+'" data-comp-year="'+y+'" aria-pressed="'+(selection[type]===y)+'">'+(y==='all'?'Todos':y)+'</button>').join('')+'</div></div>'}
 function selected(m){return m.items.filter(x=>selection[m.type]==='all'||String(x.year)===selection[m.type])}
 function detail(m){
  const rows=selected(m),filter=controls(m.type);
  if(!rows.length)return filter+'<p class="empty">Nenhum evento registrado nesse ano.</p>';
  if(m.type==='oportunidade'){
   const a=sum(rows,'actions'),p=sum(rows,'participants');
   return filter+'<p class="comp-detail-total">'+fmt(a)+' seminários · '+fmt(p)+' participações</p>'+table(['Período','Evento / contexto','Local informado','Seminários','Participantes','Média por seminário'],rows.map(x=>[x.period,x.event,x.venue||'—',fmt(x.actions),fmt(x.participants),fmt(ratio(x.participants,x.actions))]),[3,4,5])+note('Os dois seminários de janeiro e fevereiro de 2025 têm participação informada em conjunto; não foi feita divisão artificial entre as datas.');
  }
  if(m.type==='missao'){
   return filter+'<p class="comp-detail-total">'+fmt(sum(rows,'actions'))+' missões realizadas</p>'+table(['Período','Local informado','Missões'],rows.map(x=>[x.period,x.location||'—',fmt(x.actions)]),[2])+note('O relatório informa a localização da primeira missão e a quantidade por mês. Os participantes estão disponíveis apenas no quadro anual; não há distribuição mensal comprovada.');
  }
  return filter+'<p class="comp-detail-total">'+fmt(rows.length)+' feiras · '+fmt(sum(rows,'exhibitors'))+' expositores · '+money(moneySum(rows))+' em vendas</p>'+table(['Edição','Data','Município / local','Expositores','Volume de vendas','Vendas / expositor'],rows.map(x=>[x.edition+'ª · '+x.title,x.date,x.city+' · '+x.venue,fmt(x.exhibitors),money(x.sales),money(ratio(x.sales,x.exhibitors))]),[3,4,5])+note('Vendas por expositor é uma razão entre os totais da feira, não a renda efetivamente recebida por cada participante.');
 }
 function annualTable(m){
  const rows=m.annual;
  if(m.type==='feira')return table(['Ano','Feiras','Expositores','Volume de vendas'],rows.map(x=>[x.year,fmt(x.actions),fmt(x.exhibitors),money(x.sales)]),[1,2,3]);
  return table(['Ano','Ações realizadas','Participantes','Média por ação'],rows.map(x=>[x.year,fmt(x.actions),fmt(x.participants),fmt(ratio(x.participants,x.actions))]),[1,2,3]);
 }
 function opportunity(m){
  const fair=m.items.filter(x=>x.fair),fa=sum(fair,'actions'),fp=sum(fair,'participants'),largest=m.items.reduce((a,b)=>a.participants>=b.participants?a:b);
  return '<div class="kpis comp-kpis">'+kpi('Seminários realizados',fmt(m.actions),'Total de 2024–2026')+kpi('Participações',fmt(m.participants),'Registros de participação')+kpi('Execução da meta',pct(m.actions,m.goal.goal),'Meta: '+fmt(m.goal.goal)+' seminários')+kpi('Média por seminário',fmt(ratio(m.participants,m.actions)),'Participações / ações')+kpi('Seminários durante feiras',fmt(fa),pct(fa,m.actions)+' do total')+'</div>'+
   goalPanel(m)+'<div class="grid">'+panel('Evolução anual de seminários',annualBars(m.annual,'actions','Seminários por ano'))+panel('Participações por ano',annualBars(m.annual,'participants','Participações por ano',fmt,true))+panel('Quantidade de Seminários de Oportunidades por local de realização e ano',bars(m.items,x=>x.event,'actions',fmt,m.actions),'Distribuição das 43 ações pelos contextos informados.')+panel('Participações por evento',bars(m.items,x=>x.event,'participants',fmt,m.participants,true),'Participação de cada evento no total registrado.')+'</div>'+
   panel('Destaques da execução','<div class="comp-insights">'+kpi('Participações em feiras',fmt(fp),pct(fp,m.participants)+' do total')+kpi('Maior concentração',fmt(largest.participants),largest.event)+kpi('Seminários fora de feiras',fmt(m.actions-fa),fmt(m.participants-fp)+' participações')+'</div>')+
   panel('Consolidado anual',annualTable(m));
 }
 function mission(m){
  const peak=m.items.reduce((a,b)=>a.actions>=b.actions?a:b),peakYear=m.annual.reduce((a,b)=>a.actions>=b.actions?a:b);
  return '<div class="kpis comp-kpis">'+kpi('Missões realizadas',fmt(m.actions),'Visitas técnicas no triênio')+kpi('Participações',fmt(m.participants),'Total institucional anual')+kpi('Execução da meta',pct(m.actions,m.goal.goal),'Meta: '+fmt(m.goal.goal)+' missões')+kpi('Períodos com missões',fmt(m.items.length),'Meses identificados no relatório')+kpi('Maior volume mensal',fmt(peak.actions),peak.period)+'</div>'+
   goalPanel(m)+'<div class="grid">'+panel('Missões por ano',annualBars(m.annual,'actions','Missões por ano'))+panel('Participações por ano',annualBars(m.annual,'participants','Participações por ano',fmt,true))+panel('Distribuição mensal das missões',bars(m.items,x=>x.period,'actions',fmt,m.actions),'Apenas meses com registros informados.','span2')+'</div>'+
   panel('Destaques da execução','<div class="comp-insights">'+kpi('Ano com mais missões',String(peakYear.year),fmt(peakYear.actions)+' missões')+kpi('Maior concentração mensal',peak.period,pct(peak.actions,m.actions)+' das missões')+kpi('Primeira missão',m.items[0].period,m.items[0].location||'Local não informado')+'</div>')+
   panel('Consolidado anual',annualTable(m), 'Participações por ano conforme o quadro institucional; sem estimativa mensal.');
 }
 function fairCards(m){
  return '<div class="comp-fair-grid">'+m.items.map(x=>'<article class="comp-fair"><div class="comp-fair-head"><span class="eyebrow">'+x.edition+'ª EDIÇÃO · '+x.year+'</span><h3>'+esc(x.title)+'</h3><p>'+esc(x.city)+' · '+esc(x.date)+'</p><small>'+esc(x.venue)+'</small></div><div class="comp-fair-metrics"><div><small>Expositores</small><strong>'+fmt(x.exhibitors)+'</strong></div><div><small>Volume de vendas</small><strong>'+money(x.sales)+'</strong></div></div><div class="comp-fair-foot"><span>'+pct(x.sales,m.sales)+' do volume total</span><span>'+money(ratio(x.sales,x.exhibitors))+' / expositor</span></div>'+(x.sectors?'<div class="comp-sectors">'+x.sectors.map(s=>'<span>'+esc(s)+'</span>').join('')+'</div>':'')+'</article>').join('')+'</div>';
 }
 function fairs(m){
  const most=m.items.reduce((a,b)=>a.sales>=b.sales?a:b),avg=ratio(m.sales,m.exhibitors);
  return '<div class="kpis comp-kpis">'+kpi('Feiras realizadas',fmt(m.actions),'3 edições no projeto')+kpi('Expositores',fmt(m.exhibitors),'Registros por edição')+kpi('Volume de vendas',money(m.sales),'Acumulado informado')+kpi('Execução da meta',pct(m.actions,m.goal.goal),'Meta: '+fmt(m.goal.goal)+' feiras')+kpi('Vendas / expositor',money(avg),'Razão entre os totais')+'</div>'+
   goalPanel(m)+panel('As três edições',fairCards(m),'Local, data e resultados de cada feira.')+'<div class="grid">'+panel('Expositores por edição',bars(m.items,x=>x.edition+'ª · '+x.city,'exhibitors',fmt,m.exhibitors))+panel('Volume de vendas por edição',bars(m.items,x=>x.edition+'ª · '+x.city,'sales',money,m.sales,true))+panel('Expositores por ano',annualBars(m.annual,'exhibitors','Expositores por ano'))+panel('Volume de vendas por ano',annualBars(m.annual,'sales','Vendas por ano',money,true))+'</div>'+
   panel('Destaques da execução','<div class="comp-insights">'+kpi('Maior volume de vendas',money(most.sales),most.edition+'ª edição · '+most.city)+kpi('Vendas em 2026',money(m.annual[2].sales),pct(m.annual[2].sales,m.sales)+' do total')+kpi('Municípios-sede',fmt(new Set(m.items.map(x=>x.city)).size),'Crato e Fortaleza')+'</div>')+panel('Consolidado anual',annualTable(m));
 }
 function render(type,o){
  const m=model(type,o),c=configs[type];
  return '<div class="section-heading comp-heading"><div><p class="eyebrow">RESULTADOS DO PROJETO · 2024–2026</p><h2>'+esc(c.title)+'</h2><p class="data-label">'+esc(c.intro)+'</p></div></div>'+
  (type==='oportunidade'?opportunity(m):type==='missao'?mission(m):fairs(m))+
  panel(type==='oportunidade'?'Relação consolidada por evento':type==='missao'?'Relação consolidada por período':'Relação consolidada das feiras','<div id="compDetail">'+detail(m)+'</div>','Dados agregados do relatório, sem paginação.')+
  '<p class="muted comp-source">'+esc(m.source)+' Participações e expositores representam registros, não necessariamente pessoas distintas.</p>';
 }
 function mount(el,type,o){
  el.innerHTML=render(type,o);
  const container=el.querySelector('#compDetail'),m=model(type,o);
  container.addEventListener('click',e=>{const b=e.target.closest('[data-comp-year]');if(!b)return;const y=b.dataset.compYear;if(!['all',...years.map(String)].includes(y))return;selection[type]=y;container.innerHTML=detail(m);container.querySelector('[data-comp-year="'+y+'"]')?.focus()});
 }
 const api={has,model,render,mount};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Complementary=api;
})(globalThis);
