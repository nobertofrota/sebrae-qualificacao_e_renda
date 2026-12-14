'use strict';
function validISO(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value?value:null;
}
function iso(y,m,d){return validISO(String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0'))}
function br(value){return value?value.split('-').reverse().join('/'):''}
function actionDate(record){
 let start=validISO(record.start),end=validISO(record.end),discrete=false;
 // Recupera apenas a forma inequívoca "13 e 14.03" (com observação opcional).
 // Não interpreta intervalos invertidos ou atribui datas sem evidência.
 const match=String(record.period??'').trim().match(/^(\d{1,2})\s+e\s+(\d{1,2})[./](\d{1,2})(?:\s*\([^)]*\))?$/i);
 if(match){
  const a=iso(record.year,Number(match[3]),Number(match[1])),b=iso(record.year,Number(match[3]),Number(match[2]));
  if(a&&b&&b>=a&&(!start||start===a)&&(!end||end===b)){start=a;end=b;discrete=true}
 }
 if(start&&end&&end<start)end=null;
 const conflict=Boolean(start&&(Number(start.slice(0,4))!==record.year||Number(start.slice(5,7))!==record.month));
 return {start,end,display:start?(end&&end!==start?br(start)+(discrete?' e ':' a ')+br(end):br(start)):'',conflict};
}
module.exports={actionDate,br};
