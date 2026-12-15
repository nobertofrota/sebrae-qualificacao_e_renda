'use strict';
function key(v){return String(v??'').normalize('NFKD').replace(/\p{M}|\p{Cf}/gu,'').toLowerCase().replace(/[.,\-–—]/g,' ').replace(/\s*\/\s*/g,' / ').replace(/\s+/g,' ').trim()}
function plain(v){return key(v).replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ')}
const stop=new Set('a o as os de da do das dos e em no na para por com cozinha cozinhas solidaria social comunitaria comunitario associacao assoc instituto centro projeto comunidade conselho moradores grupo organizacao ong entidade beneficente'.split(' '));
const unique=a=>[...new Set(a.filter(Boolean))];
function tokens(v,city=''){const c=new Set(plain(city).split(' '));return unique(plain(v).split(' ').filter(t=>t&&!stop.has(t)&&!c.has(t)))}
function levenshtein(a,b){a=plain(a);b=plain(b);let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(prev[j]+1,row[j-1]+1,prev[j-1]+Number(a[i-1]!==b[j-1]));prev=row}return prev[b.length]}
function jaroWinkler(a,b){a=plain(a);b=plain(b);if(a===b)return 1;if(!a||!b)return 0;const span=Math.max(0,Math.floor(Math.max(a.length,b.length)/2)-1),ma=Array(a.length).fill(false),mb=Array(b.length).fill(false);let m=0;for(let i=0;i<a.length;i++)for(let j=Math.max(0,i-span);j<Math.min(b.length,i+span+1);j++)if(!mb[j]&&a[i]===b[j]){ma[i]=mb[j]=true;m++;break}if(!m)return 0;const x=[...a].filter((_,i)=>ma[i]),y=[...b].filter((_,i)=>mb[i]),t=x.filter((v,i)=>v!==y[i]).length/2;const j=(m/a.length+m/b.length+(m-t)/m)/3;let l=0;while(l<4&&a[l]&&a[l]===b[l])l++;return j>.7?j+l*.1*(1-j):j}
function compound(v){return /\/|;|\be\s+cozinha\b/i.test(String(v))||/\bcozinhas\b.*\be\b/i.test(String(v))}
function address(v){return plain(v).replace(/\b(?:avenida|av|rua|r|travessa|tv|endereco|numero|n|ce|ceara|brasil)\b/g,' ').replace(/\s+/g,' ').trim()}
function strongAddress(a,b){const x=address(a),y=address(b);return x.length>=12&&y.length>=12&&/\b[1-9]\d*\b/.test(x)&&/\b[1-9]\d*\b/.test(y)&&!/\b(?:area rural|zona rural|s n)\b/.test(x)&&!/\b(?:area rural|zona rural|s n)\b/.test(y)&&(x===y||(' '+x+' ').includes(' '+y+' ')||(' '+y+' ').includes(' '+x+' '))}
function acronyms(name,city){const t=tokens(name,city),explicit=(String(name).match(/\b[A-Z][A-Z0-9]{3,11}\b/g)||[]).map(s=>s.toLowerCase()).filter(s=>t.includes(s)&&!stop.has(s));const last=String(name).match(/(?:[-–—(]\s*)([A-Za-z][A-Za-z0-9]{3,11})\s*\)?$/);if(last&&t.includes(last[1].toLowerCase()))explicit.push(last[1].toLowerCase());return unique([...explicit,t.length>=4?t.map(x=>x[0]).join(''):''])}
function features(a,b){
 const x=plain(a.name),y=plain(b.name),ta=tokens(a.name,a.city),tb=tokens(b.name,b.city),common=ta.filter(t=>tb.includes(t)),union=unique([...ta,...tb]),jaccard=common.length/Math.max(1,union.length),contain=common.length/Math.max(1,Math.min(ta.length,tb.length)),sameCity=a.city===b.city;
 const aa=a.addresses||[],bb=b.addresses||[],sameAddress=aa.some(v=>bb.some(w=>strongAddress(v,w)));
 const sameUG=(a.ugs||[]).some(v=>v&& (b.ugs||[]).some(w=>key(v)===key(w)));
 const sameVenue=(a.venues||[]).some(v=>v&&plain(v).length>10&&(b.venues||[]).some(w=>plain(v)===plain(w)));
 const ac=acronyms(a.name,a.city),bc=acronyms(b.name,b.city),sig=unique([...ac.filter(t=>bc.includes(t)||tb.includes(t)),...bc.filter(t=>ta.includes(t))]).filter(t=>t.length>=4);
 const lev=1-levenshtein(x,y)/Math.max(1,x.length,y.length),jw=jaroWinkler(x,y);
 const mixed=compound(a.name)||compound(b.name),distinctive=common.filter(t=>t.length>=4&&!/^\d+$/.test(t)),coreEqual=ta.length>=2&&tb.length>=2&&jaccard===1;
 // Scores are evidence, not probabilities. No fuzzy-only or address-only merge.
 const high=sameCity&&!mixed&&sameAddress&&coreEqual&&distinctive.length>=2;
 const medium=(sameCity&&(sig.length>0||sameAddress&&(jaccard>=.25||jw>=.78)||distinctive.length>=2&&contain>=.75||lev>=.88||jw>=.94&&jaccard>=.30))||(!sameCity&&sameAddress&&(coreEqual||lev>=.92||sig.length>0));
 const low=sameCity&&(sameAddress||jw>=.88&&lev>=.67||distinctive.length>=2&&contain>=.5||sameVenue);
 const confidence=high?'alta':medium?'media':low?'baixa':null;
 return {sameCity,sameAddress,sameUG,sameVenue,compound:mixed,lev:Number(lev.toFixed(3)),jw:Number(jw.toFixed(3)),jaccard:Number(jaccard.toFixed(3)),contain:Number(contain.toFixed(3)),common,sig,confidence,reason:high?'Núcleo distintivo idêntico e endereço específico coincidente.':medium?'Indícios textuais/contextuais; requer revisão humana.':low?'Evidência insuficiente para consolidação.':'Sem candidato relevante.'}
}
module.exports={key,plain,tokens,levenshtein,jaroWinkler,compound,strongAddress,features,unique};
