// Progressi: tonnellaggio, costanza, record, storico per esercizio. Solo lettura del diario.
import {byId} from './exercises.mjs';
import {e1rm,strengthSeries} from './progression.mjs';
import {days,monday,round,shift} from './util.mjs';
const live=a=>(a||[]).filter(x=>!x.deleted&&x.kind!=='riscaldamento');
/** kg realmente spostati: due manubri e due lati contano entrambi. */
export const tonnage=s=>{const e=byId(s.ex);if(!e||e.bw)return 0;return (s.kg||0)*s.reps*(e.unit==='kg per mano'?2:1)*(e.uni?2:1);};
export const total=sets=>live(sets).reduce((t,s)=>t+tonnage(s),0);
export function weekly(sets,today,n=8,extra=[]){
 const mon=monday(today),out=Array.from({length:n},(_,i)=>({week:shift(mon,-7*(n-1-i)),kg:0,sets:0,dates:new Set()}));
 for(const s of live(sets)){const i=n-1-Math.round(days(monday(s.date),mon)/7);if(i<0||i>=n)continue;out[i].kg+=tonnage(s);out[i].sets++;out[i].dates.add(s.date);}
 for(const d of extra){const i=n-1-Math.round(days(monday(d),mon)/7);if(i>=0&&i<n)out[i].dates.add(d);}
 return out.map(w=>({week:w.week,kg:Math.round(w.kg),sets:w.sets,sessions:w.dates.size}));
}
/** Settimane di fila con almeno due allenamenti. Quella in corso non interrompe la serie. */
export function streak(sets,today,extra=[]){const by=new Map();for(const s of [...live(sets),...extra.map(date=>({date}))]){const m=monday(s.date);if(!by.has(m))by.set(m,new Set());by.get(m).add(s.date);}
 let n=0,m=monday(today);if((by.get(m)?.size||0)>=2)n++;for(m=shift(m,-7);(by.get(m)?.size||0)>=2;m=shift(m,-7))n++;return n;}
/** Giorno per giorno, dal lunedì di n settimane fa: serie svolte. */
export function calendar(sets,today,n=12,extra=[]){const from=shift(monday(today),-7*(n-1)),c={};for(const s of live(sets))if(s.date>=from)c[s.date]=(c[s.date]||0)+1;for(const d of extra)c[d]||=1;
 return Array.from({length:n*7},(_,i)=>{const date=shift(from,i);return {date,sets:c[date]||0,future:date>today};});}
/** Ogni volta che il massimale stimato supera il migliore precedente. La prima seduta è la base, non un record. Macchine: palestra per palestra. */
export function records(sets){
 const best=new Map(),out=[];
 const by=new Map();for(const s of live(sets)){const e=byId(s.ex);if(!e||(s.rir??0)>4)continue;const v=e.bw?s.reps+(s.rir??0):s.reps+(s.rir??0)<=15?e1rm(s.kg,s.reps,s.rir??0):null;if(!v)continue;const k=s.ex+(e.unit==='kg macchina'?'|'+(s.gym||''):''),d=s.date+'#'+k,p=by.get(d);if(!p||v>p.v)by.set(d,{v,s,k});}
 for(const {v,s,k} of [...by.values()].sort((a,b)=>a.s.date.localeCompare(b.s.date))){const p=best.get(k);if(p==null)best.set(k,v);else if(v>p*1.005){out.push({date:s.date,ex:s.ex,value:round(v,1),prev:round(p,1),kg:s.kg,reps:s.reps});best.set(k,v);}}
 return out.reverse();
}
export function exercises(sets){const ids=[...new Set(live(sets).map(s=>s.ex))];
 return ids.map(id=>{const e=byId(id);if(!e)return null;const p=strengthSeries(e,live(sets));if(!p.length)return null;const best=Math.max(...p.map(x=>x.value));return {id,name:e.name,points:p,last:p.at(-1),best,change:p.length>1?round((p.at(-1).value/p[0].value-1)*100,1):null};}).filter(Boolean).sort((a,b)=>b.last.date.localeCompare(a.last.date)||b.points.length-a.points.length);}
export function history(id,sets,n=6){const by=new Map();for(const s of live(sets))if(s.ex===id){if(!by.has(s.date))by.set(s.date,[]);by.get(s.date).push(s);}
 return [...by].sort((a,b)=>b[0].localeCompare(a[0])).slice(0,n).map(([date,l])=>({date,sets:l.sort((a,b)=>a.n-b.n)}));}
/** Dischi per lato su un bilanciere da 20 kg. rest: chili che i dischi comuni non coprono. */
export function plates(kg,bar=20){if(kg<bar)return null;let left=round((kg-bar)/2,2);const out=[];for(const p of [20,15,10,5,2.5,1.25])while(left>=p-1e-9){out.push(p);left=round(left-p,2);}return {out,rest:left};}

/** Diario completo: un elemento per giorno, dal più recente. Comprende sedute senza serie registrate e giornate di solo cardio. */
export function journal(sets,sessions){const by=new Map(),at=d=>{if(!by.has(d))by.set(d,{date:d,sessions:[],sets:[]});return by.get(d);};
 for(const s of (sessions||[]))if(!s.deleted&&['conclusa','cardio'].includes(s.status))at(s.date).sessions.push(s);for(const s of sets)if(!s.deleted)at(s.date).sets.push(s);
 return [...by.values()].sort((a,b)=>b.date.localeCompare(a.date)).map(d=>{const ex=new Map();for(const s of d.sets.sort((a,b)=>(a.kind?0:1)-(b.kind?0:1)||a.n-b.n)){if(!ex.has(s.ex))ex.set(s.ex,[]);ex.get(s.ex).push(s);}return {...d,exercises:[...ex].map(([id,l])=>({id,sets:l})),work:live(d.sets).length,kg:Math.round(total(d.sets))};});}
