'use strict';
(function(root){
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const fmt=v=>Number(v).toLocaleString('pt-BR');
 const label={all:'Relação consolidada de ações',seminario:'Relação consolidada de seminários',trilha:'Relação consolidada de trilhas'};
 const prefs=new Map();let active=null;
 function settings(type){
  if(!prefs.has(type)){let saved={};try{saved=JSON.parse(localStorage.getItem('consolidated:'+type)||'{}')}catch{}const previous=Array.isArray(saved.columns)?saved.columns:null;const migrated=previous&&saved.version!==2?[...new Set(previous.filter(id=>id!=='id'&&id!=='period').concat('date'))]:previous;prefs.set(type,{q:'',sort:'date',dir:'asc',columns:migrated})}
  return prefs.get(type);
 }
 function unmount(){if(active){active.destroy();active=null}}
 function mount(el,{type,query,api}){
  unmount();const pref=settings(type);let serial=0,result=null,timer,dialog=null,marker=null,alive=true;
  el.innerHTML='<div class="section-heading"><div><h2>'+esc(label[type]||label.all)+'</h2><p class="data-label">Registros individuais das ações realizadas · todos os registros do recorte, sem paginação.</p></div><div class="actions"><button type="button" class="secondary cr-expand">Tela cheia</button></div></div>'+
   '<div class="cr-summary" aria-live="polite"></div><div class="cr-toolbar"><label class="cr-search">Pesquisar<input type="search" placeholder="Data, município, UG, cozinha..." value="'+esc(pref.q)+'"></label><details class="cr-columns"><summary>Colunas</summary><div class="cr-column-menu"><div class="cr-column-options"></div><div class="actions"><button type="button" class="secondary cr-default">Restaurar padrão</button><button type="button" class="secondary cr-all">Todas</button></div></div></details><div class="actions cr-exports"><a class="secondary" data-format="csv">CSV</a><a class="secondary" data-format="xlsx">Excel</a><a class="secondary" data-format="pdf" target="_blank" rel="noopener">PDF / imprimir</a></div></div>'+
   '<div class="cr-scroll" tabindex="0" role="region" aria-label="Relação completa de ações"><p class="loading">Carregando registros...</p></div><div class="cr-total" aria-live="polite"></div><p class="muted cr-note">Os filtros globais e a pesquisa definem o recorte. Exportações incluem todas as linhas e as colunas selecionadas. Participações não representam pessoas distintas. Em 2024, na ausência do local de realização, é exibido o nome da cozinha participante, quando disponível. Datas em DD/MM/AAAA; intervalos preservam as datas inicial e final registradas. Ano e mês seguem a competência declarada na fonte; — indica data não disponível.</p>';
  const $=s=>el.querySelector(s),scroll=$('.cr-scroll'),search=$('.cr-search input'),columnMenu=$('.cr-column-options'),summary=$('.cr-summary'),total=$('.cr-total');
  function selected(){return result?result.columns.filter(c=>pref.columns===null?c.visible:pref.columns.includes(c.id)):[]}
  function persist(){try{localStorage.setItem('consolidated:'+type,JSON.stringify({version:2,columns:pref.columns}))}catch{}}
  function params(extra={}){return query({q:pref.q,sort:pref.sort,dir:pref.dir,...extra})}
  function disableExports(){for(const a of el.querySelectorAll('[data-format]')){a.removeAttribute('href');a.setAttribute('aria-disabled','true')}}
  function links(){for(const a of el.querySelectorAll('[data-format]')){const p=params({format:a.dataset.format});for(const c of selected())p.append('column',c.id);a.href='/api/consolidated/export?'+p.toString();a.removeAttribute('aria-disabled')}}
  function renderColumns(){const ids=new Set(selected().map(c=>c.id));columnMenu.innerHTML=result.columns.map(c=>'<label><input type="checkbox" data-column="'+esc(c.id)+'" '+(ids.has(c.id)?'checked':'')+(ids.size===1&&ids.has(c.id)?' disabled':'')+'><span>'+esc(c.label)+'</span></label>').join('')}
  function render(){const s=result.summary,cols=selected();
   summary.innerHTML=[['Ações',s.actions],['Participações',s.participants],['Municípios',s.cities]].map(([k,v])=>'<div><small>'+esc(k)+'</small><strong>'+fmt(v)+'</strong></div>').join('');
   const sl=scroll.scrollLeft,st=scroll.scrollTop;
   scroll.innerHTML='<table class="cr-table"><thead><tr>'+cols.map(c=>'<th scope="col" class="'+(c.numeric?'num':'')+'" aria-sort="'+(pref.sort===c.id?(pref.dir==='asc'?'ascending':'descending'):'none')+'"><button type="button" data-cr-sort="'+esc(c.id)+'">'+esc(c.label)+(pref.sort===c.id?(pref.dir==='asc'?' ↑':' ↓'):'')+'</button></th>').join('')+'</tr></thead><tbody>'+result.rows.map(r=>'<tr>'+cols.map(c=>'<td class="'+(c.numeric?'num': ['date','start','end'].includes(c.id)?'cr-date': ['ug','kitchenRaw','venue','address','sourceFile'].includes(c.id)?'cr-wrap':'')+'">'+esc(r[c.id]===''||r[c.id]==null?'—':c.id==='participants'?fmt(r[c.id]):r[c.id])+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+(!result.rows.length?'<p class="empty">Nenhuma ação encontrada no recorte.</p>':'');
   scroll.scrollLeft=sl;scroll.scrollTop=st;
   total.innerHTML='<strong>'+fmt(s.actions)+' ações</strong><span>Total do recorte: <b>'+fmt(s.participants)+' participações</b></span>';renderColumns();links()
  }
  async function load(){const n=++serial;result=null;disableExports();scroll.setAttribute('aria-busy','true');total.textContent='Atualizando relação...';summary.innerHTML='';scroll.innerHTML='<p class="loading">Carregando registros...</p>';
   try{const d=await api('/api/consolidated',params());if(!alive||n!==serial)return;result=d;if(pref.columns!==null){pref.columns=pref.columns.filter(id=>result.columns.some(c=>c.id===id));if(!pref.columns.length)pref.columns=null}persist();render()}
   catch(e){if(alive&&n===serial){result=null;scroll.innerHTML='<p class="error">'+esc(e.message)+'</p><button type="button" class="secondary cr-retry">Tentar novamente</button>';total.textContent='';summary.innerHTML=''}}
   finally{if(alive&&n===serial)scroll.removeAttribute('aria-busy')}
  }
  function closeFull(){if(dialog?.open)dialog.close()}
  function fullscreen(){
   if(dialog?.open){closeFull();return}
   marker=document.createComment('consolidated-position');el.before(marker);dialog=document.createElement('dialog');dialog.className='cr-dialog';dialog.setAttribute('aria-label',label[type]||label.all);document.body.append(dialog);dialog.append(el);$('.cr-expand').textContent='Sair da tela cheia';
   dialog.addEventListener('close',()=>{if(marker?.isConnected)marker.replaceWith(el);else el.remove();dialog?.remove();dialog=null;marker=null;$('.cr-expand').textContent='Tela cheia';if(alive)$('.cr-expand').focus()},{once:true});dialog.showModal();
  }
  function choose(ids){if(!ids.length)return;pref.columns=ids;persist();render()}
  el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
   if(b.matches('.cr-expand'))fullscreen();
   else if(b.matches('.cr-retry'))load();
   else if(b.matches('.cr-default')&&result){pref.columns=null;persist();render()}
   else if(b.matches('.cr-all')&&result)choose(result.columns.map(c=>c.id));
   else if(b.dataset.crSort){pref.dir=pref.sort===b.dataset.crSort&&pref.dir==='asc'?'desc':'asc';pref.sort=b.dataset.crSort;load()}
  });
  columnMenu.addEventListener('change',e=>{if(!result||!e.target.dataset.column)return;choose([...columnMenu.querySelectorAll('input:checked')].map(c=>c.dataset.column))});
  search.addEventListener('input',()=>{pref.q=search.value;serial++;result=null;disableExports();clearTimeout(timer);scroll.setAttribute('aria-busy','true');total.textContent='Atualizando relação...';timer=setTimeout(load,220)});
  active={destroy(){alive=false;serial++;clearTimeout(timer);if(dialog){const d=dialog;if(d.open)d.close();if(marker?.isConnected)marker.replaceWith(el);d.remove();}}};
  disableExports();load();
 }
 root.ConsolidatedRecords={mount,unmount};
})(globalThis);
