// Il coach: riceve solo fatti (corpo, storia, vita, attrezzi, salute, diario) e decide obiettivo, livello, giorni, durata, volume e priorità.
// Chi si allena non sceglie il programma. Ogni decisione porta la sua ragione; le soglie senza studi diretti sono regole di progetto ('coach').
import {EXERCISES,MUSCLES,available,byId} from './exercises.mjs';
import {buildPlan,placeSessions,targetBase,volumeOf} from './planner.mjs';
import {navyBodyFat,roughBodyFat,safety,validateProfile} from './profile.mjs';
import {e1rm} from './progression.mjs';
import {clamp,days,mean,median,monday,round,shift,weekday} from './util.mjs';
export const HISTORY={mai:'Mai, o quasi',poco:'Da meno di un anno',medio:'Da 1 a 4 anni',lungo:'Da più di 4 anni'};
export const RECENT={0:'Per niente',1:'1 o 2 volte a settimana',3:'3 o 4 volte',5:'5 o più volte'};
export const SLEEP={5.5:'Meno di 6 ore',6.5:'Tra 6 e 7 ore',7.5:'7 ore o più'};
export const LIFTS={bench:'Panca piana',squat:'Squat con bilanciere',rdl:'Stacco rumeno'};
const LEVEL={mai:'principiante',poco:'principiante',medio:'intermedio',lungo:'avanzato'},NAMES=['lunedì','martedì','mercoledì','giovedì','venerdì','sabato','domenica'];
const live=a=>(a||[]).filter(x=>!x.deleted);
/** Cosa fa davvero la persona: frequenza, giorni preferiti, durata, serie per muscolo. Contano i giorni con almeno 3 serie registrate. */
export function habits({sets=[],sessions=[],today,since=null}){
 const end=monday(today),from=shift(end,-56),by=new Map();
 for(const s of live(sets))if(s.date>=from&&s.date<end&&s.kind!=='riscaldamento'){if(!by.has(s.date))by.set(s.date,[]);by.get(s.date).push(s);}
 const dates=[...by].filter(([,v])=>v.length>=3).map(([d])=>d).sort();if(!dates.length)return {weeks:0,perWeek:null,weekdays:Array(7).fill(0),minutes:null,volume:{},short:0};
 // Le ultime 4 settimane contano; chi ha smesso prima risulta fermo.
 let first=dates[0]>shift(end,-28)?monday(dates[0]):shift(end,-28);if(since&&since>first)first=since; // la prima settimana, se iniziata a metà, non conta
 const recent=dates.filter(d=>d>=first),weeks=Math.max(0,Math.round(days(first,end)/7)),per=Math.max(1,weeks);
 const weekdays=Array(7).fill(0);for(const d of dates)weekdays[weekday(d)]+=1/dates.length;
 const volume={};for(const d of recent)for(const s of by.get(d))for(const [m,c] of Object.entries(byId(s.ex)?.m||{}))volume[m]=(volume[m]||0)+c/per;
 const done=live(sessions).filter(s=>s.status==='conclusa'&&s.date>=first&&s.date<end),mins=done.map(s=>s.minutes??(Date.parse(s.endedAt)-Date.parse(s.startedAt))/6e4).filter(x=>x>=15&&x<=150);
 return {weeks,perWeek:round(recent.length/per,1),weekdays,minutes:mins.length>=4?Math.round(median(mins)):null,volume,short:done.length>=4?done.slice(-6).filter(s=>s.short).length/Math.min(6,done.length):0};
}
/** Forza reale rispetto alla partenza standard: 1 = nella media del modello, 1,3 = 30% più forte. */
export function strengthIndex(p){
 const ref=id=>p.weight*byId(id).start*({principiante:.65,intermedio:1,avanzato:1.2}[p.level])*(p.sex==='f'?.62:1)*(p.age>50?.85:1);
 const r=Object.entries(p.lifts||{}).map(([id,l])=>[id,e1rm(l.kg,l.reps,0)*.9/(1+(byId(id).reps[1]+3)/30)/ref(id)]);
 return {all:r.length?round(clamp(median(r.map(x=>x[1])),.6,1.8),2):1,by:Object.fromEntries(r)};
}
function decideGoal(f,bf,known){
 const s=safety(f),high=f.sex==='m'?22:32,lean=f.sex==='m'?12:20,margin=known?0:3;
 if(s.noDeficit)return {goal:s.bmi<20&&!f.health.includes('alimentare')&&f.age>=18?'massa':'ricomposizione',why:'Per i tuoi parametri niente taglio calorico: si costruisce forza e muscolo.'};
 if(bf>high+margin)return {goal:'dimagrimento',why:'Con il grasso di partenza il risultato più grande viene da un taglio controllato, mentre i pesi difendono e costruiscono muscolo.'};
 if(bf<lean||s.bmi<21)return {goal:'massa',why:'Sei già asciutto: tagliare ancora costerebbe muscolo. Si cresce con poche calorie in più.'};
 return {goal:'ricomposizione',why:'Sei nella fascia in cui grasso in meno e muscolo in più possono procedere insieme.'};
}
/** Quanta parte dell'obiettivo di volume entra davvero nel programma. */
export const coverage=plan=>{let v=0,t=0;for(const m of Object.keys(MUSCLES)){if(plan.gaps.includes(m))continue;v+=Math.min(plan.volume[m].sets,plan.targets[m]);t+=plan.targets[m];}return t?v/t:1;};
const combos=(a,n)=>n===0?[[]]:a.flatMap((x,i)=>combos(a.slice(i+1),n-1).map(r=>[x,...r]));
function bestDays(plan,free,n,share){let best=null;
 for(const w of combos(free,n)){const {cost}=placeSessions(plan.sessions,w,true),habit=w.reduce((t,d)=>t+share[d],0),c=cost-habit*14+(w.includes(6)?.4:0);if(!best||c<best.c-1e-9)best={w,c};}
 return best.w;}
/**
 * facts: ciò che la persona dichiara. history: diario. previous: programma in corso. keep: stesso ciclo, cambia solo la struttura.
 */
export function decide(facts,{today,sets=[],sessions=[],measures=[],photo=null,comp=null,previous=null,adj=null,strain=null,keep=false}={}){
 const since=previous?(previous.created>previous.start?shift(previous.start,7):previous.start):null,h=habits({sets,sessions,today,since}),free=[0,1,2,3,4,5,6].filter(d=>!(facts.blocked||[]).map(Number).includes(d));
 if(free.length<2)throw Error('Servono almeno due giorni possibili a settimana.');
 const level=LEVEL[facts.history]||facts.level;if(!level)throw Error('Dimmi da quanto ti alleni con i pesi');
 const base=validateProfile({...facts,level,goal:'ricomposizione',week:free.slice(0,2),minutes:60,priority:[]}),D=[];
 const last=k=>live(measures).filter(m=>m[k]).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.[k];
 const navy=navyBodyFat({sex:base.sex,height:base.height,waist:last('waist')??photo?.waist,neck:last('neck'),hips:last('hips')??photo?.hips}),bf=comp?.mid??navy?.mid??base.bodyfat??roughBodyFat(base),known=!!comp||!!navy;
 const g=decideGoal(base,bf,known||base.bodyfat!==null),LG={ricomposizione:'Meno grasso e più muscolo insieme',dimagrimento:'Prima il grasso, senza perdere muscolo',massa:'Costruire muscolo'};
 D.push({k:'Obiettivo',v:LG[g.goal],why:g.why+(known?'':' È una stima da peso e altezza: con la vita, dal metro o dal body check, la preciso.'),e:'recomp'});
 // --- Frequenza: capacità di recupero, poi abitudini reali
 const real=h.weeks>=2?h.perWeek:null,recent=real??Number(facts.recent??1),band=recent<.5?0:recent<2.6?1:recent<4.6?3:5;
 const cap={principiante:4,intermedio:5,avanzato:6}[level],table={principiante:{0:3,1:3,3:3,5:4},intermedio:{0:3,1:4,3:4,5:5},avanzato:{0:4,1:4,3:5,5:6}}[level];
 const brakes=[base.sleep<6&&'dormi poco',base.age>=60&&'dopo i 60 il recupero è più lento',base.activity>=1.65&&'il lavoro fisico pesa già sul recupero'].filter(Boolean);
 let n=clamp(table[band]-(brakes.length?1:0),3,cap),whyDays;
 if(previous&&(real!==null||keep)){const was=previous.sessions.length;
  if(real===null)n=was;
  else if(real<was*.75){n=clamp(Math.ceil(real),2,was);whyDays='Nelle ultime settimane hai fatto in media '+String(real).replace('.',',')+' sedute su '+was+'. Un programma completato rende più di uno perfetto lasciato a metà.';}
  else if(!keep&&real>=was*.95&&h.weeks>=3&&coverage(previous)<1&&was<cap&&!brakes.length){if(strain>=50){n=was;whyDays='Hai completato tutto, ma sonno e stress frenano il recupero: tengo '+was+' sedute.';}else{n=was+1;whyDays='Hai completato tutto: sei pronto per una seduta in più.';}}
  else n=was;}
 n=Math.min(n,free.length);
 // --- Volume di partenza: ciò che fai davvero +20% se c'è il diario, altrimenti livello e abitudine
 const load=round(clamp({0:.75,1:.9,3:1,5:1.1}[band]*(base.sleep<6?.9:1),.65,1.15),2);let start=adj?{...adj}:{};
 if(!previous&&real!==null)for(const m of Object.keys(MUSCLES)){const t=targetBase(level,m)*load,v=h.volume[m];if(v>=4)start[m]=Math.round(clamp(v*1.2,t*.8,t*1.35)-t);}
 // --- Priorità: dove il corpo è indietro
 const idx=strengthIndex(base),pr=[];if(base.sex==='m'&&photo?.taper&&photo.taper>=1.05&&photo.taper<1.32)pr.push('dorsali','delt_lat');
 const ks=Object.keys(idx.by);if(ks.length>=2){const mid=mean(Object.values(idx.by)),M={bench:'petto',squat:'quadricipiti',rdl:'femorali'};for(const k of ks)if(idx.by[k]<mid*.85)pr.push(M[k]);}
 const priority=[...new Set(pr)].slice(0,3);
 const make=(week,minutes)=>{const p=validateProfile({...base,level,goal:g.goal,week,minutes,priority,load,strength:idx.all});return {p,plan:buildPlan(p,{today,previous,adj:start,keep})};};
 // --- Durata: la più breve che porta quasi tutto il volume utile
 let options=[45,60,75,90].filter(m=>m<=({principiante:60,intermedio:75,avanzato:90}[level])&&(band>0||m<=60)),learned=null;
 if(h.short>=.5){options=[45];learned='Spesso hai poco tempo: ho concentrato il lavoro in sedute brevi.';}
 else if(previous&&h.minutes&&h.minutes<previous.sessions.reduce((t,s)=>t+s.minutes,0)/previous.sessions.length*.7){options=options.filter(m=>m<=Math.max(45,Math.ceil(h.minutes/15)*15));learned='Le tue sedute durano circa '+h.minutes+' minuti: il programma ora ci sta dentro.';}
 const pickMinutes=k=>{let best=null;for(const m of options){const x=make(free.slice(0,k),m),c=coverage(x.plan);if(!best||c>best.c+.03)best={...x,c,m};if(best.c>=.93)break;}return best;};
 let best=pickMinutes(n);
 // Non ci sta tutto? Un giorno in più, se il recupero lo consente.
 if(!previous&&best.c<.85&&n<cap&&n<free.length&&band>0&&!brakes.length&&level!=='principiante'){const more=pickMinutes(n+1);if(more.c>best.c+.05){best=more;n++;}}
 const week=bestDays(best.plan,free,n,h.weekdays).sort((a,b)=>a-b),{p,plan}=make(week,best.m);
 D.push({k:'Giorni',v:n+' a settimana: '+week.map(d=>NAMES[d]).join(', '),e:'frequency',why:whyDays||({principiante:'All’inizio si migliora in fretta anche con poche sedute: contano tecnica e recupero.',intermedio:'È la dose che il tuo recupero regge distribuendo bene il lavoro.',avanzato:'Per crescere ancora ti serve più lavoro, diviso in più giorni.'}[level]+(brakes.length?' Una in meno perché '+brakes.join(' e ')+'.':''))+(h.weeks>=2?' I giorni seguono le tue abitudini.':' Se salti un giorno, la seduta si sposta da sola.')});
 D.push({k:'Durata',v:'Circa '+Math.max(...plan.sessions.map(s=>s.minutes))+' minuti',e:'volume',why:learned||'È il tempo più breve che copre '+(Math.round(coverage(plan)*100)>=98?'tutto il':'il '+Math.round(coverage(plan)*100)+'% del')+' lavoro utile per te. Oltre, ogni minuto rende sempre meno.'});
 const tot=Math.round(plan.sessions.reduce((t,s)=>t+s.items.reduce((a,i)=>a+i.sets,0),0));
 D.push({k:'Volume',v:tot+' serie a settimana',e:'indivvol',why:previous?'Riparte da quanto hai costruito nel ciclo scorso, muscolo per muscolo.':real!==null?'Circa il 20% in più di quello che hai fatto davvero nelle ultime settimane.':band===0?'Riparti da fermo: volume ridotto, poi sale con i risultati.':'Calibrato su esperienza e ritmo attuale; ogni settimana lo correggo sui risultati.'});
 if(priority.length)D.push({k:'Priorità',v:priority.map(m=>MUSCLES[m]).join(', '),e:'coach',why:'Sono i punti in cui sei più indietro rispetto al resto.'});
 D.push({k:'Intensità',v:level==='principiante'?'Dura ma pulita':'Sempre vicino al limite',e:'nearfail',why:level==='principiante'?'Ci avviciniamo al limite man mano che la tecnica diventa sicura.':'Si parte con 3 ripetizioni di margine e si scende a 1. Dalla terza settimana l’ultima serie degli esercizi sicuri va fino al limite tecnico.'});
 return {profile:p,plan:{...plan,why:D},decisions:D,habits:h,changed:previous?JSON.stringify([p.week.length,learned&&best.m])!==JSON.stringify([previous.sessions.length,learned&&previous.budget]):true};
}
/** L'ultima serie può andare al limite tecnico? Solo dove fermarsi è senza rischi e solo se tutto dice di sì. */
export function pushAllowed({ex,item,week,profile:p,day,deload,meso=1}){
 if(deload||p.level==='principiante'||p.age<18||p.age>=65||p.health.length||item.sets<2)return false;
 if(day&&(day.rirPlus||day.ease))return false;
 const safe=ex.pattern!=='core'&&!['squat','hinge'].includes(ex.pattern)&&(ex.type==='isolamento'||ex.unit==='kg macchina');
 return safe&&week>=(day?.level==='piena'||meso>1?2:3);
}
