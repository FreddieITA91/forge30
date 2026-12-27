// Scan video, sperimentale: chi riprende gira attorno alla persona, il telefono misura l'angolo e legge un fotogramma ogni pochi gradi.
// Le immagini restano in memoria solo il tempo della lettura: non si salva nessuna foto e nessun video.
import {app,rows,put,remove,render,toast,today,profile} from './app.mjs';
import {heading,tracker,framing,frame,orbit,against,verdict,GIRTHS,STEP} from '../engine/orbit.mjs';
import {photoPose,prepare} from '../vision/pose.mjs';
import {num} from '../engine/util.mjs';
import {h,it,signed,dayName,icon,beep,say,hush,buzz,unlockAudio,awake,native} from './kit.mjs';
const LIM={chest:[50,200],waist:[40,200],hips:[50,200]},wait=ms=>new Promise(r=>setTimeout(r,ms)),frameDone=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));
let me=null;
export const active=()=>!!me;
const $=s=>me.root.querySelector(s),text=(t,p,c)=>{$('h2').textContent=t;$('.how').textContent=p;if(c!=null)$('.ctl').innerHTML=c;},btn=(a,l,c='btn')=>'<button class="'+c+'" data-orbit="'+a+'">'+l+'</button>';
export function close(){const m=me;if(!m)return;m.closed=true;m.frames=[];m.stream?.getTracks().forEach(t=>t.stop());removeEventListener('deviceorientation',m.sense);document.removeEventListener('visibilitychange',m.vis);native?.compass?.(false);hush();awake(false);m.root.remove();me=null;document.body.classList.remove('scanning');const main=document.querySelector('main');if(main)main.inert=false;render();}
/** Angolo del telefono: sensore della pagina, altrimenti quello del guscio Android. */
const yaw=()=>{if(me.web!=null)return me.web;const v=native?.heading?.();return Number.isFinite(v)?v:null;};
function open(){if(me)return;unlockAudio();const root=document.createElement('section');root.className='scan orbit';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Scan video, sperimentale');
 root.innerHTML='<video playsinline muted autoplay></video><header><button class="icon" data-orbit="close" aria-label="Chiudi lo scan">'+icon('close')+'</button><p class="where"><b>Scan video</b><span>Sperimentale</span></p><i class="bar"></i></header><svg class="lap" viewBox="0 0 100 100" aria-hidden="true"></svg><b class="num" aria-hidden="true"></b><div class="panel"><div aria-live="polite"><h2></h2><p class="how"></p></div><div class="ctl"></div></div>';
 const m=me={root,closed:false,web:null,frames:[],stream:null};document.body.append(root);document.body.classList.add('scanning');const main=document.querySelector('main');if(main)main.inert=true;awake(true);
 m.sense=e=>{if(e.alpha==null||e.beta==null||e.gamma==null)return;m.web=heading(e);};addEventListener('deviceorientation',m.sense);native?.compass?.(true);
 // Con l'app in secondo piano il giro si interrompe: si riparte da capo.
 m.vis=()=>{if(document.visibilityState==='hidden')m.lost=true;else{native?.compass?.(true);if(m.stream?.getVideoTracks()[0]?.readyState==='ended')camera();}};document.addEventListener('visibilitychange',m.vis);
 root.addEventListener('click',e=>{const b=e.target.closest('[data-orbit]');if(!b||me!==m)return;({close,go:lap,retry:()=>{intro();camera();}})[b.dataset.orbit]();});intro();camera();prepare('IMAGE').catch(()=>{});}
function intro(){lapse(null);$('.num').textContent='';text('Serve chi riprende','Chi riprende tiene il telefono dritto, all’altezza del petto, e cammina attorno a te a poco più di 2 metri. Tu resti fermo, in abiti aderenti, braccia alte a V. Dura circa 40 secondi.',btn('go','Siamo pronti'));}
async function camera(){const m=me;m.stream?.getTracks().forEach(t=>t.stop());m.stream=null;
 try{const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}}});if(m.closed){s.getTracks().forEach(t=>t.stop());return;}m.stream=s;const v=$('video');v.srcObject=s;await v.play().catch(()=>{});}
 catch(e){if(m.closed)return;console.warn(e);text('Camera non disponibile',e.name==='NotAllowedError'?'Autorizza la camera nelle impostazioni del telefono, alla voce Hack30, poi riprova.':'Forse la sta usando un’altra app. Chiudila e riprova.',btn('retry','Riprova'));}}
/** Anello visto dall'alto: ogni tacca è un fotogramma già preso. */
function lapse(A,from=0){$('.lap').innerHTML=A===null?'':'<circle cx="50" cy="50" r="42"/>'+A.map(a=>{const t=(a-from)*Math.PI/180;return '<path d="M'+(50+38*Math.sin(t)).toFixed(1)+' '+(50+38*Math.cos(t)).toFixed(1)+'L'+(50+46*Math.sin(t)).toFixed(1)+' '+(50+46*Math.cos(t)).toFixed(1)+'"/>';}).join('')+'<text x="50" y="57">'+Math.min(100,Math.round(A.length*STEP/3.6))+'%</text>';}
const shot=v=>{const k=Math.min(1,960/Math.max(v.videoWidth,v.videoHeight)),c=document.createElement('canvas');c.width=Math.round(v.videoWidth*k);c.height=Math.round(v.videoHeight*k);c.getContext('2d').drawImage(v,0,0,c.width,c.height);return c;};
const blob=c=>new Promise(r=>c.toBlob(r,'image/jpeg',.9));
async function lap(){const m=me,v=$('video');m.frames=[];m.lost=false;const off=()=>m.closed;
 if(!m.stream||!v.videoWidth){text('La camera non è pronta','Aspetta un momento e riprova.',btn('retry','Riprova'));return;}
 if(yaw()===null){await wait(600);if(off())return;if(yaw()===null){text('Manca il sensore di rotazione','Questo telefono non mi dice da che parte guarda, e senza quell’angolo le misure non sono affidabili. Usa lo scan a foto.',btn('close','Ho capito'));return;}}
 // 1. Inquadratura: si parte quando due letture di fila vanno bene.
 text('Controllo l’inquadratura','Persona intera, al centro, braccia alte a V.','');let good=0,said='';
 while(good<2){await wait(350);if(off())return;let q=null;try{q=await photoPose(shot(v));}catch(e){console.warn(e);}if(off())return;const f=framing(q);good=f?0:good+1;if(f&&f!==said){said=f;text('Controllo l’inquadratura',f,'');say(f);}}
 say('Bene così. Parti fra tre secondi e gira piano, sempre alla stessa distanza.');text('Pronti','Cammina piano e tieni la persona al centro.','');for(let i=3;i>0;i--){$('.num').textContent=i;beep(660,90);await wait(1000);if(off())return;}$('.num').textContent='';beep(1200,220);
 // 2. Giro: un fotogramma ogni STEP gradi, in un verso o nell'altro.
 const T=tracker(),A=[],from=yaw(),t0=Date.now();let next=0,sign=0,half=false,warned=0,speed=[],lastMove=Date.now(),busy=0;T.add(from);text('Gira attorno','Piano, sempre alla stessa distanza.','');lapse(A);m.lost=false;
 while(true){await wait(40);if(off())return;if(m.lost){text('Giro interrotto','L’app è andata in secondo piano: ricomincia da capo.',btn('go','Ricomincia'));return;}
  const y=yaw(),now=Date.now();if(y===null)continue;const turn=T.add(y);speed.push([now,turn]);speed=speed.filter(([t])=>now-t<700);const rate=speed.length>1?Math.abs(turn-speed[0][1])/Math.max(.1,(now-speed[0][0])/1000):0;
  if(!sign&&Math.abs(turn)>=STEP)sign=Math.sign(turn);const done=sign?turn*sign:0;
  if(!A.length||done>=next){A.push(from+turn);const at=from+turn;busy++;blob(shot(v)).then(b=>{if(b&&!m.closed)m.frames.push({at,b});}).finally(()=>busy--);next=Math.max(done,next)+STEP;lastMove=now;lapse(A,from);$('.bar').style.width=Math.min(100,done/3.6)+'%';}
  if(rate>32&&now-warned>3500){warned=now;say('Più piano.');text('Più piano','Se corri le immagini vengono mosse.');}else if(rate<=28&&now-warned>2500&&warned){warned=0;text('Gira attorno','Piano, sempre alla stessa distanza.');}
  if(!half&&done>=180){half=true;say('Metà giro.');}if(done>=360-STEP/2)break;
  if(now-lastMove>12000||now-t0>150000){text('Giro non completato','Il telefono non ha visto un giro intero. Cammina attorno alla persona, non girare il telefono sul posto.',btn('go','Ricomincia'));say('Giro non completato.');return;}}
 beep(990,120);beep(1320,160,.15);buzz([60,60,60]);say('Giro completo. Puoi abbassare le braccia.');while(busy){await wait(30);if(off())return;}
 // 3. Lettura: le immagini si scartano una per una.
 lapse(null);$('.bar').style.width='0%';text('Leggo i fotogrammi','Puoi abbassare le braccia.','');const L=m.frames.sort((a,b)=>a.at-b.at),F=[],n=L.length;
 for(let i=0;i<n;i++){await frameDone();if(off())return;$('.num').textContent=Math.round(i/n*100)+'%';$('.bar').style.width=i/n*100+'%';try{const p=await createImageBitmap(L[i].b),c=document.createElement('canvas');c.width=p.width;c.height=p.height;c.getContext('2d').drawImage(p,0,0);p.close();F.push(frame(await photoPose(c),L[i].at));}catch(e){console.warn(e);}L[i].b=null;}
 if(off())return;m.frames=[];$('.num').textContent='';const r=orbit(F,profile().height);
 if(!r.ok){text('Scan non riuscito',r.issue,btn('go','Riprova')+btn('close','Torna indietro','btn soft'));say(r.issue);return;}
 const id='scan-'+new Date().toISOString().slice(0,19);put('scans',{id,date:today(),raw:r.raw,n:r.n,gap:r.gap,spread:r.spread,steady:r.steady});app.ui.sheet='video:'+id;close();}
// ------------------------------------------------------------ Pagina
const LEVEL={presto:'servono almeno 3 confronti',buono:'affidabile su di te',discreto:'indicativo',scarso:'non affidabile'};
const table=r=>'<table class="form"><thead><tr><th>Giro</th><th>Video</th><th>Metro</th><th>Diff.</th></tr></thead><tbody>'+Object.entries(r.rows).map(([k,x])=>'<tr><th>'+GIRTHS[k]+'<small>'+(x.tuned?'tarato sul tuo metro':'non ancora tarato')+'</small></th><td><b>'+it(x.value,1)+'</b></td><td>'+it(x.tape,1)+'</td><td>'+(x.diff===null?'':signed(x.diff))+'</td></tr>').join('')+'</tbody></table>';
/** Sezione della pagina Corpo. */
export function card(){const R=against(rows('scans'),rows('measures')),last=R.at(-1),V=verdict(R),some=Object.values(V).some(v=>v.n);
 return '<section class="block"><div class="split"><h2>Scan video</h2><span class="quiet">sperimentale</span></div><p>Una seconda persona ti gira attorno con il telefono e l’app ricava torace, vita e fianchi. Servono poco più di 2 metri liberi tutt’attorno a te.</p><button class="btn soft" data-act="orbit">'+icon('camera')+(last?'Fai un altro scan video':'Prova lo scan video')+'</button>'+
 (last?'<h3>'+dayName(last.date,{day:'numeric',month:'long'})+'</h3>'+table(last)+'<button class="btn ghost" data-act="sheet" data-value="video:'+last.id+'">Confronta con il metro</button>':'')+
 (some?'<h3>Quanto sbaglia su di te</h3><ul class="lines">'+Object.entries(V).filter(([,v])=>v.n).map(([k,v])=>'<li><span>'+GIRTHS[k]+'<small>'+LEVEL[v.level]+', '+v.n+(v.n===1?' confronto':' confronti')+'</small></span><b>'+it(v.err,1)+' cm</b></li>').join('')+'</ul>':'')+
 '<p class="quiet">Per ora è una prova: i valori del video non cambiano grasso stimato, calorie o programma. Le misure col metro che inserisci entrano invece nel diario e contano come sempre. Foto e video non vengono salvati.</p>'+
 (R.length>1?'<details class="how"><summary>Tutti gli scan, '+R.length+'</summary>'+[...R].reverse().slice(0,20).map(r=>'<h3>'+dayName(r.date,{day:'numeric',month:'long',year:'numeric'})+'</h3>'+table(r)+'<button class="btn ghost" data-act="orbit-del" data-value="'+r.id+'">Elimina</button>').join('')+'</details>':last?'<button class="btn ghost" data-act="orbit-del" data-value="'+last.id+'">Elimina lo scan</button>':'')+'</section>';}
/** Dopo lo scan: si chiede il metro prima di mostrare il risultato, così il confronto non è influenzato. */
export function sheet(id){const R=against(rows('scans'),rows('measures')),r=R.find(x=>x.id===id),s=rows('scans').find(x=>x.id===id);if(!r)return '';const K=Object.keys(r.rows),miss=K.filter(k=>r.rows[k].tape===null),show=!miss.length||app.ui.seen===id;
 return '<div class="pad"><h2 class="title">'+(show?'Video e metro':'Scan riuscito')+'</h2>'+(show?table(r)+(s.steady===false?'<p class="why">I due mezzi giri non coincidono: qualcuno si è mosso o la distanza è cambiata. Meglio ripeterlo.</p>':'')+'<p class="quiet">'+(K.some(k=>r.rows[k].tuned)?'I valori del video sono corretti con i confronti degli altri scan.':'È il valore grezzo: dal secondo confronto il video si tara sul tuo metro.')+'</p>':'<p>Prima di vedere il risultato prendi le misure col metro: così il confronto non è influenzato.</p>')+
 (miss.length?'<form data-form="orbit" class="grid"><input type="hidden" name="id" value="'+h(id)+'">'+miss.map(k=>'<label>'+GIRTHS[k]+' col metro<span class="unit"><input name="'+k+'" inputmode="decimal" autocomplete="off"><i>cm</i></span></label>').join('')+'<button class="btn">Salva e confronta</button></form><p class="quiet">Torace sotto le ascelle, vita all’ombelico, fianchi nel punto più largo dei glutei.</p>'+(show?'':'<button class="btn ghost" data-act="orbit-show" data-value="'+h(id)+'">Mostra senza metro</button>'):'')+'<button class="btn '+(miss.length?'ghost':'big')+'" data-act="sheet-close">Chiudi</button></div>';}
export const forms={orbit:f=>{const id=f.get('id'),s=rows('scans').find(x=>x.id===id);if(!s)return;const m={...(rows('measures').find(x=>x.date===s.date)||{id:'m-'+s.date,date:s.date})};let n=0;for(const k of Object.keys(LIM)){const t=String(f.get(k)??'').trim();if(!t)continue;const v=num(t);if(v===null||v<LIM[k][0]||v>LIM[k][1])throw Error(GIRTHS[k]+': inserisci un valore tra '+LIM[k][0]+' e '+LIM[k][1]+'.');m[k]=v;n++;}if(!n)throw Error('Inserisci almeno una misura.');put('measures',m);app.ui.seen=id;document.querySelector('#toast').classList.remove('on');render();}};
export const actions={orbit:open,'orbit-show':v=>{app.ui.seen=v;render();},'orbit-del':v=>{if(!confirm('Eliminare questo scan video? Le misure col metro restano.'))return;remove('scans',v);render();toast('Scan eliminato.');}};
