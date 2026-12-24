// Prontezza muscolare e scelta della seduta. Regola di progetto ('recovery-model'): orienta la rotazione, non è una misura.
import {MUSCLES,byId} from './exercises.mjs';
import {clamp,monday,round,weekday} from './util.mjs';
import {volumeOf} from './planner.mjs';
const HALF={petto:30,dorsali:30,trapezi:26,quadricipiti:34,femorali:34,glutei:32};
const effort=rir=>rir==null?1:rir<=0?1.3:rir===1?1.12:rir<=3?1:.75;
const at=s=>Date.parse(s.at||s.date+'T18:00:00');
export function readiness(sets,now,factor={}){
 const f=Object.fromEntries(Object.keys(MUSCLES).map(m=>[m,0]));
 for(const s of sets){if(s.deleted||s.kind==='riscaldamento')continue;const h=(now-at(s))/36e5;if(!(h>=0&&h<=168))continue;const e=byId(s.ex);if(!e)continue;
  for(const [m,c] of Object.entries(e.m))f[m]+=c*effort(s.rir)*.5**(h/((HALF[m]||22)*(factor[m]||1)));}
 return Object.fromEntries(Object.entries(f).map(([m,v])=>[m,Math.round(100*Math.exp(-v/9))]));
}
/** I tuoi indolenzimenti correggono la velocità di recupero di ogni muscolo (0,8–1,5). */
export function personalFactor(sets,checkins){
 const out={};
 for(const c of [...checkins].filter(c=>!c.deleted&&c.sore).sort((a,b)=>a.date.localeCompare(b.date))){
  const r=readiness(sets.filter(s=>s.date<c.date),Date.parse(c.at||c.date+'T09:00:00'),out);
  for(const m of Object.keys(MUSCLES)){const s=c.sore[m]??0;if(s>=2&&r[m]>=70)out[m]=clamp((out[m]||1)+.08,.8,1.5);else if(s===0&&r[m]<60)out[m]=clamp((out[m]||1)-.04,.8,1.5);}
 }
 return out;
}
/** Check-in: sonno in ore, energia e stress 1–5. */
export function dayState(c,signals=0){
 if(!c)return {level:'normale',score:null,rirPlus:0,ease:0,text:'Nessun check-in: seguo il programma.'};
 let s=100;if(c.sleep!=null)s-=Math.max(0,7-c.sleep)*9;if(c.energy!=null)s-=(3-c.energy)*12;if(c.stress!=null)s-=Math.max(0,c.stress-3)*8;s=clamp(Math.round(s-signals),0,100);
 if(c.pain)return {level:'dolore',score:s,rirPlus:2,ease:1,text:'Hai segnalato dolore: salta i movimenti che lo provocano. Se dura più di qualche giorno, sentiti con un medico.'};
 if(s<60)return {level:'leggera',score:s,rirPlus:1,ease:1,text:'Recupero basso: una serie in meno per esercizio e più margine. La seduta vale lo stesso.'};
 if(s<80)return {level:'prudente',score:s,rirPlus:1,ease:0,text:'Recupero parziale: stesse serie, un po’ più lontano dal limite.'};
 return {level:'piena',score:s,rirPlus:0,ease:0,text:'Sei pronto: si lavora come da programma.'};
}
/** Rotazione dinamica: tra le sedute della settimana ancora da fare sceglie quella con i muscoli più pronti. */
export function chooseSession({plan,sessions,date,ready}){
 const mon=monday(date),done=new Set(sessions.filter(s=>!s.deleted&&s.plan===plan.id&&s.status==='conclusa'&&monday(s.date)===mon).map(s=>s.key)),today=weekday(date);
 const list=plan.sessions.filter(s=>!done.has(s.key)).map(s=>{const v=volumeOf([s]),tot=Object.values(v).reduce((t,x)=>t+x.sets,0)||1;
  const fresh=Math.round(Object.entries(v).reduce((t,[m,x])=>t+x.sets*ready[m],0)/tot);
  return {...s,fresh,late:s.day<today,planned:s.day===today,score:fresh+(s.day===today?14:0)+(s.day<today?8:0)};}).sort((a,b)=>b.score-a.score);
 const trained=sessions.some(s=>!s.deleted&&s.date===date&&s.status==='conclusa'),planned=plan.sessions.some(s=>s.day===today)&&!trained;
 const best=list[0]||null,behind=list.filter(s=>s.late).length>0,slots=plan.sessions.filter(s=>s.day>=today).length;
 const train=!!best&&!trained&&(planned||behind&&list.length>slots)&&best.fresh>=45;
 let reason;
 if(trained)reason='Seduta di oggi conclusa: adesso il muscolo si costruisce riposando.';
 else if(!best)reason='Hai completato tutte le sedute della settimana.';
 else if(train)reason=best.planned?'È la seduta prevista oggi, muscoli pronti al '+best.fresh+'%.':'Ruoto il programma: questi muscoli sono i più pronti ('+best.fresh+'%).';
 else reason=best.fresh<45?'I muscoli in programma non hanno ancora recuperato: oggi conviene riposare o camminare.':'Oggi è previsto riposo.';
 return {train,best,list,done:[...done],reason};
}
export const weekVolume=(sets,date)=>{const mon=monday(date),v=Object.fromEntries(Object.keys(MUSCLES).map(m=>[m,0]));
 for(const s of sets){if(s.deleted||s.kind==='riscaldamento'||s.date<mon||s.date>date)continue;for(const [m,c] of Object.entries(byId(s.ex)?.m||{}))v[m]+=c;}
 return Object.fromEntries(Object.entries(v).map(([m,x])=>[m,round(x,1)]));};
