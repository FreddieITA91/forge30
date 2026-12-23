// Genera il programma: quante serie, di cosa, in quale seduta e in quale giorno.
// Assegnazione greedy: ogni serie va dove rende di più per secondo speso, con guadagni marginali decrescenti (evidenza 'volume').
import {EXERCISES,MUSCLES,available,byId} from './exercises.mjs';
import {clamp,monday,round,shift,days} from './util.mjs';
export const MESO_WEEKS=5,SESSION_CAP=9;
const BASE={principiante:10,intermedio:12,avanzato:14};
const SMALL={delt_ant:6,trapezi:8,core:6,polpacci:8,delt_post:8};
const top=e=>Object.entries(e.m).filter(([,v])=>v===1).map(([k])=>k);
const PUSH=['petto','delt_ant','delt_lat','tricipiti'],PULL=['dorsali','trapezi','delt_post','bicipiti'],LEGS=['quadricipiti','femorali','glutei','polpacci','core'];
const KIND={full:()=>true,upper:e=>e.region==='sopra',lower:e=>e.region!=='sopra',push:e=>top(e).some(m=>PUSH.includes(m)),pull:e=>top(e).some(m=>PULL.includes(m)),legs:e=>top(e).some(m=>LEGS.includes(m))};
const SPLIT={2:[['A','Corpo intero A','full'],['B','Corpo intero B','full']],3:[['A','Corpo intero A','full'],['B','Corpo intero B','full'],['C','Corpo intero C','full']],
 4:[['A','Sopra A','upper'],['B','Sotto A','lower'],['C','Sopra B','upper'],['D','Sotto B','lower']],
 5:[['A','Sopra','upper'],['B','Sotto','lower'],['C','Spinta','push'],['D','Tirata','pull'],['E','Gambe','legs']],
 6:[['A','Spinta A','push'],['B','Tirata A','pull'],['C','Gambe A','legs'],['D','Spinta B','push'],['E','Tirata B','pull'],['F','Gambe B','legs']]};
/** Sedute brevi: pause più corte ma sempre oltre 90 s sui multiarticolari (evidenza 'rest'), così entrano più serie. */
export function restFor(e,short=false){if(e.type==='base')return (['squat','hinge'].includes(e.pattern)?180:150)-(short?45:0);return e.type==='complementare'?(short?100:120):e.pattern==='core'||short?75:90;}
const setSeconds=(e,short)=>(e.uni?80:45)+restFor(e,short);
export const SETUP=90,WARMUP=300;
export const sessionMinutes=items=>Math.round((WARMUP+items.reduce((s,i)=>s+SETUP+i.sets*((byId(i.ex).uni?80:45)+i.rest),0))/60);
export const targetBase=(level,m)=>SMALL[m]?SMALL[m]*BASE[level]/12:BASE[level];
export function volumeTargets(p,adj={}){
 return Object.fromEntries(Object.keys(MUSCLES).map(m=>{const b=targetBase(p.level,m)*(p.load??1);return [m,Math.round(clamp(b*(p.priority.includes(m)?1.4:1)+(adj[m]||0),4,22))];}));
}
export function volumeOf(sessions){
 const v=Object.fromEntries(Object.keys(MUSCLES).map(m=>[m,{sets:0,freq:0}]));
 for(const s of sessions){const hit=new Set();for(const i of s.items){const e=byId(i.ex);if(!e)continue;for(const [m,c] of Object.entries(e.m)){v[m].sets+=c*i.sets;hit.add(m);}}for(const m of hit)v[m].freq++;}
 for(const m of Object.values(v))m.sets=round(m.sets,1);return v;
}
const curve=(v,t)=>t*(1-Math.exp(-2.2*v/t));
function permutations(a){if(a.length<2)return [a];return a.flatMap((x,i)=>permutations([...a.slice(0,i),...a.slice(i+1)]).map(r=>[x,...r]));}
/** Dispone le sedute nei giorni scelti lasciando il massimo riposo ai muscoli in comune. */
export function placeSessions(sessions,week,score=false){
 const load=sessions.map(s=>volumeOf([s])),overlap=(i,j)=>Object.keys(MUSCLES).reduce((t,m)=>t+Math.min(load[i][m].sets,load[j][m].sets),0);
 const o=sessions.map((_,i)=>sessions.map((_,j)=>i===j?0:overlap(i,j)));let best=null;
 for(const perm of permutations(sessions.map((_,i)=>i))){let cost=0;
  for(let a=0;a<perm.length;a++)for(let b=a+1;b<perm.length;b++){const d=week[b]-week[a],gap=Math.min(d,7-d);cost+=o[perm[a]][perm[b]]*(gap===1?4:gap===2?.6:0);}
  cost+=perm.reduce((t,s,k)=>t+(s>k?.001:0),0);
  if(!best||cost<best.cost-1e-9)best={perm,cost};}
 if(score)return best;return best.perm.map((s,k)=>({...sessions[s],day:week[k]}));
}
export function buildPlan(p,{today,previous=null,adj={},keep=false}={}){
 const targets=volumeTargets(p,adj),pool=EXERCISES.filter(e=>available(e,p)),n=p.week.length,short=p.minutes<=45,maxSets=n<=3?3:4;
 const old=new Set((previous?.sessions||[]).flatMap(s=>s.items.map(i=>i.ex)));
 const sessions=SPLIT[n].map(([key,name,kind])=>({key,name,kind,items:[],time:WARMUP})),budget=p.minutes*60;
 const vol=Object.fromEntries(Object.keys(MUSCLES).map(m=>[m,0]));
 const inSession=(s,m)=>s.items.reduce((t,i)=>t+(byId(i.ex).m[m]||0)*i.sets,0);
 const direct=(m,not)=>sessions.filter(s=>s!==not&&s.items.some(i=>byId(i.ex).m[m]===1)).length;
 for(let guard=0;guard<600;guard++){let best=null;
  for(const s of sessions)for(const e of pool){
   if(!KIND[s.kind](e))continue;const item=s.items.find(i=>i.ex===e.id);
   if(item&&item.sets>=Math.min(maxSets,e.type==='isolamento'?3:4))continue;
   if(!item){if(s.items.length>=8)continue;
    if(e.pattern!=='isolamento'&&s.items.some(i=>byId(i.ex).pattern===e.pattern))continue;
    if(e.pattern==='isolamento'&&s.items.some(i=>{const x=byId(i.ex);return x.pattern==='isolamento'&&top(x)[0]===top(e)[0];}))continue;}
   const add=item?1:2,cost=add*setSeconds(e,short)+(item?0:SETUP);if(s.time+cost>budget)continue;
   let gain=0,blocked=false;
   for(const [m,c] of Object.entries(e.m)){const next=vol[m]+c*add;
    if(inSession(s,m)+c*add>SESSION_CAP||(c===1&&next>targets[m]*1.15+1)){blocked=true;break;}
    let g=(curve(next,targets[m])-curve(vol[m],targets[m]))*(p.priority.includes(m)?1.5:1);
    if(c===1&&!item&&direct(m,s)===1&&!s.items.some(i=>byId(i.ex).m[m]===1))g*=SMALL[m]?1.3:1.9;
    gain+=g;}
   if(blocked)continue;
   if(!item){if(sessions.some(x=>x!==s&&x.items.some(i=>i.ex===e.id)))gain*=.72;
    if(old.has(e.id)&&keep)gain*=1.25;else if(old.has(e.id)&&e.type!=='base')gain*=.8;            // rotazione: i complementari cambiano a ogni ciclo, i principali restano confrontabili
    if(e.type==='base')gain*=1.1;if(p.level==='principiante'&&e.eq.includes('bilanciere'))gain*=.85;}
   const score=gain/cost;if(!best||score>best.score)best={score,s,e,item,add,cost};
  }
  if(!best||best.score<=0)break;
  if(best.item)best.item.sets++;else best.s.items.push({ex:best.e.id,sets:best.add});
  best.s.time+=best.cost;for(const [m,c] of Object.entries(best.e.m))vol[m]+=c*best.add;
 }
 const rank={base:0,complementare:1,isolamento:2};
 for(const s of sessions){s.items=s.items.map(i=>{const e=byId(i.ex);return {ex:i.ex,sets:i.sets,reps:e.reps,rest:restFor(e,short)};})
   .sort((a,b)=>{const x=byId(a.ex),y=byId(b.ex),pr=e=>top(e).some(m=>p.priority.includes(m))?-.6:0;return (x.pattern==='core')-(y.pattern==='core')||rank[x.type]+pr(x)-rank[y.type]-pr(y)||restFor(y)-restFor(x);});delete s.time;}
 const placed=placeSessions(sessions.filter(s=>s.items.length),p.week).map(s=>({...s,minutes:sessionMinutes(s.items)}));
 const start=keep&&previous?previous.start:monday(today),meso=(previous?.meso||0)+(keep&&previous?0:1);
 return {id:'plan-'+today.replaceAll('-','')+'-'+meso+(keep?'-r':''),level:p.level,budget:p.minutes,adj,start,created:today,meso,weeks:MESO_WEEKS,sessions:placed,targets,volume:volumeOf(placed),cardio:cardioPlan(p,placed),
  gaps:Object.keys(MUSCLES).filter(m=>!pool.some(e=>e.m[m]===1))};
}
/** Cardio a basso impatto: prima nei giorni liberi, poi dopo le sedute senza gambe (evidenza 'concurrent'). */
export function cardioPlan(p,sessions){
 const total=p.goal==='massa'?80:p.goal==='dimagrimento'?180:150;let left=total;const out=[];
 const legs=d=>{const s=sessions.find(x=>x.day===d);return s?volumeOf([s]).quadricipiti.sets+volumeOf([s]).femorali.sets:0;};
 const next=d=>legs((d+1)%7)>6;
 const free=[0,1,2,3,4,5,6].filter(d=>!p.week.includes(d)).sort((a,b)=>next(a)-next(b)),busy=p.week.filter(d=>legs(d)<4);
 const slots=free.slice(0,Math.max(1,free.length-1)),each=slots.length?clamp(Math.ceil(total/slots.length/5)*5,20,45):0;
 for(const d of slots){if(left<=0)break;const m=Math.min(each,left);out.push({day:d,minutes:m,when:'giorno libero'});left-=m;}
 for(const d of busy){if(left<=0)break;const m=Math.min(20,left);out.push({day:d,minutes:m,when:'dopo i pesi'});left-=m;}
 const hr=220-p.age;return {total:total-left,target:total,sessions:out.sort((a,b)=>a.day-b.day),zone:[Math.round(hr*.6),Math.round(hr*.72)],steps:p.goal==='massa'?7000:9000};
}
export const weekOf=(plan,date)=>Math.floor(days(plan.start,monday(date))/7)+1;
/** RIR previsto dal ciclo: ci si avvicina al cedimento col passare delle settimane. */
export function rirFor(plan,date,e,deload=false){
 if(deload)return 4;const w=weekOf(plan,date),wave=plan.level==='principiante'?[3,3,2,2,2]:plan.meso>1?[2,2,1,1,1]:[3,2,2,1,1],r=wave[clamp(w,1,5)-1];return ['squat','hinge'].includes(e.pattern)?Math.max(2,r):r;
}
/** Applica correzioni di volume senza rigenerare: gli esercizi restano gli stessi, quindi i confronti restano validi. */
export function adjustPlan(plan,deltas){
 const next=structuredClone(plan);next.adj={...next.adj};
 for(const [m,d] of Object.entries(deltas)){let left=Math.abs(d);const sign=Math.sign(d);
  for(let guard=0;left>0&&guard<12;guard++){
   const c=next.sessions.flatMap(s=>s.items.map(i=>({s,i,e:byId(i.ex)}))).filter(x=>x.e.m[m]===1&&(sign>0?x.i.sets<5&&(volumeOf([x.s])[m].sets<SESSION_CAP):x.i.sets>2))
    .sort((a,b)=>sign>0?volumeOf([a.s])[m].sets-volumeOf([b.s])[m].sets||a.i.sets-b.i.sets:(a.e.type==='base')-(b.e.type==='base')||b.i.sets-a.i.sets)[0];
   if(!c)break;c.i.sets+=sign;left--;}
  next.targets[m]=clamp(next.targets[m]+d,4,22);next.adj[m]=clamp((next.adj[m]||0)+d,-6,8);}
 for(const s of next.sessions)s.minutes=sessionMinutes(s.items);next.volume=volumeOf(next.sessions);return next;
}
/** Poco tempo oggi: restano i movimenti che rendono di più, si taglia dal fondo. */
export function compress(items,minutes){
 const out=items.map(i=>({...i}));const kind=i=>byId(i.ex).type;
 for(let g=0;g<60&&sessionMinutes(out)>minutes;g++){
  const iso=out.findLastIndex(i=>kind(i)!=='base');
  if(out.length>2&&iso>=0){out.splice(iso,1);continue;}
  const cut=out.findLastIndex(i=>i.sets>2);if(cut>=0){out[cut].sets--;continue;}
  if(out.length>1)out.pop();else break;}
 return out;
}
/** Sostituti equivalenti: stesso muscolo diretto, stesso schema se possibile. */
export function alternatives(id,p){const e=byId(id);if(!e)return [];
 return EXERCISES.filter(x=>x.id!==id&&available(x,p)&&top(x).includes(top(e)[0])).sort((a,b)=>(b.pattern===e.pattern)-(a.pattern===e.pattern)||(b.type===e.type)-(a.type===e.type)).slice(0,6);}
export const dateOfDay=(date,day)=>shift(monday(date),day);
