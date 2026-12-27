// Scan video, sperimentale: chi riprende gira attorno alla persona. Da ogni fotogramma si prende la larghezza del busto a tre quote;
// per la formula di Cauchy la circonferenza è π × la larghezza media su tutti gli angoli. Qui solo numeri: le immagini restano fuori.
import {median,mean,round,days,clamp} from './util.mjs';
import {ANKLE} from './photo.mjs';
/** Quote sul busto, 0 = spalle, 1 = anche. Ai fianchi vale la più larga, come con il metro. */
const LEVELS={chest:[.42],waist:[.78],hips:[1.02,1.08,1.14,1.2]};
export const GIRTHS={chest:'Torace',waist:'Vita',hips:'Fianchi'};
/** Fotogramma ogni tanti gradi: circa 45 a giro. */
export const STEP=8;
const LIMIT={frames:24,gap:30,spread:.06},LENS=Math.tan(31*Math.PI/180);
/** Direzione della camera dietro, in gradi antiorari visti dall'alto, dai tre angoli di deviceorientation. Resta stabile anche col telefono verticale. */
export function heading({alpha,beta,gamma}){const r=Math.PI/180,[a,b,g]=[alpha*r,beta*r,gamma*r];return Math.atan2(Math.cos(a)*Math.sin(g)+Math.sin(a)*Math.sin(b)*Math.cos(g),-(Math.sin(a)*Math.sin(g)-Math.cos(a)*Math.sin(b)*Math.cos(g)))/r;}
/** Segue il giro sommando gli spostamenti. turn: gradi netti percorsi, con segno. */
export function tracker(){let last=null,turn=0;return {add(h){if(!Number.isFinite(h))return turn;if(last!==null)turn+=((h-last+540)%360+360)%360-180;last=h;return turn;},get turn(){return turn;}};}
const points=q=>{const P=q.landmarks.map(l=>({x:l.x*q.width,y:l.y*q.height,v:l.visibility??1})),mid=(i,j)=>({x:(P[i].x+P[j].x)/2,y:(P[i].y+P[j].y)/2});return {P,sh:mid(11,12),hp:mid(23,24),an:mid(27,28)};};
/** Cima della testa: prima riga con la sagoma sopra il viso, dentro la larghezza del cranio. */
const crownOf=(q,P,T)=>{for(let y=0;y<P[0].y;y++){let n=0;for(let x=P[0].x-T*.16;x<P[0].x+T*.16;x++)if(x>=0&&x<q.width&&q.mask[y*q.width+Math.round(x)]>.5)n++;if(n>=3)return y;}return null;};
/** Controllo prima di partire: null se l'inquadratura va bene, altrimenti che cosa correggere. */
export function framing(q){if(!q)return 'Non vedo nessuno: inquadra la persona intera.';const {P,sh,hp,an}=points(q),H=q.height,low=Math.max(...[27,28,29,30,31,32].map(i=>P[i].y));
 if(P[0].y<H*.05||low>H*.985||(P[27].v+P[28].v)/2<.3)return 'Allontanati: servono testa e piedi.';if(an.y-P[0].y<H*.42)return 'Avvicinati un po’.';
 if(Math.abs(hp.x-q.width/2)>q.width*.2)return 'Metti la persona al centro.';if(Math.min(sh.y-P[15].y,sh.y-P[16].y)<(hp.y-sh.y)*.2)return 'Braccia più in alto, a V.';return null;}
/** Larghezze del busto in un fotogramma, in pixel. a: angolo di ripresa in gradi. */
export function frame(q,yaw){if(!q)return null;const {P,sh,hp,an}=points(q),W=q.width,H=q.height,T=hp.y-sh.y,on=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&q.mask[y*W+x]>.5;if(T<H*.08||(P[27].v+P[28].v)/2<.3||an.y>=H)return null;
 const top=crownOf(q,P,T),arms=[[11,13],[13,15],[12,14],[14,16]],w={};
 for(const t of Object.values(LEVELS).flat()){const l=[];let touch=0;const cx=Math.round(sh.x+(hp.x-sh.x)*t);for(let d=-2;d<=2;d++){const y=Math.round(sh.y+T*t+d*T*.012);if(!on(cx,y))continue;let a=cx,b=cx;while(on(a-1,y))a--;while(on(b+1,y))b++;if(a<=1||b>=W-2)continue;l.push(b-a+1);
   if(arms.some(([i,j])=>{const p=P[i],e=P[j];if((y-p.y)*(y-e.y)>0||p.y===e.y)return false;const x=p.x+(e.x-p.x)*(y-p.y)/(e.y-p.y);return x>=a-2&&x<=b+2;}))touch++;}
  if(l.length>=3&&touch<2)w[t]=median(l);}
 // Persona fuori centro: la camera la vede di qualche grado di lato.
 const off=Math.atan2((hp.x-W/2)*LENS*2,H)*180/Math.PI;return {a:yaw-off,body:an.y-sh.y,share:top===null?null:(an.y-sh.y)/(an.y-top),w};}
function solve(A,b){const n=b.length;for(let i=0;i<n;i++){let p=i;for(let r=i;r<n;r++)if(Math.abs(A[r][i])>Math.abs(A[p][i]))p=r;[A[i],A[p]]=[A[p],A[i]];[b[i],b[p]]=[b[p],b[i]];for(let r=0;r<n;r++)if(r!==i){const f=A[r][i]/A[i][i];for(let c=i;c<n;c++)A[r][c]-=f*A[i][c];b[r]-=f*b[i];}}return b.map((v,i)=>v/A[i][i]);}
/** Larghezza in funzione dell'angolo: media più armoniche 2 e 4, con peso basso ai fotogrammi fuori riga. → larghezza media */
function average(L){const B=a=>[1,Math.cos(2*a),Math.sin(2*a),Math.cos(4*a),Math.sin(4*a)];let w=L.map(()=>1),x;for(let k=0;k<8;k++){const A=B(0).map(()=>Array(5).fill(0)),b=Array(5).fill(0);L.forEach(([a,v],i)=>{const f=B(a);for(let r=0;r<5;r++){b[r]+=w[i]*f[r]*v;for(let c=0;c<5;c++)A[r][c]+=w[i]*f[r]*f[c];}});for(let r=1;r<5;r++)A[r][r]+=.3;x=solve(A,b);const e=L.map(([a,v])=>Math.abs(v-B(a).reduce((s,f,i)=>s+f*x[i],0))),s=Math.max(.3,1.48*median(e));w=e.map(q=>q<2.5*s?(1-(q/(2.5*s))**2)**2:0);}return x[0];}
/** Buco più largo nella copertura. Davanti e dietro danno la stessa larghezza, quindi contano 180°. */
const gapOf=A=>{const s=A.map(a=>(a%180+180)%180).sort((x,y)=>x-y);return s.length<2?180:Math.max(...s.map((v,i)=>i?v-s[i-1]:v+180-s.at(-1)));};
/** Dai fotogrammi di un giro alle circonferenze, in cm. → {ok,raw,n,gap,spread} oppure {ok:false,issue} */
export function orbit(frames,heightCm){const F=frames.filter(Boolean),share=median(F.map(f=>f.share).filter(v=>v!==null));
 if(F.length<LIMIT.frames||!share)return {ok:false,issue:'Ho letto solo '+F.length+' fotogrammi: tieni la persona intera nell’inquadratura per tutto il giro.'};
 // La scala usa spalle e caviglie, sempre visibili; la testa, coperta a volte dalle braccia, entra solo come mediana.
 const cm=f=>heightCm*ANKLE*share/f.body,series=(t,S)=>S.filter(f=>f.w[t]).map(f=>[f.a*Math.PI/180,f.w[t]*cm(f)]),girth=(k,S)=>{const v=LEVELS[k].map(t=>series(t,S)).filter(L=>L.length>=12&&gapOf(L.map(([a])=>a*180/Math.PI))<=LIMIT.gap*1.5).map(L=>Math.PI*average(L));return v.length?Math.max(...v):null;};
 const gap=Math.round(gapOf(F.map(f=>f.a)));if(gap>LIMIT.gap)return {ok:false,issue:'Manca un pezzo del giro, circa '+gap+'°: cammina più piano, senza saltare un lato.'};
 const raw={};for(const k of Object.keys(GIRTHS)){const v=girth(k,F);if(v>40&&v<200)raw[k]=round(v,1);}if(!raw.waist)return {ok:false,issue:'Non riesco a leggere la vita: abiti aderenti e braccia alte per tutto il giro.'};
 // I due mezzi giri vedono lo stesso corpo: se danno misure diverse, qualcosa si è mosso.
 const h=F.length>>1,a=girth('waist',F.slice(0,h)),b=girth('waist',F.slice(h)),spread=a&&b?round(Math.abs(a-b)/raw.waist,3):null;return {ok:true,raw,n:F.length,gap,spread,steady:spread===null||spread<=LIMIT.spread};}
const live=l=>l.filter(x=>!x.deleted);
/** Ogni scan accanto al metro. La taratura di uno scan viene solo dagli altri: così il confronto è onesto. */
export function against(scans,measures){const S=live(scans).sort((a,b)=>a.id<b.id?-1:1),tape=(d,k)=>live(measures).filter(m=>m[k]!=null&&Math.abs(days(m.date,d))<=3).sort((a,b)=>Math.abs(days(a.date,d))-Math.abs(days(b.date,d)))[0]?.[k]??null;
 const R=S.map(s=>({id:s.id,date:s.date,steady:s.steady!==false,rows:Object.fromEntries(Object.keys(GIRTHS).filter(k=>s.raw[k]).map(k=>{const t=tape(s.date,k);return [k,{raw:s.raw[k],tape:t,ratio:t?t/s.raw[k]:null}];}))}));
 for(const r of R)for(const [k,x] of Object.entries(r.rows)){const L=R.filter(o=>o!==r).map(o=>o.rows[k]?.ratio).filter(v=>v&&v>.8&&v<1.25);x.tuned=L.length>0;x.value=round(x.raw*(L.length?median(L):1),1);x.diff=x.tape===null?null:round(x.value-x.tape,1);}
 return R;}
/** Verdetto su questa persona: errore tipico dopo la taratura, solo con almeno tre confronti. */
export function verdict(R){const o={};for(const k of Object.keys(GIRTHS)){const e=R.map(r=>r.rows[k]).filter(x=>x?.tuned&&x.diff!==null).map(x=>Math.abs(x.diff)),err=e.length?round(mean(e),1):null;o[k]={n:e.length,err,level:e.length<3?'presto':err<=2?'buono':err<=3.5?'discreto':'scarso'};}return o;}
