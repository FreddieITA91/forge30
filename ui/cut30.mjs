// Recupero da CUT30: legge, mostra che cosa ha trovato, poi unisce al diario.
import {app,rows,putMany,profile,createPlan,render,toast,today} from './app.mjs';
import {readCut30,mergeImport} from '../store/import-cut30.mjs';
import {byId} from '../engine/exercises.mjs';
import {h,it,dayName,icon,native} from './kit.mjs';
const date=(d,o={day:'numeric',month:'long'})=>dayName(d,o),many=(n,one,more)=>n+' '+(n===1?one:more);
let found=null,reading=false;
export const own=()=>rows('sessions').some(s=>s.status==='conclusa'&&s.src!=='cut30');
export async function open(file){
 if(app.live)throw Error('Concludi prima la seduta in corso.');
 found=await readCut30(await file.arrayBuffer());app.ui.sheet='import';render();
}
/** File arrivato dal menu Condividi del telefono. */
export async function incoming(){
 if(reading||!native?.incoming?.())return;reading=true;try{const r=await fetch('/incoming?'+Date.now());if(!r.ok)throw Error('File non leggibile.');await open(await r.blob());}catch(e){console.error(e);toast(e.message||'File non leggibile.');}finally{reading=false;}
}
export const card=()=>'<section class="block"><h2>Recupera da CUT30</h2><p>Serve il foglio Google intero, in formato Excel: contiene allenamenti, carichi, pesate, pasti e cardio.</p><ol class="quiet"><li>Apri il foglio di CUT30 con l’app Fogli Google.</li><li>Tocca i tre puntini, poi Condividi ed esporta.</li>'+(native?'<li>Scegli Invia una copia, Excel (.xlsx), poi Forge30.</li>':'<li>Scegli Salva come, Excel (.xlsx).</li>')+'</ol><label class="btn soft file">Ho già il file: scelgo io<input type="file" accept=".xlsx,.csv,.json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv,application/json" data-file="cut30"></label><p class="quiet">Puoi ripeterlo quando vuoi: aggiunge solo ciò che manca.</p></section>';
export function sheet(){
 const r=found;if(!r)return '';const work=r.sets.filter(s=>!s.kind),warm=r.sets.length-work.length,ses=r.sessions.filter(s=>s.status==='conclusa'),span=r.sessions,by=new Map();for(const s of r.sets){if(!by.has(s.ex))by.set(s.ex,{n:0,top:0,reps:0});const x=by.get(s.ex);x.n++;if(s.kg>x.top||s.kg===x.top&&s.reps>x.reps){x.top=s.kg;x.reps=s.reps;}}
 const weigh=r.measures.reduce((n,m)=>n+(m.weight?1:0)+(m.others?.length||0),0),empty=ses.filter(s=>!s.sets).length,row=(a,b)=>'<li><span>'+a+'</span><b>'+b+'</b></li>';
 return '<div class="pad"><h2 class="title">Trovato in CUT30</h2>'+(span.length?'<p>Dal '+date(span[0].date)+' al '+date(span.at(-1).date)+'.</p>':'')+
 '<ul class="lines">'+[[ses.length,'Allenamenti'],[work.length,'Serie con carico e ripetizioni'],[warm,'Serie di riscaldamento o prova'],[weigh,'Pesate'],[r.measures.filter(m=>m.waist||m.hips||m.chest||m.arm||m.thigh).length,'Giorni con circonferenze'],[r.food.length,'Giorni di alimentazione'],[r.cardio.length,'Giorni di cardio']].filter(([n])=>n).map(([n,l])=>row(l,n)).join('')+'</ul>'+
 (!r.hasLoads?'<p class="why">In questo file non ci sono i carichi. Per recuperare anche chili e ripetizioni serve il foglio Google in formato Excel.</p>':'')+
 (r.hasLoads&&empty?'<p class="why">'+(empty===1?'Un allenamento non ha':empty+' allenamenti non hanno')+' chili registrati in CUT30: li trovi comunque nel diario.</p>':'')+
 '<button class="btn big" data-act="import-ok">Aggiungi a Forge30</button>'+
 (by.size?'<details class="how"><summary>I '+by.size+' esercizi riconosciuti</summary><ul class="lines">'+[...by].sort((a,b)=>b[1].n-a[1].n).map(([id,x])=>{const e=byId(id);return row(h(e.name)+'<small>'+many(x.n,'serie','serie')+'</small>',(x.top?it(x.top,2)+' kg × ':'')+x.reps);}).join('')+'</ul></details>':'')+
 (r.bad.length?'<details class="how" open><summary>'+many(r.bad.length,'riga non leggibile','righe non leggibili')+'</summary><p class="quiet">Correggile nel foglio e ripeti il recupero.</p><ul class="lines">'+r.bad.slice(0,60).map(b=>'<li><span>'+h(b.name)+'<small>'+h(/^\d{4}-/.test(b.date)?date(b.date):b.date)+'</small></span><em>'+h(b.why)+'</em></li>').join('')+'</ul></details>':'')+
 (r.twins?'<p class="quiet">'+(r.twins===1?'Una riga era scritta':r.twins+' righe erano scritte')+' due volte nel foglio: ne tengo una sola.</p>':'')+'</div>';
}
export const actions={'import-ok':()=>{
 const m=mergeImport(app.state,found,new Date().toISOString()),n=Object.values(m).reduce((t,l)=>t+l.length,0);for(const [c,l] of Object.entries(m))if(l.length)putMany(c,l);
 const lifted=m.sets.length>0,redo=lifted&&profile()?.history&&!own();if(redo)createPlan({fresh:true});
 found=null;app.ui.sheet=null;if(profile()&&!app.ui.setup&&n){app.page='progressi';app.ui.allDays=false;}render();scrollTo(0,0);
 toast(!n?'Era già tutto in Forge30.':profile()&&!app.ui.setup?'Recuperato tutto.'+(redo?' Ho ricalcolato il programma sui tuoi carichi veri.':''):'Recuperato tutto. Completa il profilo: userò questi carichi.');
}};
export const files={cut30:open};
