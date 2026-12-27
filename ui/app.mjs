import * as db from '../store/local.mjs';
import {empty,mergeState,mergeRecords,COLLECTIONS} from '../store/schema.mjs';
import {GitHubStore} from '../store/github.mjs';
import {strategy} from '../engine/profile.mjs';
import {current,checks,change} from '../engine/composition.mjs';
import {dueToday,nextCheck,weighDays} from '../engine/agenda.mjs';
import {weekOf,adjustPlan} from '../engine/planner.mjs';
import {MUSCLES} from '../engine/exercises.mjs';
import {readiness,personalFactor,dayState,chooseSession,weekVolume} from '../engine/recovery.mjs';
import {reviewWeek} from '../engine/review.mjs';
import {assess,adaptiveTdee} from '../engine/body.mjs';
import {analyse,todaySignals} from '../engine/markers.mjs';
import {monday,num,days,shift} from '../engine/util.mjs';
import {h,it,signed,localDay,chartHover,unlockAudio,native,icon} from './kit.mjs';
import {defs} from './muscle-map.mjs';
import * as pages from './pages.mjs';
import * as live from './live.mjs';
import * as bodyView from './body-view.mjs';
import * as orbitView from './orbit-view.mjs';
import * as setup from './setup.mjs';
import * as offline from './offline.mjs';
import * as figureView from './figure-view.mjs';
import * as markersView from './markers-view.mjs';
import {incoming} from './cut30.mjs';
import {fixed} from '../engine/figure.mjs';
import {rescale} from '../engine/photo.mjs';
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
 const fed=rows('food').filter(f=>!f.entries||f.full);
 const comp=current({profile:now,measures,photos,today:t}),story=comp?checks({profile:now,measures,photos,today:t}):[];
 const base=strategy(now,{bodyfat:comp?.mid??null}),tdee=adaptiveTdee({food:fed,measures,today:t,formula:base.maintenance}),adjust=rows('decisions').filter(d=>d.kind==='kcal'&&(!pl||d.date>=(app.state.profile[0]?.since||'0'))).reduce((s,d)=>s+d.kcal,0);
 const strat=strategy(now,{bodyfat:comp?.mid??null,tdee:tdee.tdee,adjust}),body=assess({measures,sets,food:fed,today:t,strategy:strat,decisions:rows('decisions')});
 const markers=analyse({checkins,sets,measures,food:rows('food'),strat,today:t});
 const sessions=rows('sessions'),mon=monday(t),deload=rows('decisions').some(d=>d.kind==='scarico'&&d.week===mon);
 const choice=chooseSession({plan:pl,sessions,date:t,ready});
 const reviewed=rows('decisions').some(d=>d.kind==='revisione'&&d.week===mon),review=!reviewed&&days(pl.start,t)>=7?reviewWeek({plan:pl,sets,sessions,checkins,today:t,bodyStatus:body.status,strain:markers.score}):null;
 return {p:now,plan:pl,t,ready,check,day:dayState(check,todaySignals(check,checkins,t)),markers,comp,checks:story,shift:story.length>1?change(story.at(-2),story.at(-1),body.strength):null,strat,tdee,body,choice,deload,review,week:weekVolume(sets,t),due:dueToday({plan:pl,measures,today:t,hidden:strat.hidden})};
}
/** Promemoria di caricamento: compare solo se c'è qualcosa da caricare. */
export function uploadCard(){const n=app.prefs.pending||0;return app.prefs.token&&n&&!app.prefs.autoSync?'<section class="card"><h2>Da caricare su GitHub</h2><p>'+(n===1?'Una modifica è':n+' modifiche sono')+' solo su questo telefono.</p>'+(app.sync.error?'<p class="why">'+h(app.sync.error)+'</p>':'')+'<button class="btn ghost" data-act="sync">Carica adesso</button></section>':'';}
const TABS={oggi:['Oggi','M13 3L5 14h6l-1 7 8-11h-6z'],programma:['Programma','M5 6h14v14H5zM5 10h14M9 3v4M15 3v4'],progressi:['Progressi','M4 19h16M7 16v-5M12 16V6M17 16v-8'],corpo:['Corpo','M12 3.5a2.300 2.300 0 110 4.600 2.300 2.300 0 010-4.600M6 11h12M12 11v4m0 0l-3 6m3-6l3 6'],profilo:['Profilo','M12 4a4 4 0 110 8 4 4 0 010-8M4.500 20.500c.8-4 3.700-6 7.500-6s6.700 2 7.500 6']};
const VIEWS={oggi:pages.today,programma:pages.program,progressi:b=>b.strat.safety.noBody?pages.progress(b):'<div class="seg wide-seg">'+[['allenamento','Allenamento'],['fisico','Fisico']].map(([k,l])=>'<button data-act="progress-tab" data-value="'+k+'" aria-pressed="'+((app.ui.progressTab||'allenamento')===k)+'">'+l+'</button>').join('')+'</div>'+(app.ui.progressTab==='fisico'?figureView.view(b):pages.progress(b)),corpo:b=>bodyView.busy()?bodyView.view(b):'<div class="seg wide-seg"><button data-act="body-tab" data-value="corpo" aria-pressed="'+(app.ui.bodyTab!=='parametri')+'">Corpo</button><button data-act="body-tab" data-value="parametri" aria-pressed="'+(app.ui.bodyTab==='parametri')+'">Parametri</button></div>'+(app.ui.bodyTab==='parametri'?markersView.view(b):bodyView.view(b)),profilo:b=>setup.view(b)};
/** Scheda dal basso. Resta aperta tra un ridisegno e l'altro senza ripetere l'animazione né perdere la posizione. */
function drawSheet(b){const s=$('#sheet'),open=!!app.ui.sheet,was=!s.hidden&&s.dataset.k===app.ui.sheet,y=s.querySelector('.sheet')?.scrollTop||0;document.documentElement.classList.toggle('locked',open);if(!open){s.hidden=true;s.innerHTML='';return;}
 const kept=was?[...s.querySelectorAll('input[name]')].map(i=>[i.name,i.value]):[];s.innerHTML=pages.sheet(b);s.hidden=false;s.dataset.k=app.ui.sheet;s.classList.toggle('still',was);if(was){s.querySelector('.sheet').scrollTop=y;for(const [n,v] of kept){const i=s.querySelector('input[name="'+n+'"]');if(i&&!app.ui.clear)i.value=v;}}app.ui.clear=false;if(app.ui.sheet.startsWith('foto:'))bodyView.loadPhotos();}
export function render(){
 const v=$('#view'),n=$('#nav');if(!$('#defs').firstChild)$('#defs').innerHTML=defs();
 const paint=(k,html,after)=>{const open=v.dataset.k===k?new Set([...v.querySelectorAll('details')].map((d,i)=>d.open?i:-1)):null;v.innerHTML=html;if(open)v.querySelectorAll('details').forEach((d,i)=>{if(open.has(i))d.open=true;});v.classList.toggle('enter',v.dataset.k!==k);v.dataset.k=k;after?.();};
 if(app.live){n.hidden=true;drawSheet(null);document.body.dataset.mode='live';paint('live-'+app.live.i+app.live.stage,live.view());return;}
 document.body.dataset.mode='';
 if(!profile()||app.ui.setup){n.hidden=true;if(app.ui.sheet!=='import')app.ui.sheet=null;drawSheet(null);paint('setup-'+app.ui.setup?.step,setup.wizard());return;}
 if(!plan()){createPlan();}
 if(app.ui.reveal&&plan().why){n.hidden=true;drawSheet(null);paint('reveal',reveal());return;}
 const b=brain();n.hidden=false;n.innerHTML=Object.entries(TABS).map(([k,[l,d]])=>'<button data-act="page" data-value="'+k+'"'+(app.page===k?' aria-current="page"':'')+'><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg></i>'+l+'</button>').join('');
 paint(app.page,VIEWS[app.page](b),app.page==='corpo'?markersView.after:app.page==='progressi'?figureView.after:null);drawSheet(b);
}
/** Promemoria nativi nei giorni di allenamento, un'ora prima di quando la persona si allena di solito. */
export function reminders(){
 if(!native)return;const P=plan(),on=app.prefs.remind!==false&&P&&profile()&&!brain().strat.safety.noTrain;
 const at=rows('sessions').filter(s=>s.startedAt&&s.status==='conclusa').slice(-12).map(s=>{const d=new Date(s.startedAt);return d.getHours()*60+d.getMinutes();}).sort((a,b)=>a-b),t=at.length>=3?Math.max(420,Math.min(1260,at[at.length>>1]-60)):1050;
 app.ui.remindAt=t;const L=[];
 if(on){const b=brain(),hid=b.strat.hidden,N=b.strat.safety.noBody?null:nextCheck({plan:P,photos:rows('photos'),goal:b.p.goal,since:profile().start,today:b.t}),D=new Date();
  for(const s of P.sessions)L.push({day:s.day,hour:Math.floor(t/60),minute:t%60,title:'Oggi: '+s.name,text:'Circa '+s.minutes+' minuti, '+s.items.reduce((n,i)=>n+i.sets,0)+' serie. Il programma è pronto.'});
  if(!hid)for(const d of weighDays(P))L.push({day:d,hour:7,minute:30,title:'Pesata a digiuno',text:'Salta se l’hai già fatta. Un tocco e la registri.'});
  // Se il body check di oggi è già passato d'orario, l'avviso torna domani finché non è fatto.
  if(N)L.push({date:N.due&&D.getHours()>=8?shift(b.t,1):N.date,hour:7,minute:45,title:N.first?'Primo body check':'Oggi body check',text:'Prima di mangiare e di allenarti: peso e quattro scatti allo specchio.'});}
 native.reminders(JSON.stringify(L));
}
/** Il coach decide e salva: profilo regolato più programma. fresh: come se fosse il primo (dopo l'importazione dello storico). */
export function createPlan({keep=false,fresh=false}={}){
 const p=profile(),old=fresh?null:plan(),measures=rows('measures'),weight=measures.filter(m=>m.weight).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)?.weight||p.weight;
 const photo=rows('photos').filter(x=>days(x.date,today())<=60).sort((a,b)=>a.date.localeCompare(b.date)).at(-1)||null;
 const r=decide({...p,weight},{today:today(),sets:rows('sets'),sessions:rows('sessions'),measures,photo:photo&&fixed(photo),comp:current({profile:{...p,weight},measures,photos:rows('photos'),today:today()}),previous:old,adj:old?.adj||null,strain:old?brain().markers.score:null,keep});
 put('profile',{...p,...r.profile,id:'profile',start:p.start||today(),since:p.goal===r.profile.goal&&p.since?p.since:today()});put('plans',r.plan);return r;
}
/** Prima misura vera del corpo: il programma di partenza, costruito sui dati dichiarati, viene rifatto subito e non al ciclo dopo. */
export function calibrate(){
 app.ui.retuned=null;const old=plan(),b=brain();if(!old||old.calibrated||!b?.comp||b.strat.safety.noTrain)return;
 const goal=profile().goal,pri=JSON.stringify(profile().priority||[]),begun=rows('sets').some(s=>s.date>=old.start),kcal=app.ui.kcalBefore,r=createPlan(begun||old.meso>1?{keep:true}:{fresh:true}),log=[],D=k=>r.decisions.find(d=>d.k===k);
 log.push(r.profile.goal!==goal?'Nuovo obiettivo: '+D('Obiettivo').v.toLowerCase()+'. '+D('Obiettivo').why:'Obiettivo confermato: '+D('Obiettivo').v.toLowerCase()+'.');
 if(JSON.stringify(r.profile.priority||[])!==pri&&D('Priorità'))log.push('Più spazio a '+D('Priorità').v.toLowerCase()+': le foto dicono che sono indietro.');
 const now=brain();if(kcal&&now.strat.kcal&&Math.abs(now.strat.kcal-kcal)>=20)log.push('Calorie da '+it(kcal,0)+' a '+it(now.strat.kcal,0)+' al giorno: ora partono dalla tua composizione, non da una media.');
 put('plans',{...plan(),calibrated:today()});put('decisions',{id:'coach-'+today(),date:today(),kind:'coach',week:monday(today()),log:['Programma ricalibrato sulle tue misure.',...log]});app.ui.retuned=log;
}
/** Su che cosa poggia il programma: misurato, dichiarato o soltanto stimato. */
export function basis(b){const m=rows('measures'),n=new Set(rows('sessions').filter(s=>s.status==='conclusa').map(s=>s.date)).size,l=Object.values(profile().lifts||{}).filter(x=>x?.kg).length,src=b.comp?.source,ph=rows('photos').length;
 return [['Peso',...(m.filter(x=>x.weight).length>1?['misurato','dalle pesate in diario']:['dichiarato','dalle tue risposte'])],['Grasso e massa magra',src?'misurato':'stimato',src?(src==='foto'?'dalle foto':'dal metro')+': grasso tra '+it(b.comp.low,0)+' e '+it(b.comp.high,0)+'%':'da peso, statura ed età: può sbagliare di molto'],['Proporzioni',ph?'misurato':'manca',ph?'dalle foto':'servono due foto'],['Forza',n?'misurato':l?'dichiarato':'manca',n?'da '+n+(n===1?' allenamento':' allenamenti')+' in diario':l?'dalle serie che hai indicato':'primi carichi prudenti, corretti dopo ogni serie'],['Giorni, attrezzi, salute','dichiarato','dalle tue risposte']].filter(([l])=>!b.strat.safety.noBody||!['Grasso e massa magra','Proporzioni'].includes(l)&&!(b.strat.hidden&&l==='Peso'));}
export const basisList=b=>'<ul class="lines basis">'+basis(b).map(([l,s,t])=>'<li><span>'+l+'<small>'+t+'</small></span><b data-s="'+s+'">'+s+'</b></li>').join('')+'</ul>';
/** Correzioni automatiche: volume, scarico, nuovo ciclo, giorni, calorie. Ogni modifica viene spiegata, mai chiesta. */
export function autoCoach(){
 if(app.live||app.ui.setup||!profile()?.history||!plan())return;let b=brain();if(!b||b.strat.safety.noTrain)return;const mon=monday(b.t),log=[];
 if(b.review){const r=b.review,names=ms=>ms.map(m=>MUSCLES[m].toLowerCase()).join(', '),up=Object.keys(r.deltas).filter(m=>r.deltas[m]>0),down=Object.keys(r.deltas).filter(m=>r.deltas[m]<0);
  if(Object.keys(r.deltas).length){put('plans',adjustPlan(b.plan,r.deltas));if(up.length)log.push('Due serie in più: '+names(up)+'. Il recupero è buono ma la forza è ferma.');if(down.length)log.push('Due serie in meno: '+names(down)+'. La forza era in calo, serve recupero.');}
  if(r.deload){put('decisions',{id:'scarico-'+mon,date:b.t,kind:'scarico',week:mon});log.push(r.text);}
  if(weekOf(b.plan,b.t)>b.plan.weeks&&!r.deload){const was=b.plan.sessions.length,x=createPlan();log.push('Nuovo ciclo: tengo gli esercizi principali, così i confronti valgono, e ruoto gli altri.');const why=x.decisions.find(d=>d.k==='Giorni').why;if(x.plan.sessions.length!==was||b.markers.score>=50&&why.startsWith('Hai completato'))log.push(why);}
  else if(!b.choice.done.length){const old=plan(),x=decide({...profile(),weight:b.p.weight},{today:b.t,sets:rows('sets'),sessions:rows('sessions'),measures:rows('measures'),previous:old,adj:old.adj||null,keep:true});
   if(x.changed){createPlan({keep:true});log.push(...x.decisions.filter(d=>d.k==='Giorni'&&x.plan.sessions.length!==old.sessions.length||d.k==='Durata'&&x.profile.minutes!==old.budget).map(d=>d.v+'. '+d.why));}}
  put('decisions',{id:'revisione-'+mon,date:b.t,kind:'revisione',week:mon,deltas:r.deltas});b=brain();}
 if(b.body.propose){const k=b.body.propose;put('decisions',{id:'kcal-'+b.t,date:b.t,kind:'kcal',kcal:k.kcal,week:mon});log.push(signed(k.kcal,0)+' kcal al giorno. '+k.why);}
 if(log.length)put('decisions',{id:'coach-'+b.t,date:b.t,kind:'coach',week:mon,log});
}
export const coachLog=n=>rows('decisions').filter(d=>d.kind==='coach'&&days(d.date,today())<=n).sort((a,b)=>b.date.localeCompare(a.date));
export const whyList=pl=>'<dl class="why-list">'+(pl.why||[]).map(d=>'<div><dt>'+h(d.k)+'</dt><dd><b>'+h(d.v)+'</b><p>'+h(d.why)+'</p></dd></div>').join('')+'</dl>';
const reveal=()=>'<div class="wizard"><header class="top"><p>Hack30</p><h1>'+(brain().comp?'Ecco il tuo programma':'Il tuo programma di partenza')+'</h1></header><p class="lead">'+(brain().strat.safety.noBody?'Parte dalle tue risposte. Da qui in poi lo correggo io, con i tuoi risultati.':rows('photos').length?'L’ho costruito su di te. Da qui in poi lo correggo io, con i tuoi risultati.':'È una prima ipotesi: non ti ho ancora misurato. Con il primo body check lo ricalibro subito, poi lo correggo con i tuoi risultati.')+'</p><section class="card"><h2>Su che cosa si basa</h2>'+basisList(brain())+(brain().strat.safety.noBody||rows('photos').length?'':'<button class="btn" data-act="reveal-check">'+icon('camera')+'Misurami adesso</button><p class="quiet">Bastano tre minuti. Se preferisci farlo domattina a digiuno, puoi già allenarti: i primi carichi sono prudenti.</p>')+'</section>'+pages.planPreview(plan())+whyList(plan())+'<button class="btn big" data-act="reveal-ok">Iniziamo</button></div>';
const setPath=(path,value)=>{const k=path.split('.'),l=k.pop();let o=app.ui;for(const x of k)o=o[x]||={};o[l]=value;};
const actions={
 page:v=>{$('#toast').classList.remove('on');app.page=v;app.ui.month=null;app.ui.force=false;app.ui.sheet=null;render();scrollTo(0,0);},
 sheet:v=>{app.ui.sheet=v;render();},'sheet-close':()=>{app.ui.sheet=null;render();},map:v=>{app.ui.map=v;render();},muscle:v=>{app.ui.muscle=app.ui.muscle===v?null:v;render();},'all-ex':()=>{app.ui.allEx=true;render();},
 'food-full':()=>{const f=rows('food').find(x=>x.date===today());put('food',{...f,full:!f.full});render();},
 'food-del':v=>{const f=rows('food').find(x=>x.date===today()),e=f.entries.filter((_,i)=>i!==Number(v));if(e.length)put('food',{...f,...sum(e)});else remove('food',f.id);render();},
 'body-tab':v=>{app.ui.bodyTab=v;render();scrollTo(0,0);},'check-more':()=>{app.ui.check.more=!app.ui.check.more;render();},
 force:()=>{app.ui.force=true;render();},month:v=>{if(v)app.ui.month=v;render();},'all-days':()=>{app.ui.allDays=true;render();},
 pain:()=>{app.ui.check.pain=!app.ui.check.pain;render();},
 sore:(v)=>{const s=app.ui.check.sore;if(s[v])delete s[v];else s[v]=2;render();},
 'save-check':()=>{const u=app.ui.check,X={};for(const [k,l,lo,hi] of [['rhr','Battito a riposo',30,130],['hrv','Variabilità cardiaca',5,300]])if(String(u[k]??'').trim()){const v=num(u[k]);if(v===null||v<lo||v>hi)throw Error(l+': controlla il valore.');X[k]=v;}for(const k of ['alcohol','caffeine'])if(u[k]!=null)X[k]=Number(u[k]);put('checkins',{id:'check-'+today(),date:today(),at:new Date().toISOString(),sleep:u.sleep,energy:Number(u.energy),stress:Number(u.stress),sore:u.sore.delt_ant?{...u.sore,delt_lat:2}:u.sore,pain:u.pain,...X});app.ui.sheet=null;render();toast(brain().day.text);},
 start:v=>{$('#toast').classList.remove('on');unlockAudio();live.start(brain(),v,!!app.ui.short);app.ui.short=false;render();scrollTo(0,0);},
 'reveal-check':()=>{app.ui.reveal=false;native?.askNotifications();reminders();return actions['photo-start']();},
 'reveal-ok':()=>{app.ui.reveal=false;app.page='oggi';render();scrollTo(0,0);native?.askNotifications();reminders();},short:()=>{app.ui.short=!app.ui.short;render();},
 pick:(v,el)=>{const name=el.dataset.name;if(el.dataset.multi){const k=name.split('.'),a=k.reduce((o,x)=>o?.[x],app.ui)||[];setPath(name,a.includes(v)?a.filter(x=>x!==v):[...a,v]);}else setPath(name,v);render();}
};
const sum=e=>({entries:e,kcal:Math.round(e.reduce((t,x)=>t+x.kcal,0)),protein:Math.round(e.reduce((t,x)=>t+x.protein,0))});
const forms={
 measure:f=>{const m=rows('measures').find(x=>x.date===today())||{id:'m-'+today(),date:today()},lim={weight:[30,300],waist:[40,200],hips:[50,200],neck:[20,70],arm:[15,70],thigh:[25,110],chest:[50,200],calf:[20,70]};let n=0;for(const [k,v] of f){const x=num(v);if(x===null)continue;if(!lim[k]||x<lim[k][0]||x>lim[k][1])throw Error('Controlla il valore: '+v);m[k]=x;n++;}if(!n)throw Error('Inserisci almeno una misura.');put('measures',m);toast('Misura salvata.');render();},
 food:f=>{const k=num(f.get('kcal')),p=num(f.get('protein'));if(k===null||k<=0||k>5000)throw Error('Inserisci le calorie del pasto.');if(p!==null&&(p<0||p>400))throw Error('Controlla le proteine.');
  const o=rows('food').find(x=>x.date===today()),e=[...(o?o.entries||[{at:'Prima',kcal:o.kcal,protein:o.protein||0}]:[]),{at:new Date().toLocaleTimeString('it-IT',{hour:'2-digit',minute:'2-digit'}),kcal:k,protein:p||0}];put('food',{...o,id:o?.id||'food-'+today(),date:today(),full:false,...sum(e)});app.ui.clear=true;render();},
 cardio:f=>{const m=num(f.get('minutes'));if(!m||m<1||m>400)throw Error('Inserisci i minuti fatti.');put('cardio',{id:'cardio-'+Date.now(),date:today(),minutes:m});toast('Cardio registrato.');render();}
};
Object.assign(actions,live.actions,bodyView.actions,setup.actions,offline.actions);Object.assign(actions,markersView.actions,figureView.actions,orbitView.actions);Object.assign(forms,setup.forms,markersView.forms,figureView.forms,orbitView.forms);
document.addEventListener('click',async e=>{const el=e.target.closest('[data-act]');if(!el||el.disabled)return;const f=actions[el.dataset.act];if(!f)return;try{await f(el.dataset.value,el);}catch(err){if(!(err instanceof Error)||err.constructor!==Error)console.error(err);toast(err.message);}});
document.addEventListener('submit',async e=>{e.preventDefault();const f=forms[e.target.dataset.form];if(f)try{await f(new FormData(e.target),e.target);}catch(err){toast(err.message);}});
document.addEventListener('input',e=>{const p=e.target.dataset.input;if(!p)return;setPath(p,e.target.type==='range'?Number(e.target.value):e.target.value);if(e.target.type==='range')e.target.style.setProperty('--p',(e.target.value-e.target.min)/(e.target.max-e.target.min)*100+'%');const o=e.target.parentElement.querySelector('output');if(o)o.textContent=it(e.target.value)+' h';});
document.addEventListener('change',async e=>{const f=e.target.dataset.file;if(!f||!e.target.files?.[0])return;try{await (bodyView.files[f]||setup.files[f])(e.target.files[0]);}catch(err){console.error(err);toast(err.message||'File non leggibile.');}e.target.value='';});
document.addEventListener('pointermove',chartHover);document.addEventListener('pointerdown',chartHover);
addEventListener('online',()=>{if(auto())syncNow(true);});document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){if(app.live)live.resume();else if(profile()&&!app.ui.setup&&app.ui.day&&app.ui.day!==today()){app.ui={day:today()};autoCoach();render();}app.ui.day=today();}else if(auto())syncNow(true);});
/** Tasto indietro di Android: chiude la scheda, poi la seduta, poi torna a Oggi. true = gestito. */
globalThis.forgeBack=()=>{if(app.ui.sheet){actions['sheet-close']();return true;}
 if(app.live){const l=app.live;if(l.stage==='summary')actions['close-live']();else if(l.stage==='cam'||l.stage==='guide')actions['cam-stop']();else if(l.stage==='confirm')actions['cancel-set']();else actions.quit();return true;}
 if(bodyView.back())return true;if(app.ui.setup){if(app.ui.setup.step||profile()){actions['setup-back']();return true;}return false;}
 if(app.page!=='oggi'&&profile()){actions.page('oggi');return true;}return false;};
(async()=>{
 try{const s=await db.get('state');if(s)app.state=mergeState(empty(),s);Object.assign(app.prefs,await db.get('prefs')||{});app.live=await db.get('live')||null;}catch(e){console.error(e);toast('Archivio locale non leggibile.');}
 /* Le vecchie letture passano alla scala corretta, una volta sola. */for(const x of rows('photos'))if(x.v===2)put('photos',rescale(x));
 app.ui.day=today();if(!profile())app.ui.setup=setup.blank();else if(!profile().history&&!app.live)app.ui.setup=setup.fromProfile(profile());else autoCoach();render();if(app.live)live.resume();else if(!app.ui.setup)reminders();if(auto())syncNow(true).then(()=>{if(!app.live&&document.activeElement===document.body)render();});
 globalThis.forgeOpen=incoming;incoming();
 offline.check().then(()=>{if(!app.live&&!app.ui.setup)render();}).catch(()=>{});navigator.storage?.persist?.();if(!native&&'serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
