import * as db from '../store/local.mjs';
import {empty,mergeState,mergeRecords,COLLECTIONS} from '../store/schema.mjs';
import {GitHubStore} from '../store/github.mjs';
import {strategy,navyBodyFat} from '../engine/profile.mjs';
import {weekOf,adjustPlan,compress,sessionMinutes} from '../engine/planner.mjs';
import {MUSCLES,byId} from '../engine/exercises.mjs';
import {readiness,personalFactor,dayState,chooseSession,weekVolume} from '../engine/recovery.mjs';
import {reviewWeek} from '../engine/review.mjs';
import {assess,adaptiveTdee,due} from '../engine/body.mjs';
import {monday,shift,weekday,num,days} from '../engine/util.mjs';
import {h,it,signed,localDay,dayName,DAYS,chips,chartHover,unlockAudio} from './kit.mjs';
import {bodyMap} from './muscle-map.mjs';
import * as live from './live.mjs';
import * as bodyView from './body-view.mjs';
import * as setup from './setup.mjs';
import * as offline from './offline.mjs';
import {decide} from '../engine/coach.mjs';

export const app={state:empty(),prefs:{voice:true,gym:'A'},page:'oggi',ui:{},live:null,sync:{busy:false,error:null}};
export const $=s=>document.querySelector(s);
export const rows=c=>app.state[c].filter(r=>!r.deleted);
export const today=()=>localDay();
export const profile=()=>rows('profile')[0]||null;
export const plan=()=>rows('plans').sort((a,b)=>a.meso-b.meso||String(a.updated_at).localeCompare(String(b.updated_at))).at(-1)||null;
const persist=()=>db.set('state',app.state).catch(()=>toast('Memoria del telefono piena: libera spazio.'));
let syncTimer;
// Le modifiche restano sul telefono e si contano; vanno su GitHub quando lo decide la persona, o da sole se lo ha chiesto.
const auto=()=>!!(app.prefs.token&&app.prefs.autoSync);
const mark=n=>savePrefs({pending:(app.prefs.pending||0)+n}).catch(()=>{});
export function put(collection,record){const r={...record,updated_at:new Date().toISOString()};app.state[collection]=mergeRecords(app.state[collection].filter(x=>x.id!==r.id),[r]);persist();mark(1);clearTimeout(syncTimer);if(auto())syncTimer=setTimeout(()=>syncNow(true),15000);return r;}
export function putMany(collection,list){app.state[collection]=mergeRecords(app.state[collection],list);persist();if(list.length)mark(list.length);}
export const remove=(c,id)=>{const r=app.state[c].find(x=>x.id===id);if(r)put(c,{id:r.id,date:r.date,deleted:true});};
export const savePrefs=o=>{Object.assign(app.prefs,o);return db.set('prefs',app.prefs);};
export const saveLive=()=>db.set('live',app.live);
let toastTimer;export function toast(t){const e=$('#toast');e.textContent=t;e.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>e.classList.remove('on'),4200);}
export async function syncNow(quiet=false){
 if(app.sync.busy||!app.prefs.token)return;app.sync={busy:true,error:null};const sent=app.prefs.pending||0;
 try{const s=new GitHubStore({repo:app.prefs.repo,token:app.prefs.token}),r=await s.sync(app.state,'telefono');app.state=mergeState(app.state,r.state);await persist();await savePrefs({lastSync:new Date().toISOString(),pending:Math.max(0,(app.prefs.pending||0)-sent)});app.sync={busy:false,error:null};if(!quiet)toast(r.pushed?'Archivio aggiornato su GitHub.':'Archivio già allineato.');}
 catch(e){app.sync={busy:false,error:navigator.onLine===false?'Sei senza rete: i dati sono al sicuro sul telefono, caricali più tardi.':e.message};if(!quiet)toast(app.sync.error);}
 if(!app.live&&!quiet)render();
}
/** Tutto ciò che l'interfaccia deve sapere, ricalcolato dai dati. */
export function brain(){
 const p=profile(),pl=plan(),t=today(),sets=rows('sets'),checkins=rows('checkins'),measures=rows('measures'),photos=rows('photos');if(!p||!pl)return null;
 const factor=personalFactor(sets.filter(s=>days(s.date,t)<=60),checkins.filter(c=>days(c.date,t)<=60)),ready=readiness(sets,Date.now(),factor),check=checkins.find(c=>c.date===t)||null;
 const weight=measures.filter(m=>m.weight).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.weight||p.weight,now={...p,weight};
 const latest=k=>measures.filter(m=>m[k]).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.[k];
 const photo=photos.filter(x=>x.m?.waist&&days(x.date,t)<=45).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
 const navy=navyBodyFat({sex:p.sex,height:p.height,waist:latest('waist')??photo?.m.waist,neck:latest('neck'),hips:latest('hips')??photo?.m.hips});
 const base=strategy(now,{bodyfat:navy?.mid??null}),tdee=adaptiveTdee({food:rows('food'),measures,today:t,formula:base.maintenance}),adjust=rows('decisions').filter(d=>d.kind==='kcal'&&(!pl||d.date>=(app.state.profile[0]?.since||'0'))).reduce((s,d)=>s+d.kcal,0);
 const strat=strategy(now,{bodyfat:navy?.mid??null,tdee:tdee.tdee,adjust}),body=assess({measures,sets,food:rows('food'),today:t,strategy:strat,decisions:rows('decisions')});
 const sessions=rows('sessions'),mon=monday(t),deload=rows('decisions').some(d=>d.kind==='scarico'&&d.week===mon);
 const choice=chooseSession({plan:pl,sessions,date:t,ready});
 const reviewed=rows('decisions').some(d=>d.kind==='revisione'&&d.week===mon),review=!reviewed&&days(pl.start,t)>=7?reviewWeek({plan:pl,sets,sessions,checkins,today:t,bodyStatus:body.status}):null;
 return {p:now,plan:pl,t,ready,check,day:dayState(check),navy,strat,tdee,body,choice,deload,review,week:weekVolume(sets,t),due:due(measures,t,strat.hidden)};
}
const stateIcon={piena:'▲',prudente:'◆',leggera:'▼',dolore:'✕',normale:'●'};
function checkinForm(){const u=app.ui.check||={sleep:7,energy:3,stress:3,sore:{},pain:false};
 return '<section class="block"><h2>Come stai oggi?</h2><p class="quiet">Dieci secondi: la seduta si adatta alla risposta.</p>'+
 '<label class="range"><span>Sonno</span><input type="range" min="3" max="10" step=".5" value="'+u.sleep+'" data-input="check.sleep"><output>'+it(u.sleep)+' h</output></label>'+
 '<div class="field"><span>Energia</span>'+chips('check.energy',{1:'A terra',2:'Poca',3:'Normale',4:'Buona',5:'Al massimo'},u.energy)+'</div>'+
 '<div class="field"><span>Stress</span>'+chips('check.stress',{1:'Nullo',2:'Poco',3:'Medio',4:'Alto',5:'Altissimo'},u.stress)+'</div>'+
 '<div class="field"><span>Muscoli ancora indolenziti</span>'+chips('check.soreList',MUSCLES,Object.keys(u.sore),{multi:true,act:'sore'})+'</div>'+
 '<button type="button" class="chip warn" aria-pressed="'+u.pain+'" data-act="pain">Ho un dolore articolare o insolito</button>'+
 '<div class="row"><button class="btn" data-act="save-check">Adatta la seduta</button><button class="btn ghost" data-act="skip-check">Salta</button></div></section>';}
const itemLine=(i,e)=>'<li><span>'+h(e.name)+'</span><b>'+i.sets+' × '+i.reps.join('–')+'</b></li>';
const shorten=(b,s)=>app.ui.short&&!b.deload?compress(s.items,35):s.items;
function pageToday(b){
 const {choice:c,strat:s}=b,ses=c.best,show=c.train||app.ui.force,food=rows('food').find(f=>f.date===b.t),cardio=b.plan.cardio.sessions.find(x=>x.day===weekday(b.t)),cd=rows('cardio').filter(x=>x.date===b.t).reduce((t,x)=>t+x.minutes,0);
 let o='<header class="top"><p>'+h(dayName(b.t))+'</p><h1>'+(s.safety.noTrain?'Prima il medico':show&&ses?h(ses.name):c.done.length===b.plan.sessions.length?'Settimana completa':'Giorno di recupero')+'</h1></header>';
 if(s.safety.noTrain)return o+'<p class="lead">'+h(s.safety.notes[0])+'</p><button class="btn" data-act="page" data-value="profilo">Apri il profilo</button>';
 o+='<section class="hero"><div>'+bodyMap(Object.fromEntries(Object.entries(b.ready).map(([m,v])=>[m,v/100])),'recovery','Prontezza muscolare stimata')+'<p class="legend"><i></i>Più è pieno, più il muscolo è pronto</p></div><div class="hero-text"><p>'+h(c.reason)+'</p>'+
  (show?'<p class="state"><b>'+stateIcon[b.day.level]+'</b> '+h(b.day.text)+'</p>':'')+(b.deload?'<p class="state"><b>▼</b> Settimana di scarico: metà serie, stesso carico.</p>':'')+'</div></section>';
 const news=coachLog(3);if(news.length)o+='<section class="block notice"><h2>Cosa ho cambiato</h2>'+news.flatMap(d=>d.log).map(x=>'<p>'+h(x)+'</p>').join('')+'</section>';
 if(!b.check&&!app.ui.skipCheck&&show)o+=checkinForm();
 if(show&&ses)o+='<section class="block"><div class="split"><h2>'+(b.deload?'Scarico':'Settimana '+Math.max(1,weekOf(b.plan,b.t))+' di '+b.plan.weeks)+'</h2><span class="quiet">circa '+(app.ui.short?sessionMinutes(shorten(b,ses)):ses.minutes)+' min</span></div><ul class="lines">'+shorten(b,ses).map(i=>itemLine(i,byId(i.ex))).join('')+'</ul><button class="btn big" data-act="start" data-value="'+ses.key+'">Inizia la seduta</button>'+(b.deload?'':'<button class="chip" aria-pressed="'+!!app.ui.short+'" data-act="short">Oggi ho poco tempo</button>')+'</section>';
 else if(ses)o+='<section class="block"><button class="btn ghost" data-act="force">Voglio allenarmi comunque</button></section>';
 if(b.due.length)o+='<section class="block"><h2>Da misurare</h2><form data-form="measure" class="inline">'+b.due.map(k=>'<label>'+(k==='weight'?'Peso, a digiuno':'Vita all’ombelico')+'<span class="unit"><input name="'+k+'" inputmode="decimal" autocomplete="off"><i>'+(k==='weight'?'kg':'cm')+'</i></span></label>').join('')+'<button class="btn">Salva</button></form></section>';
 if(cardio||cd)o+='<section class="block"><h2>Cardio</h2><p>'+(cd?'<b>'+cd+' min</b> registrati oggi. ':'')+(cardio?cardio.minutes+' min '+cardio.when+', tra '+b.plan.cardio.zone.join(' e ')+' battiti: riesci ancora a parlare. Camminata in salita, bici o ellittica.':'')+'</p><form data-form="cardio" class="inline"><label>Minuti fatti<span class="unit"><input name="minutes" inputmode="numeric" value="'+(cardio?.minutes||'')+'"><i>min</i></span></label><button class="btn ghost">Registra</button></form></section>';
 if(!s.hidden)o+='<section class="block"><div class="split"><h2>Mangia</h2><span class="quiet">'+(s.measured?'dispendio misurato su di te':'dispendio stimato')+'</span></div><dl class="figures"><div><dt>Calorie</dt><dd>'+it(s.kcal,0)+'</dd></div><div><dt>Proteine</dt><dd>'+s.protein+' g</dd></div><div><dt>Carboidrati</dt><dd>'+s.carbs+' g</dd></div><div><dt>Grassi</dt><dd>'+s.fat+' g</dd></div></dl>'+
  '<form data-form="food" class="inline"><label>Calorie di oggi<span class="unit"><input name="kcal" inputmode="numeric" value="'+(food?.kcal??'')+'"><i>kcal</i></span></label><label>Proteine<span class="unit"><input name="protein" inputmode="numeric" value="'+(food?.protein??'')+'"><i>g</i></span></label><button class="btn ghost">Salva</button></form>'+
  (b.tdee.ready?'':'<p class="quiet">Con 14 giorni di calorie e 6 pesate il motore smette di stimare e misura il tuo dispendio reale. Giorni registrati: '+b.tdee.days+'.</p>')+'</section>';
 return o+uploadCard()+offline.card(true);
}
/** Promemoria di caricamento: compare solo se c'è qualcosa da caricare. */
export function uploadCard(){const n=app.prefs.pending||0;return app.prefs.token&&n&&!app.prefs.autoSync?'<section class="block"><h2>Da caricare su GitHub</h2><p>'+(n===1?'Una modifica è':n+' modifiche sono')+' solo su questo telefono.</p>'+(app.sync.error?'<p class="why">'+h(app.sync.error)+'</p>':'')+'<button class="btn ghost" data-act="sync">Carica adesso</button></section>':'';}
function pagePlan(b){const P=b.plan,done=b.choice.done,past=coachLog(60).slice(0,6);
 let o='<header class="top"><p>Ciclo '+P.meso+', settimana '+Math.max(1,weekOf(P,b.t))+' di '+P.weeks+'</p><h1>Programma</h1></header>';
 o+='<section class="week">'+DAYS.map((d,i)=>{const s=P.sessions.find(x=>x.day===i),c=P.cardio.sessions.find(x=>x.day===i);return '<details class="day'+(i===weekday(b.t)?' now':'')+'"'+(s?'':' data-rest')+'><summary><b>'+d+'</b><span>'+(s?h(s.name):'Riposo')+(c?'<small>Cardio '+c.minutes+' min</small>':'')+'</span>'+(s?'<em>'+(done.includes(s.key)?'✓ fatta':s.minutes+' min')+'</em>':'')+'</summary>'+(s?'<ul class="lines">'+s.items.map(x=>itemLine(x,byId(x.ex))).join('')+'</ul>':'')+'</details>';}).join('')+'</section>';
 o+='<section class="block"><h2>Serie per muscolo</h2><p class="quiet">Fatte questa settimana, sul totale in programma. La tacca è l’obiettivo; una serie indiretta vale mezza.</p><div class="bars">'+Object.keys(MUSCLES).map(m=>{const v=P.volume[m].sets,T=P.targets[m],max=Math.max(...Object.keys(MUSCLES).map(k=>Math.max(P.volume[k].sets,P.targets[k],b.week[k])));return '<div class="bar"><span>'+MUSCLES[m]+'</span><div><i class="plan" style="width:'+v/max*100+'%"></i><i class="done" style="width:'+b.week[m]/max*100+'%"></i><u style="left:'+T/max*100+'%"></u></div><b>'+it(b.week[m])+' / '+it(v)+'</b></div>';}).join('')+'</div>'+
  (P.gaps.length?'<p class="quiet">Senza attrezzi adatti questi muscoli lavorano poco o solo indirettamente: '+P.gaps.map(m=>MUSCLES[m].toLowerCase()).join(', ')+'.</p>':'')+(Object.keys(MUSCLES).some(m=>P.volume[m].sets<P.targets[m]*.7&&!P.gaps.includes(m))?'<p class="quiet">Dove le serie sono sotto la tacca è una scelta: è il lavoro che oggi riesci a recuperare. Sale con i risultati.</p>':'')+'</section>';
 if(P.why)o+='<section class="block"><details class="how"><summary>Perché questo programma</summary>'+whyList(P)+'</details>'+(past.length?'<details class="how"><summary>Le correzioni fatte finora</summary>'+past.map(d=>'<p><b>'+h(dayName(d.date,{day:'numeric',month:'long'}))+'.</b> '+d.log.map(h).join(' ')+'</p>').join('')+'</details>':'')+'</section>';
 return o;
}
const TABS={oggi:['Oggi','M4 12h3l2-6 4 12 3-9 1 3h3'],programma:['Programma','M4 6h16M4 12h16M4 18h10'],corpo:['Corpo','M12 4a2 2 0 110 4 2 2 0 010-4M6 11h12M12 9v6m0 0l-3 6m3-6l3 6'],profilo:['Profilo','M4 7h9m4 0h3M4 17h3m4 0h9M15 5v4M9 15v4']};
export function render(){
 const v=$('#view'),n=$('#nav');
 if(app.live){n.hidden=true;v.innerHTML=live.view();document.body.dataset.mode='live';return;}
 document.body.dataset.mode='';
 if(!profile()||app.ui.setup){n.hidden=true;v.innerHTML=setup.wizard();return;}
 if(!plan()){createPlan();}
 if(app.ui.reveal&&plan().why){n.hidden=true;v.innerHTML=reveal();return;}
 const b=brain();n.hidden=false;n.innerHTML=Object.entries(TABS).map(([k,[l,d]])=>'<button data-act="page" data-value="'+k+'"'+(app.page===k?' aria-current="page"':'')+'><svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>'+l+'</button>').join('');
 v.innerHTML=app.page==='programma'?pagePlan(b):app.page==='corpo'?bodyView.view(b):app.page==='profilo'?setup.view(b):pageToday(b);
 if(app.page==='corpo')bodyView.after();
}
/** Il coach decide e salva: profilo regolato più programma. fresh: come se fosse il primo (dopo l'importazione dello storico). */
export function createPlan({keep=false,fresh=false}={}){
 const p=profile(),old=fresh?null:plan(),measures=rows('measures'),weight=measures.filter(m=>m.weight).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.weight||p.weight;
 const photo=rows('photos').filter(x=>days(x.date,today())<=60).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.m||null;
 const r=decide({...p,weight},{today:today(),sets:rows('sets'),sessions:rows('sessions'),measures,photo,previous:old,adj:old?.adj||null,keep});
 put('profile',{...p,...r.profile,id:'profile',start:p.start||today(),since:p.goal===r.profile.goal&&p.since?p.since:today()});put('plans',r.plan);return r;
}
/** Correzioni automatiche: volume, scarico, nuovo ciclo, giorni, calorie. Ogni modifica viene spiegata, mai chiesta. */
export function autoCoach(){
 if(app.live||app.ui.setup||!profile()?.history||!plan())return;let b=brain();if(!b||b.strat.safety.noTrain)return;const mon=monday(b.t),log=[];
 if(b.review){const r=b.review,names=ms=>ms.map(m=>MUSCLES[m].toLowerCase()).join(', '),up=Object.keys(r.deltas).filter(m=>r.deltas[m]>0),down=Object.keys(r.deltas).filter(m=>r.deltas[m]<0);
  if(Object.keys(r.deltas).length){put('plans',adjustPlan(b.plan,r.deltas));if(up.length)log.push('Due serie in più: '+names(up)+'. Il recupero è buono ma la forza è ferma.');if(down.length)log.push('Due serie in meno: '+names(down)+'. La forza era in calo, serve recupero.');}
  if(r.deload){put('decisions',{id:'scarico-'+mon,date:b.t,kind:'scarico',week:mon});log.push(r.text);}
  if(weekOf(b.plan,b.t)>b.plan.weeks&&!r.deload){const was=b.plan.sessions.length,x=createPlan();log.push('Nuovo ciclo: tengo gli esercizi principali, così i confronti valgono, e ruoto gli altri.');if(x.plan.sessions.length!==was)log.push(x.decisions.find(d=>d.k==='Giorni').why);}
  else if(!b.choice.done.length){const old=plan(),x=decide({...profile(),weight:b.p.weight},{today:b.t,sets:rows('sets'),sessions:rows('sessions'),measures:rows('measures'),previous:old,adj:old.adj||null,keep:true});
   if(x.changed){createPlan({keep:true});log.push(...x.decisions.filter(d=>d.k==='Giorni'&&x.plan.sessions.length!==old.sessions.length||d.k==='Durata'&&x.profile.minutes!==old.budget).map(d=>d.v+'. '+d.why));}}
  put('decisions',{id:'revisione-'+mon,date:b.t,kind:'revisione',week:mon,deltas:r.deltas});b=brain();}
 if(b.body.propose){const k=b.body.propose;put('decisions',{id:'kcal-'+b.t,date:b.t,kind:'kcal',kcal:k.kcal,week:mon});log.push(signed(k.kcal,0)+' kcal al giorno. '+k.why);}
 if(log.length)put('decisions',{id:'coach-'+b.t,date:b.t,kind:'coach',week:mon,log});
}
const coachLog=n=>rows('decisions').filter(d=>d.kind==='coach'&&days(d.date,today())<=n).sort((a,b)=>b.date.localeCompare(a.date));
export const whyList=pl=>'<dl class="why-list">'+(pl.why||[]).map(d=>'<div><dt>'+h(d.k)+'</dt><dd><b>'+h(d.v)+'</b><p>'+h(d.why)+'</p></dd></div>').join('')+'</dl>';
const reveal=()=>'<div class="wizard"><header class="top"><p>Forge30</p><h1>Ecco il tuo programma</h1></header><p class="lead">L’ho costruito su di te. Da qui in poi lo correggo io, con i tuoi risultati.</p>'+whyList(plan())+'<button class="btn big" data-act="reveal-ok">Iniziamo</button></div>';
const setPath=(path,value)=>{const k=path.split('.'),l=k.pop();let o=app.ui;for(const x of k)o=o[x]||={};o[l]=value;};
const actions={
 page:v=>{$('#toast').classList.remove('on');app.page=v;app.ui.force=false;render();scrollTo(0,0);},
 force:()=>{app.ui.force=true;render();},
 pain:()=>{app.ui.check.pain=!app.ui.check.pain;render();},
 sore:(v)=>{const s=app.ui.check.sore;if(s[v])delete s[v];else s[v]=2;render();},
 'skip-check':()=>{app.ui.skipCheck=true;render();},
 'save-check':()=>{const u=app.ui.check;put('checkins',{id:'check-'+today(),date:today(),at:new Date().toISOString(),sleep:u.sleep,energy:Number(u.energy),stress:Number(u.stress),sore:u.sore,pain:u.pain});render();},
 start:v=>{$('#toast').classList.remove('on');unlockAudio();live.start(brain(),v,!!app.ui.short);app.ui.short=false;render();scrollTo(0,0);},
 'reveal-ok':()=>{app.ui.reveal=false;app.page='oggi';render();scrollTo(0,0);},short:()=>{app.ui.short=!app.ui.short;render();},
 pick:(v,el)=>{const name=el.dataset.name;if(el.dataset.multi){const k=name.split('.'),a=k.reduce((o,x)=>o?.[x],app.ui)||[];setPath(name,a.includes(v)?a.filter(x=>x!==v):[...a,v]);}else setPath(name,v);render();}
};
const forms={
 measure:f=>{const m=rows('measures').find(x=>x.date===today())||{id:'m-'+today(),date:today()},lim={weight:[30,300],waist:[40,200],hips:[50,200],neck:[20,70],arm:[15,70],thigh:[25,110],chest:[50,200]};let n=0;for(const [k,v] of f){const x=num(v);if(x===null)continue;if(!lim[k]||x<lim[k][0]||x>lim[k][1])throw Error('Controlla il valore: '+v);m[k]=x;n++;}if(!n)throw Error('Inserisci almeno una misura.');put('measures',m);toast('Misura salvata.');render();},
 food:f=>{const k=num(f.get('kcal')),p=num(f.get('protein'));if(k===null||k<0||k>12000)throw Error('Inserisci le calorie della giornata.');put('food',{id:'food-'+today(),date:today(),kcal:k,protein:p});toast('Giornata salvata.');render();},
 cardio:f=>{const m=num(f.get('minutes'));if(!m||m<1||m>400)throw Error('Inserisci i minuti fatti.');put('cardio',{id:'cardio-'+Date.now(),date:today(),minutes:m});toast('Cardio registrato.');render();}
};
Object.assign(actions,live.actions,bodyView.actions,setup.actions,offline.actions);Object.assign(forms,setup.forms);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-act]');if(!el||el.disabled)return;const f=actions[el.dataset.act];if(!f)return;try{await f(el.dataset.value,el);}catch(err){if(!(err instanceof Error)||err.constructor!==Error)console.error(err);toast(err.message);}});
document.addEventListener('submit',async e=>{e.preventDefault();const f=forms[e.target.dataset.form];if(f)try{await f(new FormData(e.target),e.target);}catch(err){toast(err.message);}});
document.addEventListener('input',e=>{const p=e.target.dataset.input;if(!p)return;setPath(p,e.target.type==='range'?Number(e.target.value):e.target.value);const o=e.target.parentElement.querySelector('output');if(o)o.textContent=it(e.target.value)+' h';});
document.addEventListener('change',async e=>{const f=e.target.dataset.file;if(!f||!e.target.files?.[0])return;try{await (bodyView.files[f]||setup.files[f])(e.target.files[0]);}catch(err){console.error(err);toast(err.message||'File non leggibile.');}e.target.value='';});
document.addEventListener('pointermove',chartHover);document.addEventListener('pointerdown',chartHover);
addEventListener('online',()=>{if(auto())syncNow(true);});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(app.live)live.resume();else if(profile()&&!app.ui.setup&&app.ui.day&&app.ui.day!==today()){app.ui={day:today()};autoCoach();render();}app.ui.day=today();}else if(auto())syncNow(true);});
(async()=>{
 try{const s=await db.get('state');if(s)app.state=mergeState(empty(),s);Object.assign(app.prefs,await db.get('prefs')||{});app.live=await db.get('live')||null;}catch(e){console.error(e);toast('Archivio locale non leggibile.');}
 app.ui.day=today();if(!profile())app.ui.setup=setup.blank();else if(!profile().history&&!app.live)app.ui.setup=setup.fromProfile(profile());else autoCoach();render();if(app.live)live.resume();if(auto())syncNow(true).then(()=>{if(!app.live&&document.activeElement===document.body)render();});
 offline.check().then(()=>{if(!app.live&&!app.ui.setup)render();}).catch(()=>{});navigator.storage?.persist?.();if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
