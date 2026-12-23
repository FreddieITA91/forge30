// Obiettivo per ogni serie e correzione immediata dopo ogni serie registrata.
import {round,clamp,median,days} from './util.mjs';
export const e1rm=(kg,reps,rir=0)=>kg>0&&reps>0?kg*(1+Math.min(reps+Math.max(0,rir??0),20)/30):null;
const loadFor=(max,reps,rir)=>max/(1+(reps+rir)/30);
export const snap=(kg,step,mode='round')=>step>0?round(Math.max(step,Math[mode](kg/step+(mode==='floor'?1e-9:0))*step),2):0;
const valid=s=>!s.deleted&&s.reps>0&&s.kind!=='riscaldamento';
// I kg di una macchina non sono confrontabili tra palestre diverse (regola ereditata da CUT30).
const sameGym=(ex,s,gym)=>ex.unit!=='kg macchina'||!gym||!s.gym||s.gym===gym;
export function lastSession(ex,sets,before,gym=null){
 const rows=sets.filter(s=>valid(s)&&s.ex===ex.id&&sameGym(ex,s,gym)&&s.date<before&&days(s.date,before)<=90),d=rows.map(s=>s.date).sort().at(-1);
 return d?{date:d,sets:rows.filter(s=>s.date===d).sort((a,b)=>a.n-b.n)}:null;
}
/** Miglior massimale stimato per seduta: serve alle tendenze, non a testare massimali. */
export function strengthSeries(ex,sets){const by=new Map();
 if(ex.unit==='kg macchina'){const g=new Map();for(const s of sets)if(valid(s)&&s.ex===ex.id&&s.gym){if(!g.has(s.gym))g.set(s.gym,new Set());g.get(s.gym).add(s.date);}
  const main=[...g].sort((a,b)=>b[1].size-a[1].size)[0]?.[0];sets=sets.filter(s=>sameGym(ex,s,main));}
 for(const s of sets){if(!valid(s)||s.ex!==ex.id)continue;const v=ex.bw?s.reps+(s.rir??0):s.reps+(s.rir??0)<=15?e1rm(s.kg,s.reps,s.rir??0):null;if(v&&v>(by.get(s.date)||0))by.set(s.date,v);}
 return [...by].map(([date,value])=>({date,value:round(value,1)})).sort((a,b)=>a.date.localeCompare(b.date));}
const LEVEL={principiante:.65,intermedio:1,avanzato:1.2};
/**
 * Piano serie per serie. action: calibra | aumenta | ripetizione | consolida | riduci | ripresa | scarico
 */
export function planSets({ex,item,sets,date,profile,rir,deload=false,ease=0,gym=null,push=false,strong=false}){
 const t=basePlan({ex,item,sets,date,profile,rir,deload,ease,gym});
 // L'ultima serie degli esercizi sicuri può arrivare al limite tecnico (evidenza 'nearfail').
 if(push&&t.last&&t.rows.length>1&&!['calibra','ripresa','scarico','riduci'].includes(t.action)){const r=t.rows.at(-1);r.rir=0;r.push=true;r.reps+=Math.min(rir,2);}
 // Record da battere: quante ripetizioni servono oggi, con questo carico, per superare il miglior massimale stimato degli ultimi 90 giorni.
 if(!deload&&t.last){const old=sets.filter(s=>valid(s)&&s.ex===ex.id&&sameGym(ex,s,gym)&&s.date<date&&days(s.date,date)<=90&&(s.rir??0)<=4),best=Math.max(0,...old.map(s=>ex.bw?s.reps+(s.rir??0):e1rm(s.kg,s.reps,s.rir)||0)),r=t.rows[0];
  if(best){const need=ex.bw?Math.floor(best)+1-r.rir:Math.ceil(30*(best*1.005/r.kg-1)-r.rir);
   if(need>=item.reps[0]&&need<=r.reps+2){t.record={reps:need,kg:r.kg,rir:r.rir};if(strong&&need===r.reps+1){r.reps=need;t.why+=' Oggi sei in forma: una in più per il record.';}}}}
 return t;
}
function basePlan({ex,item,sets,date,profile,rir,deload,ease,gym}){
 const [lo,hi]=item.reps,count=deload?Math.max(1,Math.ceil(item.sets/2)):Math.max(1,item.sets-ease),last=lastSession(ex,sets,date,gym);
 const make=(kg,reps,action,why)=>({action,why,rir,kg,rows:Array.from({length:count},(_,i)=>({n:i+1,kg,reps:Array.isArray(reps)?reps[i]??reps.at(-1):reps,rir})),last});
 if(!last){
  if(ex.bw)return make(0,lo,'calibra','Prima volta: fermati a '+rir+' ripetizioni dal limite. Da qui il motore impara il tuo livello.');
  const known=profile.lifts?.[ex.id];
  if(known){const kg=snap(loadFor(e1rm(known.kg,known.reps,0)*.95,Math.round((lo+hi)/2),rir),ex.step,'floor');return make(kg,Math.round((lo+hi)/2),'calibra','Carico calcolato da quello che sollevi già.');}
  const kg=ex.start?snap((profile.strength||1)*profile.weight*ex.start*LEVEL[profile.level]*(profile.sex==='f'?.62:1)*(profile.age>50?.85:1),ex.step,'floor'):ex.step;
  return make(kg,hi,'calibra','Carico di partenza prudente. Dopo la prima serie il motore lo corregge.');
 }
 const kg=Math.max(...last.sets.map(s=>s.kg||0)),work=last.sets.filter(s=>(s.kg||0)===kg),reps=work.map(s=>s.reps),rirs=work.filter(s=>!s.push).map(s=>s.rir).filter(v=>v!=null),room=rirs.length?Math.min(...rirs):null;
 const gap=days(last.date,date);
 if(deload)return make(kg,lo,'scarico','Meno serie, stesso carico: smaltisci fatica e conservi la forza.');
 if(gap>21&&!ex.bw)return make(snap(kg*.9,ex.step),lo,'ripresa','Fermo da '+gap+' giorni: riparti leggermente più basso, in un paio di sedute recuperi.');
 const under=reps.filter(r=>r<lo).length>=Math.ceil(reps.length/2),coarse=ex.step/kg>.1,goal=coarse?hi+2:hi,all=work.length>=Math.min(item.sets,2)&&reps.every(r=>r>=goal);
 if(ex.bw){const next=reps.map(r=>r+(room===null||room>=rir?1:0));return make(0,next,next[0]>reps[0]?'ripetizione':'consolida',next[0]>reps[0]?'Una ripetizione in più per serie.':'Eri già al limite: stesse ripetizioni, più pulite.');}
 if(room!==null&&room>=rir+2&&!under){const max=median(work.map(s=>e1rm(s.kg,s.reps,s.rir>=5?7:s.rir??rir))),m=Math.round((lo+hi)/2),next=Math.min(snap(loadFor(max*.97,m,rir),ex.step,room>=5?'round':'floor'),snap(kg*1.2,ex.step,'ceil'));
  if(next>kg)return make(next,m,'aumenta','L’ultima volta avevi molto margine: il carico sale fino al livello giusto per te.');}
 if(under)return make(snap(kg*.93,ex.step,'floor'),lo,'riduci','L’ultima volta sei sceso sotto '+lo+' ripetizioni: meno carico, più qualità.');
 if(all&&(room===null||room>=Math.min(rir,1))){const up=round(kg+ex.step,2),max=median(work.map(s=>e1rm(s.kg,s.reps,s.rir??1)));
  return make(up,clamp(Math.floor(30*(max/up-1)-rir),lo,hi),'aumenta','Tutte le serie a '+goal+' ripetizioni: +'+String(ex.step).replace('.',',')+' kg.');}
 if(room!==null&&room<rir-1)return make(kg,reps.map(r=>clamp(r,lo,hi)),'consolida','L’ultima volta eri più vicino al limite del previsto: ripeti e lascia '+rir+' di margine.');
 return make(kg,reps.map(r=>clamp(r+1,lo,Math.max(hi,goal))),'ripetizione','Stesso carico, una ripetizione in più per serie.');
}
/** Dopo ogni serie: cosa fare nella prossima e quanto riposare. */
export function nextSet({ex,item,target,done}){
 const last=done.at(-1);if(!last)return null;
 const [lo,hi]=item.reps,n=done.length+1,plan=target.rows[n-1]||null,finished=n>target.rows.length,rir=last.rir??target.rir,want=plan?.rir??target.rir,push=!!plan?.push;
 let rest=item.rest;const why=[];
 if(rir<=0){rest+=30;why.push('Sei arrivato al limite: recupero più lungo.');}
 const prev=done.at(-2);if(prev&&prev.kg===last.kg&&last.reps<prev.reps*.75){rest+=30;why.push('Ripetizioni in calo netto: ti serve più recupero.');}
 rest=clamp(rest,75,240);
 if(finished)return {finished,rest,why:why.join(' ')};
 if(ex.bw)return {finished,n,kg:0,reps:Math.max(1,Math.min(plan.reps,last.reps+rir-want)),rir:want,push,rest,change:'same',why:why.join(' ')};
 // capacità attesa alla prossima serie: circa una ripetizione in meno per fatica
 const capacity=last.reps+rir-1,expected=capacity-want;let kg=last.kg,reps=clamp(expected,lo,Math.max(hi,plan.reps)),change='same';
 if(expected>=hi+2||!push&&rir>=want+2&&(target.action==='calibra'||last.reps>=hi)){const ideal=snap(loadFor(e1rm(last.kg,last.reps,rir>=5?7:rir)*.97,Math.round((lo+hi)/2),want),ex.step,rir>=5?'round':'floor');
  if(ideal>last.kg){kg=Math.min(ideal,snap(last.kg*1.25,ex.step,'ceil'));reps=Math.round((lo+hi)/2);change='up';why.push('Troppo leggero: avevi '+(rir>=5?'almeno 5':'circa '+rir)+' ripetizioni di margine.');}}
 else if(expected<lo){const ideal=snap(loadFor(e1rm(last.kg,last.reps,rir)*.97,lo,want),ex.step,'floor');
  if(ideal<last.kg){kg=ideal;reps=lo;change='down';why.push('Scendi di carico per restare sopra '+lo+' ripetizioni con il margine giusto.');}}
 return {finished,n,kg,reps,rir:want,push,rest,change,why:why.join(' ')};
}
