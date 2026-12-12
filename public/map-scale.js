'use strict';
// Quantis de municípios com valores positivos. Empates nunca são divididos.
(function(root){
 const palette=['#b9dcf2','#80b9df','#4596cc','#1474b5','#004779'];
 const colors={none:'#e1e5e9',zero:'#f3edd4',covered:'#0066b3'};
 function buildScale(rows,metric){
  if(!['coverage','actions','participants'].includes(metric))throw Error('Indicador cartográfico inválido');
  const value=r=>Number(r[metric])||0;
  const covered=rows.filter(r=>r.actions>0);
  const positives=covered.map(value).filter(v=>v>0).sort((a,b)=>a-b);
  const bounds=metric==='coverage'||!positives.length?[]:[...new Set([1,2,3,4,5].map(i=>positives[Math.ceil(positives.length*i/5)-1]))];
  const classes=bounds.map((max,i)=>{
    const min=i?bounds[i-1]+1:positives[0];
    const color=palette[bounds.length===1?2:Math.round(i*4/(bounds.length-1))];
    return {min,max,color,count:positives.filter(v=>v>=min&&v<=max).length};
  });
  const colorFor=r=>{
   if(!r||!(r.actions>0))return colors.none;
   if(metric==='coverage')return colors.covered;
   const v=value(r);
   if(v<=0)return colors.zero;
   return (classes.find(c=>v<=c.max)||classes.at(-1))?.color||colors.zero;
  };
  const none=rows.length-covered.length,zero=covered.filter(r=>value(r)<=0).length;
  return {metric,classes,colorFor,none,zero,covered:covered.length,colors};
 }
 const api={buildScale,colors,palette};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;
 else root.CearaMapScale=api;
})(typeof globalThis!=='undefined'?globalThis:this);
