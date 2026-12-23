// Utilità condivise: date locali come 'YYYY-MM-DD', numeri tolleranti alla virgola, statistica robusta.
export const num=v=>{if(v==null||String(v).trim()==='')return null;const x=Number(String(v).replace(',','.'));return Number.isFinite(x)?x:null;};
export const round=(v,d=0)=>v==null?null:Math.round(v*10**d)/10**d;
export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export const shift=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*864e5).toISOString().slice(0,10);
export const validDay=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T12:00:00Z'))&&shift(d,0)===d;
export const days=(a,b)=>Math.round((Date.parse(b+'T12:00:00Z')-Date.parse(a+'T12:00:00Z'))/864e5);
export const weekday=d=>(new Date(d+'T12:00:00Z').getUTCDay()+6)%7; // 0 = lunedì
export const monday=d=>shift(d,-weekday(d));
export const median=a=>{const b=[...a].sort((x,y)=>x-y),i=Math.floor(b.length/2);return b.length?(b.length%2?b[i]:(b[i-1]+b[i])/2):null;};
export const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
/** Theil–Sen: mediana delle pendenze tra coppie; un singolo valore anomalo non piega la tendenza. */
export function trend(points,{from='0000-00-00',minPoints=6,minSpan=14}={}){
 const p=points.filter(x=>x.date>=from).sort((a,b)=>a.date.localeCompare(b.date)),span=p.length>1?days(p[0].date,p.at(-1).date):0;
 const base={samples:p.length,span,needPoints:Math.max(0,minPoints-p.length),needDays:Math.max(0,minSpan-span)};
 if(p.length<minPoints||span<minSpan)return {...base,ready:false,perWeek:null,start:null,now:null};
 const s=[];for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++){const d=days(p[i].date,p[j].date);if(d>0)s.push((p[j].value-p[i].value)/d);}
 const k=median(s),q=median(p.map(x=>x.value-k*days(p[0].date,x.date)));
 return {...base,ready:true,perWeek:round(k*7,3),start:round(q,2),now:round(q+k*span,2)};
}
