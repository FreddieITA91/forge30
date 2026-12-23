// Uso senza rete: installazione sul telefono e download di riconoscimento e immagini.
import {app,savePrefs,render,toast} from './app.mjs';
import {native} from './kit.mjs';
import {EXERCISES,images} from '../engine/exercises.mjs';
const HEAVY='forge30-vision-1',VISION=['mediapipe/vision_bundle.mjs','mediapipe/vision_wasm_internal.js','mediapipe/vision_wasm_internal.wasm','models/pose_landmarker_lite.task'];
const urls=()=>[...VISION.map(f=>new URL('../vendor/'+f,import.meta.url).href),...[...new Set(EXERCISES.flatMap(e=>images(e)||[]))].map(x=>new URL('../'+x,import.meta.url).href)];
let prompt=null,job=null;
export const installed=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;if(!app.live&&!app.ui.setup)render();});
addEventListener('appinstalled',()=>{prompt=null;toast('Forge30 è tra le app del telefono.');});
/** Verifica reale: conta i file presenti, non si fida di un segno salvato. */
export async function check(){if(native||!('caches' in window))return;const c=await caches.open(HEAVY),keys=new Set((await c.keys()).map(r=>r.url)),u=urls(),n=u.filter(x=>keys.has(x)).length;app.ui.offline={n,total:u.length,ready:n===u.length};}
async function download(){
 if(job)return job;
 job=(async()=>{const c=await caches.open(HEAVY),list=urls();let done=0,failed=0;const show=()=>{const e=document.querySelector('#offline-n');if(e)e.textContent=Math.round(done/list.length*100)+'%';};
  const queue=[...list];await Promise.all(Array.from({length:4},async()=>{while(queue.length){const u=queue.shift();try{if(!await c.match(u)){const r=await fetch(u);if(!r.ok)throw Error(r.status);await c.put(u,r);}done++;}catch{failed++;}show();}}));
  await check();toast(failed?'Mancano '+failed+' file: riprova con una rete migliore.':'Pronta: ora funziona tutto anche senza rete.');})().finally(()=>{job=null;if(!app.live&&!app.ui.setup)render();});
 render();return job;
}
export function card(home){const o=app.ui.offline;if(!o||home&&(o.ready&&installed()||app.prefs.hideOffline))return '';
 return '<section class="card"><h2>App sul telefono</h2>'+
  (installed()?'<p class="ok">✓ Installata</p>':prompt?'<p>Installala: avrà la sua icona e si aprirà anche senza rete.</p><button class="btn" data-act="install">Installa l’app</button>':'<p>Per installarla apri il menu del browser e scegli “Installa app” o “Aggiungi a schermata Home”.</p>')+
  (o.ready?'<p class="ok">✓ Camera e immagini disponibili senza rete</p>':job?'<p>Scarico i file, resta su questa pagina: <b id="offline-n">0%</b></p>':'<p>Programma e diario funzionano già senza rete. Per avere offline anche la camera e le immagini degli esercizi servono circa 30 MB, una volta sola.</p><button class="btn ghost" data-act="offline">Scarica per l’uso offline</button>')+
  (home?'<button class="link" data-act="hide-offline">Non ora</button>':'')+'</section>';}
export const actions={
 install:async()=>{if(!prompt)return;const p=prompt;prompt=null;await p.prompt();await p.userChoice;render();},
 offline:download,'hide-offline':async()=>{await savePrefs({hideOffline:true});render();toast('La trovi nel Profilo.');}
};
