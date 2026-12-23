// Una ripetizione alla volta. Riceve un angolo articolare per fotogramma, restituisce eventi.
import {clamp,median,round} from './util.mjs';
export function angle(a,b,c){ // gradi in b, punti 2D o 3D
 const v=[a.x-b.x,a.y-b.y,(a.z||0)-(b.z||0)],w=[c.x-b.x,c.y-b.y,(c.z||0)-(b.z||0)],d=v[0]*w[0]+v[1]*w[1]+v[2]*w[2],n=Math.hypot(...v)*Math.hypot(...w);
 return n?Math.acos(clamp(d/n,-1,1))*180/Math.PI:null;
}
const L={knee:[23,25,27],hip:[11,23,25],elbow:[11,13,15],shoulder:[23,11,13]};
/** Sceglie il lato più visibile; in vista frontale fa la media dei due lati. */
export function jointAngle(world,vis,joint,view){
 const ids=L[joint],side=o=>{const i=ids.map(k=>k+o),q=Math.min(...i.map(k=>vis[k]?.visibility??1));return {q,a:angle(world[i[0]],world[i[1]],world[i[2]])};},l=side(0),r=side(1);
 if(view==='fronte'&&l.q>.6&&r.q>.6)return {angle:(l.a+r.a)/2,quality:Math.min(l.q,r.q),diff:Math.abs(l.a-r.a)};
 const b=l.q>=r.q?l:r;return {angle:b.a,quality:b.q,diff:null};
}
// Stima di partenza velocità persa → ripetizioni di margine. Regola di progetto, corretta dai RIR che confermi.
export function rirFromLoss(loss,offset=0){const v=5-loss*10;return clamp(round(v+offset,1),0,6);}
export function calibrateRir(sets){const d=sets.filter(s=>!s.deleted&&s.vloss!=null&&s.rir!=null&&s.confirmed&&s.vloss>=.05).slice(-15).map(s=>s.rir-(5-s.vloss*10));return d.length>=3?{offset:clamp(round(median(d),1),-2.5,2.5),n:d.length}:{offset:0,n:d.length};}
export function createRepCoach({cam,targetReps=10,targetRir=2,offset=0}){
 // y cresce nella fase di spinta o tirata. L'ampiezza di riferimento non è fissa: si impara dalle ripetizioni della persona.
 const sign=cam.work==='up'?1:-1,typical=Math.abs(cam.top-cam.bottom),reps=[],amps=[],warnedAt={};
 let y=null,high=false,valley=null,peak=null,dip=null,crest=null,trace=[],down=[],ecc=null,lost=0,range=null;
 const need=()=>range?Math.max(18,range*.7):Math.max(22,typical*.42);
 const cross=(tr,level,dir)=>{for(let i=1;i<tr.length;i++){const a=tr[i-1],b=tr[i];if(dir*(a.y-level)<0&&dir*(b.y-level)>=0)return a.t+(b.t-a.t)*clamp((level-a.y)/(b.y-a.y),0,1);}return null;};
 const learn=a=>{amps.push(a);range=median(amps.slice(-5));};
 function feed(t,a,quality=1){
  if(a==null||quality<.45){if(++lost===12)return {type:'persa',text:'Non ti vedo bene: controlla la posizione del telefono.'};return null;}
  let ev=null;if(lost>=12){y=null;high=false;valley=null;trace=[];ev={type:'trovata'};}lost=0;
  const raw=sign*a;y=y===null?raw:y+(raw-y)*.6;const p={t,y};
  if(!high){
   if(valley===null||y<valley){valley=y;trace=[p];crest=null;}else trace.push(p);
   if(range&&y-valley>range*.35)crest=Math.max(crest??y,y);
   if(crest!==null&&crest-y>range*.25){crest=null;valley=y;trace=[p];ev={type:'parziale',text:'Troppo corta, non la conto: ampiezza piena.'};}
   if(y-valley>=need()){ // fase attiva completata: la ripetizione esiste adesso, non a fine discesa
    const R=need()/.7,t1=cross(trace,valley+R*.25,1),t2=cross(trace,valley+R*.65,1),con=Math.max(.05,((t2??t)-(t1??trace[0].t))/1000),v=.4*R/con;
    high=true;peak=y;dip=null;crest=null;down=[p];
    // Una fase coperta da meno di 3 fotogrammi non ha una velocità misurabile: si conta la ripetizione, non si stima il margine.
    const sharp=t1!==null&&t2!==null&&trace.filter(q=>q.t>=t1-1&&q.t<=t2+1).length>=2;
    const rep={sharp,n:reps.length+1,con:round(con/.4,2),ecc,v:round(v,1),depth:null};ecc=null;reps.push(rep);
    const ref=median(reps.filter(r=>r.sharp).slice(0,3).map(r=>r.v));rep.loss=reps.length<3||!sharp||!ref?0:round(clamp(1-v/ref,0,1),2);rep.rir=rirFromLoss(smoothLoss(),offset);rep.start=valley;
    ev={type:'rep',rep,cue:cue(rep)};}
  }else{
   if(y>peak){peak=y;down=[p];dip=null;const r=reps.at(-1);r.depth=round(peak-r.start,0);}else down.push(p);
   const drop=peak-y,full=Math.max(need(),18);
   if(drop>=full){const R=full/.7,t1=cross(down,peak-R*.25,-1),t2=cross(down,peak-R*.65,-1);
    ecc=t1!==null&&t2!==null?round((t2-t1)/1000/.4,2):null;const r=reps.at(-1);r.depth=round(peak-r.start,0);learn(peak-r.start);r.eccAfter=ecc;high=false;valley=y;trace=[p];}
   else{if(range&&drop>range*.35)dip=Math.min(dip??y,y);
    if(dip!==null&&y-dip>range*.25){dip=null;peak=y;down=[p];ev={type:'parziale',text:'Troppo corta, non la conto: ampiezza piena.'};}}
  }
  return ev;
 }
 const measurable=()=>reps.length>=4&&reps.filter(r=>r.sharp).length>=reps.length*.75;
 const smoothLoss=()=>{const l=reps.slice(-2).map(r=>r.loss);return l.length?l.reduce((a,b)=>a+b,0)/l.length:0;};
 function cue(r){
  const once=(k,text,gap=4)=>{const last=warnedAt[k]??-99;if(r.n-last<gap)return null;warnedAt[k]=r.n;return text;};
  if(measurable()&&r.rir<=targetRir-1)return once('stop','Basta così, chiudi la serie.',3);
  if(measurable()&&r.rir<=targetRir+.5)return once('ultima','Ancora una e chiudi.',3);
  if(r.n>=targetReps)return once('obiettivo','Obiettivo raggiunto.',99);
  const ref=median(amps.slice(0,3)),last=amps.at(-1);
  if(amps.length>3&&last<ref*.85)return once('ampiezza','Ampiezza piena, si sta accorciando.');
  if(r.ecc!==null&&r.ecc<1)return once('eccentrica','Frena la discesa.');
  if(r.n===targetReps-2)return 'Ancora due.';
  return null;
 }
 return {feed,reps,get position(){return y===null?null:y/Math.max(30,range||typical);},get range(){return range;},
  summary(){const e=reps.flatMap(r=>[r.ecc]).filter(v=>v!=null),d=reps.map(r=>r.depth).filter(v=>v!=null);return {reps:reps.length,vloss:measurable()?round(smoothLoss(),2):null,rir:measurable()?Math.round(rirFromLoss(smoothLoss(),offset)):null,tut:round(reps.reduce((s,r)=>s+r.con+(r.ecc||0),0),0),ecc:e.length?round(median(e),1):null,depth:d.length?round(median(d),0):null};}};
}
/** Ritmo guidato senza camera: [discesa, pausa, spinta, pausa] in secondi. */
export const TEMPO={base:[3,0,1,1],complementare:[3,1,1,0],isolamento:[3,1,1,1]};
export function guideAt(ms,tempo,work='up'){
 const order=work==='up'?[['Scendi',tempo[0]],['Tieni',tempo[1]],['Spingi',tempo[2]],['Tieni',tempo[3]]]:[['Tira',tempo[2]],['Tieni',tempo[3]],['Frena',tempo[0]],['Tieni',tempo[1]]];
 const total=tempo.reduce((a,b)=>a+b,0),s=ms/1000,rep=Math.floor(s/total);let r=s-rep*total;
 for(const [name,d] of order){if(d&&r<d)return {rep:rep+1,done:rep,name,left:Math.ceil(d-r),progress:r/d};r-=d;}
 return {rep:rep+1,done:rep,name:order[0][0],left:0,progress:0};
}
