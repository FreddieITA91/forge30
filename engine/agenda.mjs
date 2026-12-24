// Agenda: che cosa fare ogni giorno. Allenamenti, pesate, vita e body check, passati e futuri, in un solo calendario.
import {days,monday,shift,weekday} from './util.mjs';
import {weekOf} from './planner.mjs';
const live=a=>(a||[]).filter(x=>!x.deleted);
/** Body check nel fine settimana, meglio se senza pesi: c'è tempo e il muscolo non è gonfio di allenamento. */
export const checkDay=plan=>[5,6].find(d=>!plan.sessions.some(s=>s.day===d))??5;
/** Tre pesate a settimana ben distanziate, una nel giorno del body check. */
export const weighDays=plan=>checkDay(plan)===6?[1,3,6]:[0,2,5];
/** Quattro settimane: di solito prima il cambiamento è più piccolo dell'errore della foto. In fase di massa si cambia più piano. */
export const checkEvery=goal=>goal==='massa'?42:28;
const onDay=(date,d)=>shift(date,(d-weekday(date)+7)%7);
export function nextCheck({plan,photos,goal,since,today}){
 const last=live(photos).map(p=>p.date).filter(d=>d<=today).sort().at(-1)||null,every=checkEvery(goal),d=checkDay(plan),due=last?onDay(shift(last,every-3),d):onDay(since||today,d);
 return {date:due<today?today:due,last,every,first:!last,late:due<today?days(due,today):0,due:due<=today};
}
/** Misure di oggi: quelle in calendario, più quelle rimaste indietro. */
export function dueToday({plan,measures,today,hidden=false}){
 if(hidden)return [];const last=k=>live(measures).filter(m=>m[k]!=null).map(m=>m.date).sort().at(-1),gap=k=>last(k)?days(last(k),today):99,w=weekday(today),out=[];
 if(gap('weight')>0&&(weighDays(plan).includes(w)||gap('weight')>=3))out.push('weight');if(gap('waist')>0&&(w===checkDay(plan)&&gap('waist')>=4||gap('waist')>=8))out.push('waist');return out;
}
/**
 * Un elemento per giorno, estremi compresi. best: seduta che il coach ha scelto per oggi, se oggi ci si allena.
 * state: fatto | cardio | previsto | saltato | null
 */
export function agenda({plan,plans=[plan],sessions=[],sets=[],measures=[],photos=[],cardio=[],goal,since=null,today,from,to,best=null,hidden=false,noBody=false,noTrain=false}){
 const S=live(sessions),did=new Map(),M=new Map(),W=new Map(),P=new Set(live(photos).map(p=>p.date)),C=new Map(),mon=monday(today),lifted=new Set(live(sets).map(s=>s.date));
 for(const s of S)if(['conclusa','cardio'].includes(s.status)){if(!did.has(s.date))did.set(s.date,[]);did.get(s.date).push(s);}
 for(const m of live(measures)){if(m.weight!=null||m.others)M.set(m.date,m.weight??m.others[0].kg);if(m.waist!=null)W.set(m.date,m.waist);}
 for(const c of live(cardio))C.set(c.date,(C.get(c.date)||0)+c.minutes);
 const week=(p,w)=>new Set(S.filter(s=>s.plan===p.id&&s.status==='conclusa'&&monday(s.date)===w).map(s=>s.key));
 // Settimana in corso: ogni giorno futuro prende la sua seduta; se è già stata fatta, ne recupera una rimasta indietro.
 const now=new Map();{const done=week(plan,mon),left=plan.sessions.filter(s=>!done.has(s.key)),used=new Set(),slots=plan.sessions.filter(s=>shift(mon,s.day)>(best||did.get(today)?.some(s=>s.status==='conclusa')?today:shift(today,-1))).sort((a,b)=>a.day-b.day);
  if(best){now.set(today,best);used.add(best);}for(const s of slots)if(!done.has(s.key)&&!used.has(s.key)){now.set(shift(mon,s.day),s.key);used.add(s.key);}
  for(const s of slots){const d=shift(mon,s.day),x=left.find(q=>!used.has(q.key));if(!now.has(d)&&x){now.set(d,x.key);used.add(x.key);}}}
 const N=noBody?null:nextCheck({plan,photos,goal,since,today}),due=dueToday({plan,measures,today,hidden}),wd=weighDays(plan),cd=checkDay(plan),end=shift(plan.start,plan.weeks*7),out=[];
 for(let date=from;date<=to;date=shift(date,1)){const w=weekday(date),done=did.get(date)||[],o={date,state:null,session:null,done,cardio:null,weigh:null,waist:null,check:null,cycle:date===end&&date>=today};
  if(done.some(s=>s.status==='conclusa')||lifted.has(date))o.state='fatto';else if(done.length||C.has(date))o.state='cardio';
  if(!noTrain&&o.state!=='fatto'){let key=null,pl=plan;if(date<today){pl=live(plans).filter(p=>p.created<=date&&p.start<=date).sort((a,b)=>a.created.localeCompare(b.created)||a.meso-b.meso||String(a.updated_at||'').localeCompare(String(b.updated_at||''))).at(-1);const s=pl?.sessions.find(s=>s.day===w);if(s&&!week(pl,monday(date)).has(s.key))key=s.key;}
   else key=monday(date)===mon?now.get(date):plan.sessions.find(s=>s.day===w)?.key;
   if(key){o.session=pl.sessions.find(s=>s.key===key)||null;if(o.session)o.state=date<today?(o.state||'saltato'):'previsto';}}
  if(date>=today&&!noTrain){const c=plan.cardio?.sessions.find(x=>x.day===w);if(c&&!C.has(date))o.cardio={minutes:c.minutes,done:false};}if(C.has(date))o.cardio={minutes:C.get(date),done:true};
  if(M.has(date))o.weigh={done:true,value:M.get(date)};if(W.has(date))o.waist={done:true,value:W.get(date)};if(P.has(date))o.check={done:true};
  if(!hidden&&date>=today){if(!o.weigh&&(date===today?due.includes('weight'):wd.includes(w)))o.weigh={done:false};if(!o.waist&&(date===today?due.includes('waist'):w===cd))o.waist={done:false};}
  if(N&&!o.check&&date>=N.date&&(date===N.date||days(onDay(N.date,cd),date)%N.every===0&&date>N.date&&w===cd&&days(N.date,date)>7))o.check={done:false,late:date===today?N.late:0,first:N.first&&date===N.date};
  if(o.check&&!o.check.done&&!hidden&&!o.weigh)o.weigh={done:false};
  o.week=weekOf(plan,date);out.push(o);}
 return out;
}
