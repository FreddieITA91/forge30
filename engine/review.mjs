// Revisione settimanale: una decisione per muscolo, applicata dal coach e spiegata. Mai aumenti se il piano non è stato completato.
import {MUSCLES,byId} from './exercises.mjs';
import {strengthSeries} from './progression.mjs';
import {weekOf,adjustPlan} from './planner.mjs';
import {days,mean,monday,round,shift} from './util.mjs';
export function exerciseTrend(id,sets,today){
 const e=byId(id);if(!e)return null;const p=strengthSeries(e,sets).filter(x=>days(x.date,today)<=42).slice(-5);if(p.length<3)return {id,ready:false,n:p.length};
 const half=Math.floor(p.length/2),a=mean(p.slice(0,half).map(x=>x.value)),b=mean(p.slice(-half).map(x=>x.value)),change=round((b/a-1)*100,1);
 return {id,ready:true,n:p.length,change,dir:change>=1.5?'up':change<=-2.5?'down':'flat',points:p};
}
export function reviewWeek({plan,sets,sessions,checkins,today,bodyStatus=null,strain=null}){
 const end=shift(monday(today),-1),from=shift(end,-13),wk=sessions.filter(s=>!s.deleted&&s.plan===plan.id&&s.status==='conclusa'&&s.date>=shift(end,-6)&&s.date<=end).length;
 const adherence=round(wk/plan.sessions.length,2),trends=[...new Set(plan.sessions.flatMap(s=>s.items.map(i=>i.ex)))].map(id=>exerciseTrend(id,sets,today)).filter(t=>t?.ready);
 const sore=checkins.filter(c=>!c.deleted&&c.date>=from&&c.sore),energy=checkins.filter(c=>!c.deleted&&c.date>=shift(end,-6)&&c.energy!=null).map(c=>c.energy);
 const muscles={},deltas={};
 for(const m of Object.keys(MUSCLES)){
  const t=trends.filter(x=>byId(x.id).m[m]===1);if(!t.length){muscles[m]={state:'dati',text:'Servono almeno tre sedute dello stesso esercizio.'};continue;}
  const change=round(mean(t.map(x=>x.change)),1),down=t.filter(x=>x.dir==='down').length,up=t.filter(x=>x.dir==='up').length,ache=sore.filter(c=>(c.sore[m]||0)>=2).length;
  if(down>t.length/2){muscles[m]={state:'calo',change,text:'Forza in calo: due serie in meno per recuperare.'};deltas[m]=-2;}
  else if(up>=t.length/2)muscles[m]={state:'cresce',change,text:'Sta crescendo: non si tocca nulla.'};
  else if(adherence<.8)muscles[m]={state:'fermo',change,text:'Fermo, ma mancano sedute: prima completa il piano.'};
  else if(ache>=2)muscles[m]={state:'fermo',change,text:'Fermo e spesso indolenzito: più recupero, non più serie.'};
  else if(strain>=50)muscles[m]={state:'fermo',change,text:'Fermo, ma troppi freni al recupero: prima sonno e stress, poi più serie.'};
  else if(bodyStatus==='troppo_rapido')muscles[m]={state:'fermo',change,text:'Fermo mentre il peso cala in fretta: la leva è mangiare di più.'};
  else{muscles[m]={state:'fermo',change,text:'Fermo con buon recupero: due serie in più.'};deltas[m]=2;}
 }
 const falling=Object.values(muscles).filter(x=>x.state==='calo').length,tired=strain>=50||energy.length>=3&&mean(energy)<=2.2,deload=falling>=3||falling>=2&&tired;
 // Massimo tre aumenti per volta: si capisce quale ha funzionato e la seduta non si allunga troppo.
 const ups=Object.keys(deltas).filter(m=>deltas[m]>0).sort((a,b)=>muscles[a].change-muscles[b].change);for(const m of ups.slice(3)){delete deltas[m];muscles[m].text='Fermo: aumento rimandato, tre muscoli alla volta.';}
 return {week:weekOf(plan,today)-1,adherence,muscles,deltas:deload?{}:deltas,deload,newCycle:weekOf(plan,today)>plan.weeks,text:deload?'Più muscoli in calo insieme: è fatica accumulata. Questa settimana metà serie, stesso carico: poi si riparte più forti.':Object.keys(deltas).length?'Ho corretto il volume sui tuoi risultati.':'Nessuna correzione: il programma resta com’è.'};
}
export const applyReview=(plan,review)=>adjustPlan(plan,review.deltas);
