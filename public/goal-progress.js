'use strict';
(function(root){
 function progress(goal,actual){
  const valid=Number.isFinite(goal)&&goal>0&&Number.isFinite(actual)&&actual>=0;
  if(!valid)return {valid:false,pct:null,width:0,tone:'neutral',status:'Sem meta válida',delta:null};
  const pct=actual/goal*100,delta=actual-goal;
  const [tone,status]=delta>0?['success','Meta superada']:delta===0?['success','Meta atingida']:pct>=95?['near','Muito próxima da meta']:pct>=80?['pending','Meta parcialmente atingida']:['low','Meta abaixo de 80%'];
  return {valid:true,pct,width:Math.min(100,pct),tone,status,delta};
 }
 const api={progress};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.GoalProgress=api;
})(typeof globalThis!=='undefined'?globalThis:this);
