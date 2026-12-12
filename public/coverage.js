'use strict';
(function(root){
 const total=184;
 const monthIndex=id=>Number(id.slice(0,4))*12+Number(id.slice(5,7))-1;
 const periodLabel=(id)=>{const m=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];return m[Number(id.slice(5,7))-1]+'/'+id.slice(0,4)};
 function analyze(rows){
  const ordered=rows.slice().sort((a,b)=>a.id.localeCompare(b.id));
  const points=[];let prev=0;
  for(const r of ordered){
   const cities=r.cities;
   points.push({...r,newCities:cities-prev,pct:cities/total*100});
   prev=cities;
  }
  const last=points.at(-1),year=last?.id.slice(0,4)||null;
  const yearStart=year?points.filter(p=>p.id.slice(0,4)<year).at(-1)?.cities||0:0;
  const peak=points.reduce((best,p)=>!best||p.newCities>best.newCities?p:best,null);
  const halfway=points.find(p=>p.cities>=total/2)||null;
  return {points,cities:last?.cities||0,pct:(last?.cities||0)/total*100,year,yearGain:(last?.cities||0)-yearStart,peak:peak?.newCities>0?peak:null,halfway,remaining:total-(last?.cities||0),total};
 }
 function axisIndices(points,max=6){
  if(points.length<=max)return points.map((_,i)=>i);
  return [...new Set(Array.from({length:max},(_,i)=>Math.round(i*(points.length-1)/(max-1))))];
 }
 const api={analyze,monthIndex,periodLabel,axisIndices,total};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.CoverageAnalytics=api;
})(typeof globalThis!=='undefined'?globalThis:this);
