'use strict';
(function(root){
 const fold=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const search=(options,q)=>options.filter(o=>fold(o.name).includes(fold(q)));
 const summarize=(options,selected,placeholder)=>!selected.length?placeholder:selected.length===1?(options.find(o=>String(o.id)===String(selected[0]))?.name||String(selected[0])):selected.length+' selecionados';
 const same=(a,b)=>a.length===b.length&&a.every(v=>b.includes(v));
 const toggleVisible=(selected,options)=>{const ids=options.map(o=>String(o.id));return ids.every(id=>selected.includes(id))?selected.filter(v=>!ids.includes(v)):[...new Set([...selected,...ids])]};
 let active=null;
 class MultiSelect{
  constructor(el,{options,selected,onApply}){
   Object.assign(this,{el,options,selected:selected.map(String),onApply});
   this.trigger=el.querySelector('.ms-trigger');this.pop=el.querySelector('.ms-popup');this.input=el.querySelector('.ms-search');this.list=el.querySelector('.ms-options');this.count=el.querySelector('.ms-count');this.all=el.querySelector('.ms-all');this.clear=el.querySelector('.ms-clear');
   this.trigger.addEventListener('click',()=>this.pop.hidden?this.open():this.close(true));
   this.input.addEventListener('input',()=>this.render());
   this.list.addEventListener('change',e=>{if(!e.target.matches('input[type=checkbox]'))return;const id=e.target.value;this.draft=e.target.checked?[...new Set([...this.draft,id])]:this.draft.filter(x=>x!==id);this.update()});
   this.all.addEventListener('click',()=>{this.draft=toggleVisible(this.draft,search(this.options,this.input.value));this.render()});
   this.clear.addEventListener('click',()=>{this.draft=[];this.render()});
   el.querySelector('.ms-cancel').addEventListener('click',()=>this.close(true));
   el.querySelector('.ms-apply').addEventListener('click',()=>{const next=this.draft.slice();this.close(true);if(!same(this.selected,next))this.onApply(next)});
   el.addEventListener('keydown',e=>{if(e.key==='Escape'&&!this.pop.hidden){e.preventDefault();e.stopPropagation();this.close(true)}});
   el.addEventListener('focusout',e=>{if(!this.pop.hidden&&e.relatedTarget&&!el.contains(e.relatedTarget))this.close(false)});
   this.outside=e=>{if(!this.el.contains(e.target))this.close(false)};
   this.reposition=()=>this.position();
  }
  open(){if(active&&active!==this)active.close(false);active=this;this.draft=this.selected.slice();this.input.value='';this.pop.hidden=false;this.trigger.setAttribute('aria-expanded','true');this.render();this.position();document.addEventListener('pointerdown',this.outside,true);window.addEventListener('resize',this.reposition);this.input.focus({preventScroll:true})}
  position(){if(this.pop.hidden)return;this.pop.style.left='0';this.pop.style.top='calc(100% + 6px)';this.pop.style.bottom='auto';const r=this.pop.getBoundingClientRect(),m=12;this.pop.style.left=(r.right>innerWidth-m?innerWidth-m-r.right:r.left<m?m-r.left:0)+'px';const a=this.trigger.getBoundingClientRect();if(r.bottom>innerHeight-m&&a.top>r.height+m){this.pop.style.top='auto';this.pop.style.bottom='calc(100% + 6px)'}}
  close(focus){this.pop.hidden=true;this.trigger.setAttribute('aria-expanded','false');document.removeEventListener('pointerdown',this.outside,true);window.removeEventListener('resize',this.reposition);if(active===this)active=null;if(focus&&this.trigger.isConnected)this.trigger.focus()}
  render(){const rows=search(this.options,this.input.value),chosen=new Set(this.draft);this.list.innerHTML=rows.length?rows.map(o=>'<label class="ms-option"><input type="checkbox" value="'+esc(o.id)+'" '+(chosen.has(String(o.id))?'checked':'')+'><span>'+esc(o.name)+'</span></label>').join(''):'<p class="ms-empty">Nenhuma opção encontrada.</p>';this.update()}
  update(){const rows=search(this.options,this.input.value),set=new Set(this.draft);this.count.textContent=this.draft.length?this.draft.length+' selecionado(s)':'Sem seleção = todos';this.all.textContent=rows.length&&rows.every(o=>set.has(String(o.id)))?'Desmarcar visíveis':this.input.value?'Selecionar resultados':'Selecionar todos';this.all.disabled=!rows.length;this.clear.disabled=!this.draft.length;for(const input of this.list.querySelectorAll('input'))input.checked=set.has(input.value)}
  static closeActive(){if(active)active.close(false)}
  static markup(field,label,options,selected,placeholder){
   const text=summarize(options,selected,placeholder),id='ms-'+field;
   return '<div class="ms-field" data-multiselect="'+esc(field)+'"><span class="ms-label" id="'+id+'-label">'+esc(label)+'</span><button type="button" class="ms-trigger'+(selected.length?' selected':'')+'" aria-expanded="false" aria-controls="'+id+'-popup" aria-labelledby="'+id+'-label '+id+'-value" title="'+esc(text)+'"><span id="'+id+'-value" class="ms-value">'+esc(text)+'</span><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button><div class="ms-popup" id="'+id+'-popup" role="group" aria-labelledby="'+id+'-label" hidden><input class="ms-search" type="search" placeholder="Buscar..." aria-label="Buscar '+esc(label)+'" autocomplete="off"><div class="ms-tools"><button type="button" class="ms-all">Selecionar todos</button><button type="button" class="ms-clear">Limpar</button></div><div class="ms-options"></div><div class="ms-count" aria-live="polite"></div><div class="ms-footer"><button type="button" class="secondary ms-cancel">Cancelar</button><button type="button" class="primary ms-apply">Aplicar</button></div></div></div>'
  }
 }
 const api={MultiSelect,search,summarize,same,toggleVisible};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.FilterSelect=api;
})(typeof globalThis!=='undefined'?globalThis:this);
