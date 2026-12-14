'use strict';
const years=[2024,2025,2026];
const analytical=new Set(['seminario','trilha']);
function total(values,unit){return unit==='BRL'?values.reduce((s,v)=>s+Math.round((v??0)*100),0)/100:values.reduce((s,v)=>s+(v??0),0)}
function buildExecutionSummary(institution,goals,records){
 const byId=new Map(goals.map(g=>[g.id,g]));
 return institution.executionSummary.map(group=>{
  const goal=byId.get(group.id);
  if(!goal)throw Error('Modalidade institucional não encontrada: '+group.id);
  const hours=goal.unit==='horas',actual=Number.isFinite(goal.actual)?goal.actual:total(goal.years);
  const rows=[{id:hours?'hours':'actions',label:hours?'Horas realizadas':'Ações realizadas',unit:hours?'hours':undefined,years:goal.years.slice(),goal:goal.goal,total:actual,pct:goal.goal>0?100*actual/goal.goal:null},...group.indicators.map(indicator=>{
   const values=indicator.id==='participants'&&analytical.has(group.id)&&Array.isArray(records)?years.map(year=>records.reduce((sum,r)=>sum+(r.type===group.id&&r.year===year?r.participants:0),0)):indicator.years.slice();
   return {...indicator,years:values};
  })];
  return {id:group.id,name:group.name,rows:rows.map(r=>({...r,total:r.total??total(r.years,r.unit)}))};
 });
}
module.exports={buildExecutionSummary};
