// Profilo fisico → strategia, energia, proteine. Le condizioni di sicurezza vengono prima degli obiettivi.
import {num,round,clamp,validDay} from './util.mjs';
import {MUSCLES,EQUIPMENT,LIMITS} from './exercises.mjs';
export const LEVELS={principiante:'Meno di 1 anno',intermedio:'Da 1 a 4 anni',avanzato:'Oltre 4 anni'};
export const GOALS={ricomposizione:'Meno grasso e più muscolo insieme',dimagrimento:'Priorità al dimagrimento',massa:'Priorità alla massa'};
export const HEALTH={cuore:'Problemi cardiaci o pressione non controllata',dolore_petto:'Dolore al petto o svenimenti sotto sforzo',gravidanza:'Gravidanza o parto recente',alimentare:'Disturbo alimentare, presente o passato',farmaci:'Patologia metabolica, renale o farmaci che incidono su peso o cuore'};
export const ACTIVITY={1.35:'Seduto quasi tutto il giorno',1.5:'In piedi o circa 8.000 passi',1.65:'Lavoro fisico o oltre 12.000 passi'};
const pick=(list,allowed)=>[...new Set(Array.isArray(list)?list:[])].filter(k=>Object.hasOwn(allowed,k));
function cleanLifts(l){const o={};for(const [k,v] of Object.entries(l||{})){const kg=num(v?.kg),reps=num(v?.reps);if(!['bench','squat','rdl'].includes(k)||kg===null&&reps===null)continue;if(kg===null||reps===null||kg<5||kg>400||reps<1||reps>20||!Number.isInteger(reps))throw Error('Carichi: scrivi sia i kg sia le ripetizioni, da 1 a 20, oppure lascia vuoto');o[k]={kg,reps};}return o;}
export function validateProfile(p){
 const r={age:num(p.age),height:num(p.height),weight:num(p.weight),minutes:num(p.minutes),activity:num(p.activity)??1.5};
 const need=(k,lo,hi,label)=>{if(r[k]===null||r[k]<lo||r[k]>hi)throw Error(label+': inserisci un valore tra '+lo+' e '+hi);};
 need('age',14,95,'Età');need('height',130,230,'Altezza');need('weight',35,300,'Peso');need('minutes',30,120,'Minuti per seduta');
 if(!['m','f'].includes(p.sex))throw Error('Scegli il sesso biologico: serve alle formule energetiche');
 if(!LEVELS[p.level])throw Error('Scegli l’esperienza');if(!GOALS[p.goal])throw Error('Scegli l’obiettivo');
 const week=[...new Set((p.week||[]).map(Number))].filter(d=>d>=0&&d<=6).sort();
 if(week.length<2||week.length>6)throw Error('Scegli da 2 a 6 giorni di allenamento');
 const equipment=pick(p.equipment,EQUIPMENT);
 const bodyfat=num(p.bodyfat);if(bodyfat!==null&&(bodyfat<3||bodyfat>65))throw Error('Grasso corporeo: valore non plausibile');
 return {...r,sex:p.sex,level:p.level,goal:p.goal,week,equipment,limits:pick(p.limits,LIMITS),health:pick(p.health,HEALTH),cleared:p.cleared===true,
  priority:pick(p.priority,MUSCLES).slice(0,3),excluded:Array.isArray(p.excluded)?p.excluded.map(String):[],bodyfat,
  // Fatti raccolti dal coach e sue regolazioni
  history:['mai','poco','medio','lungo'].includes(p.history)?p.history:null,recent:num(p.recent)??1,sleep:num(p.sleep)??7.5,blocked:[...new Set((p.blocked||[]).map(Number))].filter(d=>d>=0&&d<=6),
  lifts:cleanLifts(p.lifts),load:clamp(num(p.load)??1,.5,1.3),strength:clamp(num(p.strength)??1,.6,1.8),start:validDay(p.start)?p.start:null};
}
/** Blocchi di sicurezza. noTrain ferma il programma; noDeficit vieta solo il taglio calorico. */
export function safety(p){
 const bmi=p.weight/(p.height/100)**2,notes=[];
 const serious=p.health.some(h=>['cuore','dolore_petto','gravidanza','farmaci'].includes(h));
 const noTrain=serious&&!p.cleared;
 if(noTrain)notes.push('Prima di iniziare serve il via libera del medico. Appena lo hai, confermalo nel profilo.');
 const noDeficit=p.age<18||bmi<20||p.health.includes('alimentare')||p.health.includes('gravidanza')||(p.bodyfat!==null&&p.bodyfat<(p.sex==='m'?10:18));
 const noBody=p.age<18||p.health.includes('alimentare');
 if(p.age<18)notes.push('Sotto i 18 anni: nessun deficit calorico e nessuna analisi del corpo da foto.');
 else if(p.health.includes('alimentare'))notes.push('Calorie, stime di grasso e analisi da foto restano spente. Il programma lavora su forza e costanza; per l’alimentazione affidati a chi ti segue.');
 else if(noDeficit)notes.push('Per i tuoi parametri un deficit calorico non è indicato: si lavora a calorie di mantenimento.');
 return {noTrain,noDeficit,noBody,bmi:round(bmi,1),notes};
}
/** Intervallo di grasso corporeo dalle circonferenze (Hodgdon-Beckett). cm. */
export function navyBodyFat({sex,height,waist,neck,hips}){
 const h=num(height),w=num(waist),n=num(neck),i=num(hips);if(!h||!w||!n||(sex==='f'&&!i))return null;
 const girth=sex==='m'?w-n:w+i-n;if(girth<=10)return null;
 const bf=sex==='m'?495/(1.0324-.19077*Math.log10(girth)+.15456*Math.log10(h))-450:495/(1.29579-.35004*Math.log10(girth)+.221*Math.log10(h))-450;
 if(!Number.isFinite(bf)||bf<2||bf>65)return null;
 return {mid:round(bf,1),low:round(Math.max(3,bf-3.5),1),high:round(bf+3.5,1)};
}
/** Senza circonferenze: Deurenberg dal BMI, molto approssimativo. */
export const roughBodyFat=p=>{const bmi=p.weight/(p.height/100)**2;return round(clamp(1.2*bmi+.23*p.age-(p.sex==='m'?16.2:5.4),5,55),1);};
/**
 * tdee: valore misurato (adattivo) se disponibile, altrimenti Mifflin × attività.
 * adjust: correzione confermata dall'utente, in kcal.
 */
export function strategy(p,{bodyfat=null,tdee=null,adjust=0}={}){
 const s=safety(p),bf=bodyfat??p.bodyfat??roughBodyFat(p),known=(bodyfat??p.bodyfat)!==null,ffm=p.weight*(1-bf/100);
 const bmr=10*p.weight+6.25*p.height-5*p.age+(p.sex==='m'?5:-161);
 const maintenance=Math.round(tdee??(bmr*p.activity+p.week.length*p.minutes*4/7));
 const lean=p.sex==='m'?14:23,high=p.sex==='m'?22:32;
 let delta;
 if(p.goal==='massa')delta=bf>high?0:p.level==='principiante'?250:150;
 else{const base=bf>high?-450:bf>lean?-300:-150;delta=p.goal==='dimagrimento'?Math.max(-500,base-100):base;}
 if(s.noDeficit)delta=Math.max(0,delta);
 delta=clamp(delta+adjust,s.noDeficit?0:-500,400);
 const floor=Math.max(p.sex==='m'?1500:1200,Math.round(bmr));
 const kcal=Math.max(floor,Math.ceil((maintenance+delta)/10)*10),real=kcal-maintenance;
 const protein=Math.round(Math.min((real<-100?2.6:2.3)*ffm,2.4*p.weight));
 const fat=Math.round(Math.max(.7*p.weight,kcal*.25/9)),carbs=Math.max(0,Math.round((kcal-protein*4-fat*9)/4));
 return {goal:p.goal,bodyfat:bf,bodyfatKnown:known,ffm:round(ffm,1),bmr:Math.round(bmr),maintenance,measured:tdee!==null,delta:real,kcal,protein,fat,carbs,hidden:p.health.includes('alimentare'),safety:s,
  rate:p.goal==='massa'?[0,.25]:real<-100?(bf>high?[-1,-.4]:[-.7,-.2]):[-.25,.25],evidence:['deficit','rate','protein','recomp']};
}
