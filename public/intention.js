'use strict';
(function(root){
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=(v,d=1)=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:d,maximumFractionDigits:d});
 const pct=v=>fmt(v)+'%';
 const q=(s,id)=>s.questions.find(x=>x.id===id);
 const sum=(items)=>items.reduce((a,x)=>a+x[1],0);
 const kpi=(label,value,sub)=>'<div class="kpi"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(sub)+'</small></div>';
 const panel=(title,body,sub='',extra='')=>'<section class="panel intention-panel '+extra+'"><div class="section-heading"><div><h2>'+esc(title)+'</h2>'+(sub?'<p class="data-label">'+esc(sub)+'</p>':'')+'</div></div>'+body+'</section>';
 function bars(question,tone='blue'){
  return '<div class="int-bars">'+question.items.map(([label,v],i)=>'<div class="int-bar"><div class="int-bar-label"><span>'+esc(label)+'</span><strong>'+pct(v)+'</strong></div><div class="int-track" aria-hidden="true"><span class="'+(tone==='green'?'int-green':'')+(i===0?' int-primary':'')+'" style="width:'+v+'%"></span></div></div>').join('')+'</div><p class="int-axis">0%<span>50%</span><span>100%</span></p>';
 }
 function score(s){
  const question=q(s,'interest');
  return '<div class="int-score-head"><strong>'+fmt(s.meanInterest,2)+'</strong><span>de 10 pontos<br><small>Média publicada</small></span></div><div class="int-score-chart" role="img" aria-label="'+esc(question.items.map(([l,v])=>'Nota '+l+': '+pct(v)).join('; '))+'">'+question.items.map(([l,v])=>'<div class="int-score-col"><b>'+pct(v)+'</b><div class="int-score-track"><span style="height:'+v+'%"></span></div><small>'+l+'</small></div>').join('')+'</div><div class="int-score-caption"><span>Menor interesse</span><span>Maior interesse</span></div><p class="muted int-note">82,5% atribuíram a nota máxima (10). Distribuição de notas conforme o gráfico original.</p>';
 }
 function table(s){
  return '<div class="table-scroll int-table-scroll" role="region" aria-label="Resultados da pesquisa" tabindex="0"><table class="int-table"><thead><tr><th scope="col">Pergunta / dimensão</th><th scope="col">Resposta</th><th scope="col" class="num">Percentual</th></tr></thead>'+s.questions.map(question=>'<tbody>'+question.items.map(([label,v],i)=>'<tr>'+(i===0?'<th scope="rowgroup" rowspan="'+question.items.length+'">'+esc(question.title)+'</th>':'')+'<td>'+esc(label)+'</td><td class="num">'+pct(v)+'</td></tr>').join('')+'</tbody>').join('')+'</table></div>';
 }
 function render(s){
  const future=q(s,'future'),intent=q(s,'intention'),prepared=q(s,'prepared'),initiative=q(s,'initiative'),needs=q(s,'needs');
  const preparedTotal=sum(prepared.items.slice(0,2)),initiativeTotal=sum(initiative.items.filter(x=>x[0]!=='Não')),credit=needs.items[0][1];
  return '<div class="section-heading int-heading"><div><p class="eyebrow">PESQUISA COM PARTICIPANTES · DEZEMBRO DE 2026</p><h2>Intenção Empreendedora</h2><p class="data-label">'+esc(s.subtitle)+'</p></div><div class="int-sample"><strong>'+s.sample+'</strong><span>entrevistados</span></div></div>'+
   '<div class="kpis int-kpis">'+kpi('Interesse médio',fmt(s.meanInterest,2)+' / 10','Escala de zero a dez')+kpi('Desejam ter negócio próprio',pct(future.items[0][1]),'Perspectiva profissional')+kpi('Pretendem iniciar ou ampliar',pct(intent.items[0][1]),'Nos próximos 12 meses')+kpi('Sentem-se mais preparados',pct(preparedTotal),'Após participar do projeto')+kpi('Precisam de crédito',pct(credit),'Principal necessidade indicada')+'</div>'+
   '<div class="grid">'+panel('Interesse em empreender',score(s),q(s,'interest').question,'span2')+panel(future.title,bars(future),future.question)+panel(intent.title,bars(intent,'green'),intent.question)+panel(prepared.title,bars(prepared,'green'),prepared.question)+panel(initiative.title,bars(initiative),initiative.question)+panel(needs.title,bars(needs),needs.question,'span2')+'</div>'+
   panel('Da intenção à prática','<div class="int-insights">'+kpi('Interesse máximo',pct(q(s,'interest').items[10][1]),'Nota 10 na escala')+kpi('Já tomaram alguma iniciativa',pct(initiativeTotal),'Soma das respostas afirmativas publicadas')+kpi('Já vendem ou prestam serviços',pct(initiative.items[1][1]),'Atividade econômica declarada')+'</div><p class="muted int-note">São indicadores de perguntas diferentes, não etapas de um funil nem cruzamentos das respostas individuais.</p>')+
   panel('Outras necessidades identificadas',bars(q(s,'other')),'Cinco respostas de 1,0% cada; total publicado de 5,0% dos entrevistados.')+
   panel('Implicações para a inclusão produtiva','<div class="int-priorities"><article><h3>Acesso a crédito</h3><p>O financiamento lidera as necessidades declaradas. O resultado orienta a discussão sobre acesso a recursos financeiros e orientação para sua utilização.</p></article><article><h3>Capacitação e orientação</h3><p>A capacitação (17,6%) e a orientação do Sebrae (11,8%) indicam demanda por continuidade do apoio empresarial.</p></article><article><h3>Acesso a mercados</h3><p>O apoio a vendas e divulgação (15,6%) sinaliza a importância de ações voltadas à comercialização.</p></article></div>','Leitura gerencial descritiva dos resultados; não representa avaliação causal.')+
   panel('Relação consolidada das respostas','<div class="actions int-export"><button type="button" class="secondary" data-int-export="csv">Exportar CSV</button><button type="button" class="secondary" data-int-export="print">Imprimir / PDF</button></div>'+table(s),'Todas as categorias publicadas, sem paginação.')+
   panel('Sobre a pesquisa','<p>'+esc(s.method)+'</p><p class="muted">'+esc(s.limitations)+'</p><p class="muted">Fonte: '+esc(s.source)+' · páginas 1–3.</p>');
 }
 function csv(s){const rows=[['Dimensão','Pergunta','Resposta','Percentual (%)','Página da fonte'],...s.questions.flatMap(x=>x.items.map(([l,v])=>[x.title,x.question,l,fmt(v),x.page]))];return '\uFEFF'+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(';')).join('\r\n')}
 function mount(el,s){el.innerHTML=render(s);for(const b of el.querySelectorAll('[data-int-export]'))b.addEventListener('click',()=>{if(b.dataset.intExport==='print'){window.print();return}const url=URL.createObjectURL(new Blob([csv(s)],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='intencao-empreendedora-2026.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)})}
 const api={render,csv,mount};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Intention=api;
})(globalThis);
