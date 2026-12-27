// Scan guidato: tutte le pose in fila, senza toccare il telefono. Vive in un livello suo sopra la pagina: un ridisegno dell'app non può chiudere la camera.
import {h,icon,beep,say,hush,buzz,unlockAudio,awake} from './kit.mjs';
const TRIES=3;
/** Pose. mano: davanti allo specchio; fermo: telefono appoggiato, o tenuto da un'altra persona. */
export const POSES={
 f1:{label:'Di fronte, telefono a destra',mano:'Telefono nella mano destra, alto accanto alla spalla. Braccio sinistro disteso e staccato dal busto.',fermo:'Di fronte alla camera. Tutte e due le braccia distese e staccate dal busto, piedi larghi quanto le spalle.',fermoLabel:'Di fronte'},
 f2:{label:'Di fronte, telefono a sinistra',mano:'Stessa posa, cambia mano: telefono nella sinistra, braccio destro disteso e staccato.'},
 s1:{label:'Di profilo',mano:'Girati di lato. Telefono con due mani all’altezza degli occhi, gomiti in alto. Pancia rilassata.',fermo:'Girati di lato. Mani unite davanti agli occhi, gomiti in alto. Pancia rilassata.'},
 s2:{label:'L’altro profilo',mano:'Girati dalla parte opposta, stessa posa: due mani all’altezza degli occhi, gomiti in alto.',fermo:'Girati dalla parte opposta, stessa posa: mani unite davanti agli occhi, gomiti in alto.'}};
const name=(k,m)=>m==='fermo'&&POSES[k].fermoLabel||POSES[k].label;
// Sagoma guida: arti a tratto spesso, così si capisce la posa a colpo d'occhio.
const line=(d,w)=>'<path d="'+d+'" stroke-width="'+w+'"/>',HEAD='<ellipse cx="50" cy="17" rx="8" ry="10.500" class="f"/>',TRUNK='<path class="f" d="M33 36q17-7 34 0l-4 30 3 28H34l3-28z"/>'+line('M42 96L40 142 39 180',10)+line('M58 96L60 142 61 180',10)+line('M39 184h-4M61 184h4',6),DOWN=line('M34 40L25 66 18 92',7.5),UP=line('M66 40L79 58 73 34',7.5);
const phone=(x,y)=>'<rect x="'+x+'" y="'+y+'" width="9" height="16" rx="2" class="p"/>';
const GUIDE={f1:HEAD+TRUNK+DOWN+UP+phone(69,20),both:HEAD+TRUNK+DOWN+line('M66 40L75 66 82 92',7.5),side:HEAD+'<path class="f" d="M43 34q14-3 16 10l-1 26 2 24H42l-1-22 2-16z"/>'+line('M50 96L50 142 48 180',12)+line('M49 185h10',6)+line('M52 40L68 30 74 18',7.5)};
const guide=(k,m)=>{const g=k[0]==='s'?GUIDE.side+(m==='mano'?phone(74,8):''):m==='fermo'?GUIDE.both:GUIDE.f1,flip=k==='f2'||k==='s2';return '<g'+(flip?' transform="translate(100 0) scale(-1 1)"':'')+'>'+g+'</g>';};
let me=null;
export const active=()=>!!me;
const $=s=>me.root.querySelector(s),wait=ms=>new Promise(r=>setTimeout(r,ms)),frame=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));
export function close(){const m=me;if(!m)return;m.closed=true;m.stream?.getTracks().forEach(t=>t.stop());hush();awake(false);document.removeEventListener('visibilitychange',m.vis);m.root.remove();me=null;document.body.classList.remove('scanning');const main=document.querySelector('main');if(main)main.inert=false;m.done?.();}
/** poses: quali fare. analyse(posa,foto,modo) → {ok,issues,preview}. save(posa,esito,modo) quando va bene o ai tentativi finiti. done() alla chiusura. */
export function open({poses,mode='mano',analyse,save,done,prepare,needless}){
 if(me)return;unlockAudio();const root=document.createElement('section');root.className='scan';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Scan del corpo');
 root.innerHTML='<video playsinline muted autoplay></video><svg class="who" viewBox="0 0 100 192" aria-hidden="true"></svg><img class="read" alt="" hidden><header><button class="icon" data-scan="close" aria-label="Chiudi lo scan">'+icon('close')+'</button><p class="where"></p><button class="icon" data-scan="flip" aria-label="Cambia camera">'+icon('swap')+'</button><i class="bar"></i></header><b class="num" aria-hidden="true"></b><div class="panel"><div aria-live="polite"><h2></h2><p class="how"></p></div><div class="ctl"></div></div>';
 me={root,poses,mode,analyse,save,done,needless,rear:true,paused:false,act:null,closed:false};document.body.append(root);document.body.classList.add('scanning');const main=document.querySelector('main');if(main)main.inert=true;awake(true);
 root.addEventListener('click',e=>{const b=e.target.closest('[data-scan]');if(b)press(b.dataset.scan);});
 const m=me;m.vis=()=>{if(document.visibilityState==='hidden'){if(m.running&&!m.paused)press('pause');}else if(m.stream&&m.stream.getVideoTracks()[0]?.readyState==='ended')camera();};document.addEventListener('visibilitychange',m.vis);
 intro();camera();prepare?.().catch(()=>{});root.querySelector('[data-scan=mano]')?.focus({preventScroll:true});}
const text=(t,p,ctl)=>{$('h2').textContent=t;$('.how').textContent=p;if(ctl!=null)$('.ctl').innerHTML=ctl;};
const btn=(a,l,c='btn soft',i='')=>'<button class="'+c+'" data-scan="'+a+'">'+(i?icon(i):'')+l+'</button>';
function intro(){const n=me.poses.length,k=me.poses[0];$('.where').textContent=n===1?name(k,me.mode):'Scan completo';$('.who').innerHTML=guide(k,'mano');
 text(n===1?'Rifacciamo questa posa':'Le pose vanno una dopo l’altra',(n===1?'':'A ogni posa ti dico come metterti, conto e scatto da solo. ')+'Se una foto non si legge, ti spiego perché e la ripeto, fino a '+TRIES+' tentativi. Luce davanti e corpo intero, se ci stai.','<div class="pick">'+btn('mano','Telefono in mano, allo specchio','btn')+btn('fermo','Appoggiato, o lo tiene un’altra persona','btn soft')+'</div>');}
async function camera(){const m=me;m.stream?.getTracks().forEach(t=>t.stop());m.stream=null;m.fail=null;
 try{const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:m.rear?'environment':'user',width:{ideal:1920},height:{ideal:1080}}});if(m.closed){s.getTracks().forEach(t=>t.stop());return;}
  m.stream=s;const v=$('video');v.srcObject=s;v.classList.toggle('mirror',!m.rear);await v.play().catch(()=>{});}
 catch(e){if(m.closed)return;console.warn(e);m.fail=e.name==='NotAllowedError'?'La camera non è autorizzata. Attivala nelle impostazioni del telefono, alla voce Hack30, poi riprova.':'La camera non risponde: forse la sta usando un’altra app. Chiudila e riprova, oppure usa la galleria.';
  if(!m.running)text('Camera non disponibile',m.fail,btn('retry','Riprova','btn')+btn('close','Torna indietro'));}}
function press(a){const m=me;if(!m)return;
 if(a==='close')return close();if(a==='flip'){m.rear=!m.rear;return camera();}if(a==='retry'){intro();return camera();}
 if(a==='mano'||a==='fermo'){m.mode=a;if(a==='fermo')m.poses=m.poses.length>1?m.poses.filter(k=>k!=='f2'):m.poses.map(k=>k==='f2'?'f1':k);if(a==='fermo'&&m.rear){m.rear=false;camera();}return run();}
 if(a==='pause'){m.paused=!m.paused;if(m.paused)hush();controls();return;}
 m.act=a;}
const controls=()=>{$('.ctl').innerHTML=btn('pause',me.paused?'Riprendi':'Pausa',me.paused?'btn':'btn soft',me.paused?'play':'pause')+btn('now','Scatta','btn soft','camera')+btn('skip','Salta','btn ghost');};
/** Conto alla rovescia. La camera non pronta e la pausa lo fermano. → 'ok' | 'skip' | 'closed' */
async function count(n){const m=me,num=$('.num');let left=n*10,last=null;m.act=null;
 while(left>0){if(m.closed)return 'closed';if(m.act){const a=m.act;m.act=null;if(a==='skip'){num.textContent='';return 'skip';}if(a==='now'&&m.stream)break;}
  if(m.fail){num.textContent='';text('Camera ferma',m.fail);await wait(1500);if(!m.closed&&!m.paused)await camera();continue;}
  if(!m.paused&&m.stream&&$('video').videoWidth){const s=Math.ceil(left/10);if(s!==last){last=s;num.textContent=s;if(s<=3)beep(660,90);}left--;}await wait(100);}
 num.textContent='';return m.closed?'closed':'ok';}
const grab=v=>{const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0);return new Promise(r=>c.toBlob(r,'image/jpeg',.92));};
/** Tre scatti ravvicinati: la mediana delle misure pesa meno sul singolo respiro o tremolio. */
async function burst(){const m=me,v=$('video'),L=[];for(let i=0;i<3;i++){if(i)await wait(350);if(m.closed)return null;beep(1200,i===2?220:80);L.push(await grab(v));}return L.filter(Boolean);}
async function run(){const m=me,P=m.poses,ok=[];let skipped=0;m.running=true;
 for(let i=0;i<P.length;i++){const k=P[i];if(P.length>1&&m.needless?.(k)){ok.push(k);continue;}const how=POSES[k][m.mode],title=name(k,m.mode);
  for(let t=1;t<=TRIES;t++){
   if(m.closed)return;$('.where').innerHTML='<b>'+(P.length>1?'Posa '+(i+1)+' di '+P.length:h(title))+'</b><span>Tentativo '+t+' di '+TRIES+'</span>';$('.bar').style.width=(i/P.length*100)+'%';$('.who').innerHTML=guide(k,m.mode);$('.who').style.opacity='';$('.read').hidden=true;
   text(title,how);controls();if(t===1)say((P.length>1?'Posa '+(i+1)+'. ':'')+how);else say('Riproviamo. '+how);
   const far=m.mode==='fermo',c=await count(i===0&&t===1?far?15:10:far?12:9);if(c==='closed')return;if(c==='skip'){skipped++;break;}
   $('.who').style.opacity=0;const shots=await burst();if(m.closed)return;text('Analizzo…','Resta lì un momento.','');await frame();
   let r;try{r=shots?.length?await m.analyse(k,shots,m.mode):null;}catch(e){console.error(e);r=null;}if(m.closed)return;r||={ok:false,issues:['La foto non si è salvata bene.']};
   if(r.preview){const g=$('.read');g.src=r.preview;g.hidden=false;}
   if(r.ok){m.save(k,r,m.mode);ok.push(k);buzz(60);beep(990,120);text('Letta',r.half?'Letta a mezzo busto.':r.issues?.[0]||'Contorno riconosciuto.','');say(i+1<P.length?'Letta.':'Letta. Abbiamo finito.');await wait(1500);break;}
   const why=(r.issues?.at(-1)||'Non riesco a leggere questa foto.').replace(' allo specchio',m.mode==='fermo'?' alla camera':' allo specchio');beep(300,260);buzz([80,60,80]);
   text(t<TRIES?'Non ci siamo ancora':'Passo oltre',why,'');say(why+(t<TRIES?'':' Questa posa potrai rifarla dalla pagina.'));if(t===TRIES)m.save(k,r,m.mode);await wait(Math.max(3000,why.length*60));}}
 if(m.closed)return;if(skipped===P.length)return close();$('.bar').style.width='100%';$('.read').hidden=true;$('.who').innerHTML='';text(ok.length===P.length?'Scan completato':ok.length?'Scan finito: '+ok.length+(ok.length===1?' posa letta':' pose lette')+' su '+P.length:'Nessuna posa letta','Ora puoi controllare, rifare o cancellare ogni posa.','');await wait(1600);if(!m.closed)close();}
