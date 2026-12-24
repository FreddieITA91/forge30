// La seduta dal vivo: obiettivo → esecuzione guidata → conferma → recupero, una ripetizione alla volta.
import {app,$,put,rows,saveLive,savePrefs,render,toast,today,profile,remove,autoCoach,reminders} from './app.mjs';
import {byId,images,MUSCLES} from '../engine/exercises.mjs';
import {planSets,nextSet,e1rm} from '../engine/progression.mjs';
import {rirFor,alternatives,compress,weekOf} from '../engine/planner.mjs';
import {pushAllowed} from '../engine/coach.mjs';
import {createRepCoach,jointAngle,calibrateRir,guideAt,TEMPO} from '../engine/rep-coach.mjs';
import {round} from '../engine/util.mjs';
import {prepare,videoPose,LINKS} from '../vision/pose.mjs';
import {h,it,clock,say,hush,beep,buzz,awake,chips,unlockAudio,native,icon,dayName} from './kit.mjs';
import {plates,records,total} from '../engine/stats.mjs';
import {demo} from './pages.mjs';
import {bodyMap} from './muscle-map.mjs';
let cam=null,guide=null,ticker=null;
const L=()=>app.live,cur=()=>L().items[L().i],ex=()=>byId(cur().ex),voice=t=>say(t,{on:app.prefs.voice});
const doneSets=()=>rows('sets').filter(s=>s.session===L().id&&s.ex===cur().ex).sort((a,b)=>a.n-b.n);
const unit=e=>e.unit==='kg per mano'?'per mano':'';
const VIEW={lato:'di lato',fronte:'di fronte',diagonale:'in diagonale, a circa 45°'};
export function start(b,key,short=false){
 const s=b.plan.sessions.find(x=>x.key===key),id='s-'+b.t+'-'+key;
 app.live={id,plan:b.plan.id,key,name:s.name,date:b.t,startedAt:new Date().toISOString(),items:(short&&!b.deload?compress(s.items,35):s.items).map(i=>({...i})),i:0,stage:'set',ease:b.day.ease,rirPlus:b.day.rirPlus,deload:b.deload,level:b.day.level,score:b.day.score,targets:{},next:null,draft:null,rest:null};
 put('sessions',{id,plan:b.plan.id,key,date:b.t,status:'in corso',startedAt:app.live.startedAt,deload:b.deload,day:b.day.level,...short?{short:true}:{}});
 const first=app.live.items.findIndex(i=>!rows('sets').some(x=>x.session===id&&x.ex===i.ex));app.live.i=Math.max(0,first);target();saveLive();awake(true);prepare('VIDEO').catch(()=>{});
}
/** Obiettivo di un esercizio: lo stesso calcolo per l'anteprima di Oggi e per la seduta. */
export function targetFor(c,{plan:pl,date,day,deload,session=null}){const e=byId(c.ex),week=pl?weekOf(pl,date):1;
 return planSets({push:pushAllowed({ex:e,item:c,week,profile:profile(),day,deload,meso:pl?.meso||1}),strong:day.level==='piena'&&day.score>=85&&week>1,ex:e,item:c,sets:rows('sets').filter(s=>s.session!==session),date,profile:profile(),gym:app.prefs.gym,deload,ease:day.ease,rir:Math.min(4,rirFor(pl,date,e)+day.rirPlus)});}
function target(){const l=L(),c=cur();return l.targets[c.ex]||=targetFor(c,{plan:rows('plans').find(p=>p.id===l.plan),date:l.date,day:{rirPlus:l.rirPlus,ease:l.ease,level:l.level,score:l.score},deload:l.deload,session:l.id});}
function goal(){const d=doneSets(),t=target();if(!d.length)return {...t.rows[0],finished:false,why:t.why,change:null};const n=nextSet({ex:ex(),item:cur(),target:t,done:d});return n.finished?{...n,...d.at(-1),finished:true,n:d.length+1,why:n.why}:n;}
export function resume(){awake(true);if(L().rest)tick();}
const margin=g=>g.push?'fino al limite, tecnica pulita':'lascia '+(g.rir??target().rir)+' di margine';
const PLATE={20:'#c96f4a',15:'#c9ad72',10:'#7fb5aa',5:'#e9eeee',2.5:'#8d9aa3',1.25:'#5d6a73'};
/** Il bilanciere già caricato, disco per disco. */
function bar(kg,e){if(!e.eq.includes('bilanciere')||e.unit!=='kg totale')return '';const p=plates(kg);if(!p||!p.out.length)return '';
 return '<div class="barbell" role="img" aria-label="Per lato: '+p.out.map(x=>it(x,2)).join(', ')+' kg"><i class="sleeve"></i>'+p.out.map(x=>'<i class="plate" style="height:'+(24+Math.sqrt(x)*9)+'px;background:'+PLATE[x]+'"></i>').join('')+'<i class="tip"></i><span>Per lato <b>'+p.out.map(x=>it(x,2)).join(' + ')+'</b>'+(p.rest?', più '+it(p.rest,2)+' kg':'')+'<small>bilanciere da 20 kg</small></span></div>';}
const weight=(kg,e)=>e.bw?'<b class="mega word">Corpo libero</b>':'<b class="mega">'+it(kg,2)+'<small>kg'+(unit(e)?' '+unit(e):'')+'</small></b>';
function header(){const l=L(),t=target(),d=doneSets().length;return '<header class="livebar"><button class="icon" data-act="quit" aria-label="Chiudi la seduta">'+icon('close')+'</button><div class="course" aria-label="Esercizio '+(l.i+1)+' di '+l.items.length+'">'+l.items.map((_,i)=>'<i class="'+(i<l.i?'on':i===l.i?'now':'')+'">'+(i===l.i?'<u style="width:'+Math.min(1,d/t.rows.length)*100+'%"></u>':'')+'</i>').join('')+'</div><button class="icon" data-act="voice" aria-pressed="'+app.prefs.voice+'" aria-label="Voce guida">'+icon(app.prefs.voice?'speak':'mute')+'</button></header>';}
export function view(){const l=L();if(l.stage==='summary')return summary();if(l.stage==='cam')return camView();if(l.stage==='guide')return guideView();if(l.stage==='confirm')return header()+confirmView();if(l.stage==='rest')return header()+restView();return header()+setView();}
const setText=(s,e)=>(e.bw?'':it(s.kg,2)+' × ')+s.reps;
function setTable(g){const e=ex(),t=target(),d=doneSets(),last=t.last?.sets||[],n=Math.max(t.rows.length,d.length),upcoming=i=>i===d.length&&!g.finished?g:i>d.length&&d.length?{...t.rows[i],kg:g.kg}:t.rows[i];
 return '<section class="card flush"><table class="log"><thead><tr><th>Serie</th><th>'+(t.last?'L’altra volta':'')+'</th><th>Obiettivo</th><th>Oggi</th></tr></thead><tbody>'+Array.from({length:n},(_,i)=>{const s=d[i],r=upcoming(i);return '<tr class="'+(s?'on':i===d.length&&!g.finished?'now':'')+'"><td>'+(i+1)+'</td><td>'+(last[i]?setText(last[i],e):'–')+'</td><td>'+(r?setText(r,e)+(r.push?' <em>max</em>':''):'–')+'</td><td>'+(s?'<b>'+setText(s,e)+'</b><button class="icon" data-act="del-set" data-value="'+h(s.id)+'" aria-label="Elimina serie '+s.n+'">'+icon('close')+'</button>':'')+'</td></tr>';}).join('')+'</tbody></table></section>';}
function setView(){const e=ex(),g=goal(),t=target(),d=doneSets(),l=L();
 return '<div class="stage">'+demo(e)+'<div class="veil"></div><div class="cap"><p>'+(l.i+1)+' di '+l.items.length+', '+h(l.name)+'</p><h1>'+h(e.name)+'</h1></div></div>'+
 '<section class="target"><p class="setno">'+(g.finished?'Serie completate':'Serie <b>'+(d.length+1)+'</b> di '+t.rows.length)+'</p><div class="aim">'+weight(g.kg,e)+'<span class="x">×</span><b class="mega">'+g.reps+'<small>rip.'+(e.uni?' per lato':'')+'</small></b></div>'+(g.finished?'':'<p class="margin'+(g.push?' push':'')+'">'+icon(g.push?'flame':'pulse')+(g.push?'Fino al limite, tecnica pulita':'Lascia '+(g.rir??t.rir)+' ripetizioni di margine')+'</p>')+bar(g.kg,e)+(t.record&&!d.length?'<p class="record">'+icon('trophy')+'Record da battere: '+t.record.reps+(e.bw?' ripetizioni':' × '+it(t.record.kg,2)+' kg')+'</p>':'')+'</section>'+
 (g.finished?'<div class="stack"><button class="btn big" data-act="next-ex">'+(l_last()?'Concludi la seduta':'Prossimo esercizio')+'</button></div>':
 '<div class="stack go">'+(e.cam?'<button class="btn big" data-act="cam">'+icon('camera')+'Segui con la camera</button>':'')+'<div class="row"><button class="btn '+(e.cam?'soft':'big')+'" data-act="guide">'+icon('speak')+'Ritmo a voce</button><button class="btn soft" data-act="manual">'+icon('check')+'Segno a mano</button></div>'+(e.cam?'<p class="quiet center">Telefono '+VIEW[e.cam.view]+', a circa 2 metri: conta le ripetizioni, controlla ampiezza e discesa.</p>':'')+'</div>')+
 (g.why?'<p class="why">'+h(g.why)+'</p>':'')+setTable(g)+
 '<section class="card"><h2>Come si fa</h2><p>'+h(e.how)+'</p><p class="feel">'+h(e.feel)+'</p>'+bodyMap(e.m,'effort','Muscoli: '+Object.keys(e.m).map(m=>MUSCLES[m]).join(', '),{sex:profile()?.sex})+'<p class="quiet center">'+Object.entries(e.m).filter(([,v])=>v===1).map(([m])=>MUSCLES[m]).join(', ')+'</p></section>'+
 (g.finished?'':'<section class="card"><h2>Non puoi farlo?</h2><p class="quiet">Scelgo io il sostituto più vicino.</p><div class="stack"><button class="btn soft left" data-act="replace" data-value="busy">'+icon('swap')+'L’attrezzo è occupato</button><button class="btn soft left" data-act="replace" data-value="hurt">'+icon('heart')+'Questo movimento mi dà fastidio</button></div></section>')+
 (e.unit==='kg macchina'?'<section class="card"><h2>In che palestra sei?</h2><p class="quiet">I kg di una macchina valgono solo lì.</p>'+chips('gym',{A:'Palestra A',B:'Palestra B'},app.prefs.gym,{act:'gym'})+'</section>':'');}
const l_last=()=>L().i>=L().items.length-1;
function openConfirm(data={}){const g=goal();L().draft={kg:g.kg,reps:data.reps||g.reps,rir:data.rir??g.rir??target().rir,push:!!g.push,auto:data};L().stage='confirm';stopAll();saveLive();render();scrollTo(0,0);}
function confirmView(){const d=L().draft,e=ex(),a=d.auto,step=e.step||0;
 return '<section class="confirm"><h2>'+(a.src==='camera'?'Ho contato '+a.reps+' ripetizioni':'Com’è andata?')+'</h2>'+(a.src==='camera'?'<dl class="figures">'+(a.vloss!=null?'<div><dt>Rallentamento</dt><dd>'+Math.round(a.vloss*100)+'%</dd></div>':'')+(a.ecc!=null?'<div><dt>Discesa</dt><dd>'+it(a.ecc)+' s</dd></div>':'')+'<div><dt>Sotto tensione</dt><dd>'+a.tut+' s</dd></div></dl>':'')+
 '<div class="step"><span>Ripetizioni</span><button data-act="step" data-value="reps:-1" aria-label="Una in meno">−</button><output>'+d.reps+'</output><button data-act="step" data-value="reps:1" aria-label="Una in più">+</button></div>'+
 (e.bw?'':'<div class="step"><span>Carico, kg</span><button data-act="step" data-value="kg:'+-step+'" aria-label="Meno peso">−</button><input inputmode="decimal" value="'+it(d.kg,2)+'" data-input="kgText" aria-label="Carico in kg"><button data-act="step" data-value="kg:'+step+'" aria-label="Più peso">+</button></div>')+
 '<div class="field"><span>Quante ne avresti fatte ancora, pulite?</span>'+chips('rir',{0:'0',1:'1',2:'2',3:'3',4:'4',5:'5+'},d.rir,{act:'rir'})+(a.rirEst!=null?'<p class="quiet">Dalla velocità stimo '+a.rirEst+'. La tua risposta mi insegna a stimare meglio.</p>':'')+'</div>'+
 '<button class="btn big" data-act="save-set">Salva la serie</button><button class="btn ghost" data-act="cancel-set">Annulla</button></section>';}
function save(){const l=L(),d=l.draft,e=ex(),t=String(app.ui.kgText??'').trim();if(t&&!e.bw){const v=Number(t.replace(',','.'));if(!(v>=0&&v<=600))throw Error('Controlla il carico.');d.kg=v;}
 app.ui.kgText=null;const n=doneSets().length+1,a=d.auto,best=Math.max(0,...rows('sets').filter(s=>s.ex===e.id&&s.date<l.date&&(e.unit!=='kg macchina'||!s.gym||s.gym===app.prefs.gym)).map(s=>e1rm(s.kg,s.reps,s.rir)||0)),now=e1rm(d.kg,d.reps,d.rir);
 put('sets',{id:l.id+'-'+e.id+'-'+Date.now(),session:l.id,date:l.date,at:new Date().toISOString(),ex:e.id,n,kg:e.bw?0:d.kg,reps:d.reps,rir:Number(d.rir),confirmed:true,...d.push?{push:true}:{},src:a.src||'mano',gym:app.prefs.gym,...a.vloss!=null?{vloss:a.vloss}:{},...a.tut?{tut:a.tut,ecc:a.ecc,depth:a.depth}:{}});
 if(best&&now>best*1.005&&d.rir<=4){toast('Nuovo massimo stimato: '+it(now)+' kg.');voice('Nuovo record.');}
 const g=nextSet({ex:e,item:cur(),target:target(),done:doneSets()});l.draft=null;
 if(g.finished&&l_last()){l.stage='set';}else{l.rest={until:Date.now()+g.rest*1000,total:g.rest,after:g.finished?'exercise':'set',why:g.why};l.stage='rest';if(!g.finished&&g.change!=='same')voice((g.change==='up'?'Sali a ':'Scendi a ')+it(g.kg,2)+' chili.');tick();}
 notifyRest();saveLive();render();scrollTo(0,0);}
const RING=2*Math.PI*46;
function restView(){const l=L(),r=l.rest,left=(r.until-Date.now())/1000,g=goal(),move=r.after==='exercise',next=move?byId(l.items[l.i+1].ex):ex(),n=move?targetFor(l.items[l.i+1],{plan:rows('plans').find(p=>p.id===l.plan),date:l.date,day:{rirPlus:l.rirPlus,ease:l.ease,level:l.level,score:l.score},deload:l.deload,session:l.id}).rows[0]:g;
 return '<section class="rest"><div class="timer"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle id="meter" class="v" cx="50" cy="50" r="46" transform="rotate(-90 50 50)" stroke-dasharray="'+Math.max(0,Math.min(1,left/r.total))*RING+' '+RING+'"/></svg><div><span>Recupero</span><b class="mega" id="clock" role="timer">'+clock(left)+'</b></div></div><div class="row"><button class="btn soft" data-act="rest-add">+30 s</button><button class="btn" data-act="rest-end">Sono pronto</button></div>'+(native?'<p class="quiet">Puoi spegnere lo schermo: suono io.</p>':'')+'</section>'+
 '<section class="card next-up"><p class="quiet">'+(move?'Prossimo esercizio':'Prossima serie')+'</p><h2>'+h(next.name)+'</h2>'+(move?demo(next):'')+'<div class="aim small">'+(next.bw?'':'<b>'+it(n.kg,2)+' <small>kg'+(unit(next)?' '+unit(next):'')+'</small></b><span class="x">×</span>')+'<b>'+n.reps+' <small>rip.</small></b></div>'+(move?bar(n.kg,next):'<p class="quiet">'+margin(g).replace(/^./,c=>c.toUpperCase())+'.</p>')+(r.why?'<p class="why">'+h(r.why)+'</p>':'')+'</section>';}
/** Notifica con conto alla rovescia: suona anche a schermo spento. */
function notifyRest(){const l=L(),r=l?.rest;if(!native||!r)return;const move=r.after==='exercise',e=move?byId(l.items[l.i+1].ex):ex(),g=move?null:goal();native.restStart(r.until,e.name,move?'prossimo esercizio':(e.bw?'':it(g.kg,2)+' kg × ')+g.reps+' ripetizioni');}
function tick(){clearInterval(ticker);let warned=0;ticker=setInterval(()=>{const l=L();if(!l?.rest){clearInterval(ticker);return;}const left=(l.rest.until-Date.now())/1000,c=$('#clock');if(c){c.textContent=clock(left);$('#meter')?.setAttribute('stroke-dasharray',Math.max(0,Math.min(1,left/l.rest.total))*RING+' '+RING);}
 const s=Math.ceil(left);if(s<=3&&s>0&&warned!==s){warned=s;beep(660,90);}if(left<=0){if(native&&document.hidden)return;if(left>-3){beep(990,320);buzz([200,80,200]);voice('Recupero finito.');}endRest();}},250);}
function endRest(){const l=L();clearInterval(ticker);if(!l?.rest)return;const move=l.rest.after==='exercise';l.rest=null;l.stage='set';native?.restStop();if(move)advance();saveLive();render();scrollTo(0,0);}
function advance(){const l=L();if(l_last()){finish();return;}l.i++;l.stage='set';target();}
function finish(){const l=L(),s=rows('sets').filter(x=>x.session===l.id),r=rows('sessions').find(x=>x.id===l.id);stopAll();awake(false);native?.restStop();
 if(!s.length){remove('sessions',l.id);app.live=null;saveLive();return;}
 put('sessions',{...r,status:'conclusa',endedAt:new Date().toISOString(),sets:s.length});l.stage='summary';l.rest=null;clearInterval(ticker);native?.restStop();saveLive();}
function summary(){const l=L(),s=rows('sets').filter(x=>x.session===l.id),v={};for(const x of s)for(const [m,c] of Object.entries(byId(x.ex).m))v[m]=(v[m]||0)+c;const max=Math.max(1,...Object.values(v)),mins=Math.round((Date.now()-Date.parse(l.startedAt))/6e4),rec=records(rows('sets')).filter(r=>r.date===l.date),prev=rows('sessions').filter(x=>x.key===l.key&&x.plan===l.plan&&x.status==='conclusa'&&x.id!==l.id).sort((a,b)=>a.date.localeCompare(b.date)).at(-1),now=total(s),was=prev?total(rows('sets').filter(x=>x.session===prev.id)):0,st=(i,b,t)=>'<div>'+icon(i)+'<b>'+b+'</b><span>'+t+'</span></div>';
 return '<section class="mission rest done"><p>'+h(l.name)+'</p><h1>Seduta conclusa</h1>'+bodyMap(Object.fromEntries(Object.entries(v).map(([m,x])=>[m,x/max])),'effort','Muscoli allenati',{sex:profile()?.sex})+'<div class="stats">'+st('weight',it(now,0),'kg sollevati')+st('layers',s.length,'serie')+st('clock',mins<300?mins+'′':'–','durata')+'</div>'+(was&&now?'<p class="next">'+icon('pulse')+'<span><b>'+(now>=was?'+':'−')+it(Math.abs(now/was-1)*100,0)+'%</b> di chili rispetto al '+dayName(prev.date,{day:'numeric',month:'long'})+'</span></p>':'')+'</section>'+
 (rec.length?'<section class="card"><h2>'+(rec.length===1?'Un nuovo record':rec.length+' nuovi record')+'</h2><ul class="lines">'+rec.map(r=>{const e=byId(r.ex);return '<li><span>'+h(e.name)+'</span><b>'+(e.bw?r.reps+' rip.':it(r.kg,2)+' kg × '+r.reps)+'</b></li>';}).join('')+'</ul></section>':'')+
 '<section class="card"><h2>Cosa hai fatto</h2><ul class="lines">'+l.items.map(i=>{const a=s.filter(x=>x.ex===i.ex),e=byId(i.ex);return '<li><span>'+h(e.name)+'</span><b>'+(a.length?a.map(x=>(e.bw?'':it(x.kg,2)+'×')+x.reps).join('  '):'<em>saltato</em>')+'</b></li>';}).join('')+'</ul><p class="quiet">Adesso il lavoro lo fanno sonno e proteine.'+(app.prefs.token?' La seduta è sul telefono: la carichi su GitHub quando vuoi.':'')+'</p></section><button class="btn big" data-act="close-live">Fatto</button>';}
// ---- Camera ----
function camView(){const g=goal();return '<section class="cam"><video id="cam" playsinline muted></video><canvas id="skel"></canvas><div class="camtop"><button class="icon" data-act="cam-stop" aria-label="Annulla">'+icon('close')+'</button><p id="camtext" aria-live="polite">Accendo la camera…</p><button class="icon" data-act="cam-flip" aria-label="Cambia camera">'+icon('swap')+'</button></div><div class="camcount"><b id="count">0</b><span>di '+g.reps+'</span></div><div class="cambottom"><div class="speed" aria-hidden="true" id="speed"></div><button class="btn big" data-act="cam-end">Fine serie</button></div></section>';}
async function startCam(){
 const l=L(),e=ex(),me=cam={stop:false};l.stage='cam';render();unlockAudio();
 const text=t=>{const x=$('#camtext');if(x)x.textContent=t;};
 try{
  if(!navigator.mediaDevices)throw Error('La camera richiede una pagina https.');
  const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:app.prefs.rear?'environment':'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}});
  if(me.stop){stream.getTracks().forEach(t=>t.stop());return;}me.stream=stream;const v=$('#cam');v.srcObject=stream;v.classList.toggle('mirror',!app.prefs.rear);await v.play();text('Preparo il riconoscimento…');
  const detect=await videoPose();if(me.stop)return;const cv=$('#skel'),ctx=cv.getContext('2d'),coach=me.coach=createRepCoach({cam:e.cam,targetReps:goal().reps,targetRir:goal().rir??target().rir,offset:calibrateRir(rows('sets').filter(s=>s.ex===e.id)).offset});
  cv.classList.toggle('mirror',!app.prefs.rear);text('Mettiti '+VIEW[e.cam.view]+' e inizia quando vuoi.');voice('Pronto. Inizia quando vuoi.');let lastMove=performance.now(),lastPos=null,lastFrame=-1;
  const loop=()=>{if(me.stop)return;requestAnimationFrame(loop);if(v.currentTime===lastFrame||!v.videoWidth)return;lastFrame=v.currentTime;const now=performance.now(),p=detect(v,now);
   if(cv.width!==v.videoWidth){cv.width=v.videoWidth;cv.height=v.videoHeight;}ctx.clearRect(0,0,cv.width,cv.height);let a={angle:null,quality:0};
   if(p){a=jointAngle(p.world,p.lm,e.cam.joint,e.cam.view);ctx.lineWidth=4;ctx.strokeStyle='#7fb5aa';ctx.beginPath();for(const [i,j] of LINKS)if(p.lm[i].visibility>.5&&p.lm[j].visibility>.5){ctx.moveTo(p.lm[i].x*cv.width,p.lm[i].y*cv.height);ctx.lineTo(p.lm[j].x*cv.width,p.lm[j].y*cv.height);}ctx.stroke();}
   const ev=coach.feed(now,a.angle,a.quality);
   if(ev?.type==='rep'){$('#count').textContent=ev.rep.n;beep(ev.rep.n>=goal().reps?990:720,70);voice(String(ev.rep.n)+(ev.cue?'. '+ev.cue:''));text(ev.cue||'Bene.');buzz(30);const best=Math.max(...coach.reps.map(r=>r.v));$('#speed').innerHTML=coach.reps.map(r=>'<i style="height:'+Math.round(r.v/best*100)+'%"></i>').join('');}
   else if(ev?.text){text(ev.text);voice(ev.text);}else if(ev?.type==='trovata')text('Ti vedo.');
   // Le mani sono occupate: 7 secondi fermo dopo almeno 3 ripetizioni chiudono la serie da soli.
   const pos=coach.position;if(pos!==null&&(lastPos===null||Math.abs(pos-lastPos)>.12)){lastPos=pos;lastMove=now;}if(coach.reps.length>=3&&now-lastMove>7000)endCam();};loop();
 }catch(err){if(me.stop)return;stopAll();l.stage='set';render();toast(err.name==='NotAllowedError'?native?'Camera non autorizzata: attivala nelle impostazioni dell’app, oppure usa il ritmo a voce.':'Camera non autorizzata: abilitala per questo sito, oppure usa il ritmo a voce.':err.name==='NotFoundError'?'Nessuna camera trovata.':err.message||'Camera non disponibile.');}
}
function endCam(){const s=cam?.coach?.summary();if(!s?.reps){stopAll();L().stage='set';render();toast('Nessuna ripetizione riconosciuta: puoi segnarla a mano.');return;}voice('Serie chiusa. '+s.reps+' ripetizioni.');openConfirm({src:'camera',reps:s.reps,vloss:s.vloss,rir:s.rir==null?undefined:Math.min(5,s.rir),rirEst:s.rir,tut:s.tut,ecc:s.ecc,depth:s.depth});}
// ---- Ritmo a voce ----
function guideView(){const g=goal(),e=ex();return '<section class="guide"><p class="quiet">'+h(e.name)+(e.bw?'':', '+it(g.kg,2)+' kg')+'</p><div class="ring" id="ring"><b id="count">3</b><span id="phase">Preparati</span></div><p class="quiet">Obiettivo '+g.reps+', '+margin(g)+'. Se il ritmo ti scappa, sei vicino al limite.</p><button class="btn big" data-act="guide-end">Fine serie</button></section>';}
function startGuide(){const e=ex();L().stage='guide';render();unlockAudio();const T=TEMPO[e.type],work=e.cam?.work||(['tirata verticale','tirata orizzontale'].includes(e.pattern)||/curl|crunch|raise|alzate|fly|face/i.test(e.id+e.name)?'down':'up'),me=guide={t0:performance.now()+3000,rep:0,name:''};let pre=4;
 me.timer=setInterval(()=>{const ms=performance.now()-me.t0,c=$('#count');if(!c)return;if(ms<0){const s=Math.ceil(-ms/1000);if(s!==pre){pre=s;c.textContent=s;beep(520,80);}return;}
  const g=guideAt(ms,T,work);me.done=g.done;$('#ring').style.setProperty('--p',g.progress);if(g.name!==me.name||g.rep!==me.rep){const first=g.rep!==me.rep;c.textContent=g.rep;$('#phase').textContent=g.name;if(first)voice(String(g.rep));else if(g.rep<=2)voice(g.name);beep(first?720:440,60);me.name=g.name;me.rep=g.rep;}},60);}
function stopAll(){if(cam){cam.stop=true;cam.stream?.getTracks().forEach(t=>t.stop());cam=null;}if(guide){clearInterval(guide.timer);guide=null;}}
export const actions={
 cam:()=>startCam(),'cam-stop':()=>{stopAll();L().stage='set';render();},'cam-end':endCam,'cam-flip':async()=>{await savePrefs({rear:!app.prefs.rear});stopAll();startCam();},
 guide:startGuide,'guide-end':()=>openConfirm({src:'ritmo',reps:Math.max(1,guide?.done||0)}),manual:()=>openConfirm({src:'mano'}),
 step:v=>{const [k,n]=v.split(':'),d=L().draft;if(k==='kg'&&app.ui.kgText){const x=Number(String(app.ui.kgText).replace(',','.'));if(x>=0)d.kg=x;}app.ui.kgText=null;d[k]=k==='kg'?Math.max(0,round(d.kg+Number(n),2)):Math.min(100,Math.max(1,d.reps+Number(n)));render();},
 rir:v=>{L().draft.rir=Number(v);render();},'save-set':save,'cancel-set':()=>{L().draft=null;L().stage='set';app.ui.kgText=null;render();},
 'del-set':v=>{remove('sets',v);toast('Serie eliminata.');render();},
 'rest-add':()=>{const r=L().rest;r.until=Math.max(r.until,Date.now())+30000;r.total+=30;notifyRest();saveLive();render();},'rest-end':endRest,
 'next-ex':()=>{advance();saveLive();render();scrollTo(0,0);},
 replace:v=>{const l=L(),c=cur(),e=ex();
  if(v==='hurt'){const p=profile();put('profile',{...p,excluded:[...new Set([...(p.excluded||[]),e.id])]});}
  (l.busy||=[]).push(e.id);const a=alternatives(e.id,profile()).find(x=>!l.items.some(i=>i.ex===x.id)&&!l.busy.includes(x.id));
  if(v==='hurt'){const pl=rows('plans').find(p=>p.id===l.plan);if(pl)put('plans',{...pl,sessions:pl.sessions.map(s=>({...s,items:s.items.flatMap(i=>{if(i.ex!==e.id)return [i];const n=alternatives(e.id,profile()).find(x=>!s.items.some(y=>y.ex===x.id));return n?[{...i,ex:n.id,reps:n.reps}]:[];})}))});}
  if(!a){toast('Nessun sostituto adatto: passiamo oltre.');advance();}else{l.items[l.i]={ex:a.id,sets:Math.max(1,c.sets-doneSets().length),reps:a.reps,rest:c.rest};l.stage='set';target();toast(v==='hurt'?'Non te lo propongo più. Se il fastidio dura, sentiti con un medico.':'Al suo posto: '+a.name+'.');}
  saveLive();render();scrollTo(0,0);},
 gym:v=>{savePrefs({gym:v});if(!doneSets().length)delete L().targets[cur().ex];target();render();},voice:()=>{savePrefs({voice:!app.prefs.voice});hush();render();},
 quit:()=>{const n=rows('sets').filter(s=>s.session===L().id).length;if(!confirm(n?'Chiudere la seduta? Le '+n+' serie salvate restano.':'Uscire senza registrare nulla?'))return;finish();render();},
 'close-live':()=>{app.live=null;saveLive();app.page='oggi';app.ui.force=false;autoCoach();reminders();render();scrollTo(0,0);}
};
