// Dalla sagoma alle misure. Il calcolo avviene sul telefono: qui entrano solo maschera e punti del corpo.
import {round,mean,median,days} from './util.mjs';
/** Livelli misurati per il manichino: frazioni di busto, coscia, polpaccio, braccio, avambraccio. */
export const T=[.25,.35,.45,.55,.65,.78,.9,1,1.1,1.2],THIGH=[.3,.45,.65,.85],CALF=[.1,.35,.6,.85],UPPER=[.35,.6,.8],FORE=[.2,.4,.7,.9];
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2}),lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
/** Livelli fitti del busto, per seguire davvero petto, pancia, schiena e fianchi. */
export const U=Array.from({length:19},(_,i)=>round(.12+i*.06,2));
/** Quota di spalle e anche, dalla cima della testa: serve solo per dare la scala a una foto a mezzo busto. */
const HALF={sh:.183,hp:.478};
/** Quota delle caviglie riconosciute, dalla cima della testa. */
export const ANKLE=.945;
/** Un punto isolato che salta di 3 cm rispetto ai vicini non è il corpo: è il telefono, una mano o lo sfondo. */
const steady=(a,k=3)=>a.map((v,i)=>{if(v===null)return null;const n=a.slice(Math.max(0,i-2),i+3).filter(x=>x!==null);return Math.abs(v-median(n))>k?null:v;});
/** Inclinazione del corpo nella foto, in gradi: tenendo il telefono in mano la foto viene quasi sempre storta. */
export function tiltOf(lm,W,H){const m=(i,j)=>({x:(lm[i].x+lm[j].x)/2*W,y:(lm[i].y+lm[j].y)/2*H}),v=i=>lm[i].visibility??1,s=m(11,12),h=m(23,24),a=m(27,28),L=Math.hypot(h.x-s.x,h.y-s.y),low=v(27)>=.4&&v(28)>=.4&&lm[27].y<=1&&lm[28].y<=1&&Math.hypot(a.x-h.x,a.y-h.y)>L*.9?a:h;return Math.atan2(low.x-s.x,low.y-s.y)*180/Math.PI;}
/** Cima della testa ricavata da occhi e orecchie. Rapporto misurato su foto di persone in piedi: 1,62 ± 0,08. */
const crown=(P,sh)=>sh.y-1.62*(sh.y-mean([2,5,7,8].map(i=>P[i].y)));
/** Zona da coprire nelle foto, tra bacino e metà coscia. Punti in pixel; larga apposta, perché col bacino tagliato i punti delle anche sono incerti. */
export function veilArea(lm,W,H){const P=lm.map(p=>({x:p.x*W,y:p.y*H,v:p.visibility??1})),sh=mid(P[11],P[12]),hp=mid(P[23],P[24]),a=Math.abs(hp.y-sh.y),b=Math.max(0,sh.y-crown(P,sh))*(HALF.hp-HALF.sh)/HALF.sh,big=Math.max(a,b),low=[a,b].filter(v=>v>big*.6),small=Math.min(...low),side=Math.abs(P[11].x-P[12].x)<big*.4,nose=Math.sign(P[0].x-(P[7].x+P[8].x)/2)||1;
 if(!(big>H*.05))return null;const top=sh.y+small*.93,bottom=sh.y+big*1.58;return {x:hp.x+(side?nose*big*.1:0),y:(top+bottom)/2,rx:big*(side?.42:.25),ry:(bottom-top)/2};}
/** mask: valori 0–1, riga per riga. lm: 33 punti normalizzati. rim(x,y): distanza dal bordo della foto vera, negativa fuori (dopo la rotazione attorno resta del nero). */
export function analyseSilhouette({mask,width:W,height:H,landmarks:lm,heightCm,view,rim=(x,y)=>Math.min(y,H-1-y)}){
 const side=view==='lato',issues=[],P=lm.map(p=>({x:p.x*W,y:p.y*H,v:p.visibility??1})),on=(x,y)=>{x=Math.round(x);y=Math.round(y);return x>=0&&y>=0&&x<W&&y<H&&mask[y*W+x]>.5;},no=t=>({ok:false,issues:[t]});
 if([0,11,12,23,24].some(i=>P[i].v<.4||rim(P[i].x,P[i].y)<-1))return no('Inquadra almeno dalla testa al bacino, meglio fino ai piedi.');
 const sh=mid(P[11],P[12]),kn=mid(P[25],P[26]),an=mid(P[27],P[28]);let hp=mid(P[23],P[24]),torso=hp.y-sh.y;
 if(torso<H*.08)return no('Stai in piedi, dritto, davanti allo specchio.');
 // Senza caviglie la foto è a mezzo busto: le forme si leggono, la scala è approssimata.
 const half=[27,28].some(i=>P[i].v<.4||rim(P[i].x,P[i].y)<-1)||an.y-hp.y<torso*.9;
 let top=null,bottom=null,tx=0,bx=0;const reach=torso*.45;
 for(let y=0;y<sh.y&&top===null;y++){let n=0,q=0;for(let x=P[0].x-reach;x<=P[0].x+reach;x++)if(on(x,y)){n++;q+=x;}if(n>=3){top=y;tx=q/n;}}
 if(!half)for(let y=H-1;y>an.y&&bottom===null;y--){let n=0,q=0;for(let x=Math.min(P[27].x,P[28].x)-reach;x<=Math.max(P[27].x,P[28].x)+reach;x++)if(on(x,y)){n++;q+=x;}if(n>=3){bottom=y;bx=q/n;}}
 if(top===null||!half&&(bottom===null||bottom-top<H*.35)||half&&sh.y-top<H*.06)return no('Non distinguo bene la figura: serve più luce o uno sfondo più semplice.');
 // Testa al bordo: la cima si ricava da occhi e orecchie. Serve solo per la scala, quindi non è un motivo per rifiutare la foto.
 if(rim(tx,top)<=2){if([2,5].some(i=>rim(P[i].x,P[i].y)<0))return no('Gli occhi sono fuori dalla foto: inquadra almeno il viso.');top=Math.min(top,crown(P,sh));issues.push('La testa tocca il bordo: ho stimato la cima. Se puoi, allontanati un poco.');}
 if(!half){if(rim(bx,bottom)<=2)issues.push('I piedi toccano il bordo: allontanati un poco.');if(bottom-top<H*.55)issues.push('Sei lontano: avvicinati per una misura più precisa.');}
 // La scala si ferma alle caviglie: la punta dei piedi è più vicina all'obiettivo e allungherebbe la figura del 3-6% (prova su corpi 3D di misure note).
 const cm=half?heightCm*HALF.sh/(sh.y-top):heightCm*ANKLE/(an.y-top);
 // Con le gambe tagliate le anche riconosciute sono inaffidabili: si ricavano dalla scala.
 if(half){torso=heightCm*(HALF.hp-HALF.sh)/cm;hp={x:sh.x+(hp.x-sh.x)*Math.min(1.5,torso/(hp.y-sh.y)),y:sh.y+torso};}
 // Verifica della posa: di fronte le spalle sono larghe quanto il busto è alto, di lato quasi si sovrappongono.
 const facing=Math.abs(P[11].x-P[12].x)/torso;
 if(side&&facing>.28)return no('Girati di più: serve il profilo completo, a 90°.');
 if(!side&&facing<.5)return no('Mettiti dritto di fronte allo specchio.');
 // Busto inclinato o ginocchia piegate accorciano la figura e falsano la scala.
 if(!half){const lean=Math.abs(sh.x-an.x)/(an.y-sh.y),leg=Math.max(...[[23,25,27],[24,26,28]].map(([i,j,k])=>{const u=Math.hypot(P[i].x-P[j].x,P[i].y-P[j].y)+Math.hypot(P[j].x-P[k].x,P[j].y-P[k].y),d=Math.hypot(P[i].x-P[k].x,P[i].y-P[k].y);return d?u/d:9;}));
  if(lean>.1||leg>1.03)return no('Stai dritto, con le gambe tese: piegato, la misura viene sbagliata.');}
 // Braccio libero = disteso lungo il fianco. Quello che regge il telefono è piegato: si allarga, sporge oltre la spalla e non va misurato.
 const isFree=(a,b,c)=>{const u=Math.hypot(P[a].x-P[b].x,P[a].y-P[b].y),w=Math.hypot(P[b].x-P[c].x,P[b].y-P[c].y),d=Math.hypot(P[a].x-P[c].x,P[a].y-P[c].y);return P[b].v>=.4&&P[c].v>=.4&&u+w>0&&d/(u+w)>.94&&P[c].y>sh.y+torso*.7;},free={L:isFree(11,13,15),R:isFree(12,14,16)},left=Math.sign(P[11].x-P[12].x)||1;
 // La mano si prolunga oltre le dita: così un telefono o un manubrio non allargano i fianchi.
 for(const [w,f,k] of [[15,19,33],[16,20,34]])P[k]={x:P[w].x+(P[f].x-P[w].x)*2.2,y:P[w].y+(P[f].y-P[w].y)*2.2,v:P[w].v};
 const arms=[[11,13],[13,15],[12,14],[14,16],[15,33],[16,34]];
 const armAt=y=>arms.flatMap(([a,b])=>{const p=P[a],q=P[b];if(p.v<.4||q.v<.4||(y-p.y)*(y-q.y)>0||p.y===q.y)return [];return [lerp(p,q,(y-p.y)/(q.y-p.y)).x];});
 const run=(y,cx)=>{if(!on(cx,y))return null;let l=cx,r=cx;while(on(l-1,y))l--;while(on(r+1,y))r++;return {l,r,w:r-l+1};};
 /** Una fascia di cinque righe: larghezza intera e i due bordi, ognuno valido solo se nessun braccio lo copre. */
 const level=(y,cx)=>{const rows=[],lo=[],hi=[];let touch=0;for(let d=-2;d<=2;d++){const Y=Math.round(y+d*torso*.012),r=run(Y,cx);if(!r)continue;rows.push(r.w);
   // Di lato il braccio può pendere al centro del busto: disturba solo se arriva al bordo.
   const A=armAt(Y).filter(x=>x>=r.l&&x<=r.r),near=side?Math.min(r.w*.3,6.5/cm):0,bl=A.some(x=>side?x-r.l<near:x<=cx),br=A.some(x=>side?r.r-x<near:x>=cx);if(bl||br)touch++;if(!bl)lo.push(cx-r.l+.5);if(!br)hi.push(r.r-cx+.5);}
  return rows.length>2?{w:median(rows)*cm,touch:touch>2,lo:lo.length>2?median(lo)*cm:null,hi:hi.length>2?median(hi)*cm:null}:null;};
 const spine=t=>lerp(sh,hp,t),out={};let covered=false;const put=(k,v)=>{if(v&&v.w>5&&v.w<90){if(v.touch){covered=true;return;}out[k]=round(v.w,1);}};
 put('waist',level(spine(.78).y,spine(.78).x));
 if(!half){let best=null,wide=false;for(let t=-.05;t<=.25;t+=.05){const v=level(hp.y+torso*t,hp.x);if(v&&out.waist&&v.w>out.waist*1.6)wide=true;else if(v&&!v.touch&&(!best||v.w>best.w))best=v;}if(wide)issues.push('Tieni le mani lontane dai fianchi: non li ho misurati.');else put('hips',best);}
 const cross=(a,b,t)=>{const p=lerp(P[a],P[b],t),dx=P[b].x-P[a].x,dy=P[b].y-P[a].y,n=Math.hypot(dx,dy)||1,ux=-dy/n,uy=dx/n;if(P[a].v<.5||P[b].v<.5||!on(p.x,p.y))return null;let l=0,r=0;while(on(p.x-ux*(l+1),p.y-uy*(l+1))&&l<torso)l++;while(on(p.x+ux*(r+1),p.y+uy*(r+1))&&r<torso)r++;
  // L'osso sta circa al centro: se un lato è molto più largo, l'arto è fuso con il corpo vicino.
  return Math.max(l,r)+1>2.4*(Math.min(l,r)+1)?null:(l+r+1)*cm;};
 // Bordi del busto sui livelli fitti. A mezzo busto ci si ferma prima del bordo dello specchio.
 const V=U.map(t=>half&&t>.9?null:level(spine(t).y,spine(t).x)),edge=k=>V.map(v=>v?.[k]>3&&v[k]<45?v[k]:null),r1=a=>a.map(v=>v===null?null:round(v,1)),W0=U.indexOf(.78);
 if(side){
  // Profilo: distanza dei bordi da una verticale fissa. Il davanti è dalla parte del naso.
  const nose=P[0].x-(P[7].x+P[8].x)/2||P[0].x-sh.x||1,x0=spine(.78).x,off=(k,q)=>V.map((v,i)=>v&&v[k]!==null?(spine(U[i]).x-x0)*cm+q*v[k]:null),R=steady(off('hi',1)),L=steady(off('lo',-1)),neg=a=>a.map(v=>v===null?null:-v),pf=r1(nose>0?R:neg(L)),pb=r1(nose>0?L:neg(R));
  const span=U.map((t,i)=>i).filter(i=>U[i]>=.3&&U[i]<=.9),share=l=>span.filter(i=>l[i]!==null).length/span.length;
  if(out.waist==null&&pf[W0]!==null&&pb[W0]!==null)out.waist=round(pf[W0]-pb[W0],1);
  const okp=out.waist!=null||share(pf)>=.5&&share(pb)>=.3;
  if(!okp||share(pf)<.7)issues.push('Il braccio copre il profilo di petto e pancia: alza il telefono all’altezza degli occhi, con i gomiti in alto.');
  const d=T.map(t=>{const v=half&&t>.9?null:level(spine(t).y,spine(t).x);return v&&!v.touch&&v.w>8&&v.w<90?round(v.w,1):null;});
  return {ok:okp,half,view,issues,m:out,shape:{d,pf,pb},cm:round(cm,4)};
 }
 const pair=(k,a,b,t,max)=>{const L=cross(a[0],b[0],t),R=cross(a[1],b[1],t);if(L&&L<max)out[k+'L']=round(L,1);if(R&&R<max)out[k+'R']=round(R,1);};
 pair('arm',[11,12],[13,14],.6,20);if(!half){pair('thigh',[23,24],[25,26],.45,30);pair('calf',[25,26],[27,28],.35,20);}
 for(const q of ['L','R'])if(!free[q])delete out['arm'+q];
 // Spalle: metà per metà, solo dal lato con il braccio disteso. Una sola metà basta, raddoppiata.
 const sw={L:0,R:0};for(let t=.04;t<=.16;t+=.02){const c=spine(t).x,v=run(Math.round(spine(t).y),c);if(v){const l=(c-v.l+.5)*cm,q=(v.r-c+.5)*cm;sw[left>0?'R':'L']=Math.max(sw[left>0?'R':'L'],l);sw[left>0?'L':'R']=Math.max(sw[left>0?'L':'R'],q);}}
 for(const q of ['L','R'])if(free[q]&&sw[q]>12&&sw[q]<38)out['sh'+q]=round(sw[q],1);
 if(out.shL||out.shR)out.shoulders=round(out.shL&&out.shR?out.shL+out.shR:2*(out.shL||out.shR),1);
 out.tilt=round(Math.atan2(P[11].y-P[12].y,Math.abs(P[11].x-P[12].x))*180/Math.PI,1);
 const at=(p,q,l,max)=>l.map(t=>{const w=cross(p,q,t);return w&&w<max?round(w,1):null;}),arm=(q,l)=>free[q]?l:l.map(()=>null),y=q=>round((q-top)/(bottom-top),4);
 const w=T.map(t=>{const v=half&&t>.9?null:level(spine(t).y,spine(t).x);return v&&!v.touch&&v.w>8&&v.w<90?round(v.w,1):null;}),hl=r1(steady(edge(left>0?'hi':'lo'))),hr=r1(steady(edge(left>0?'lo':'hi')));
 // Senza fianchi affidabili (mani vicine) anche i livelli accanto sono sospetti.
 if(out.waist==null)w.fill(null);if(out.hips==null){T.forEach((t,i)=>{if(t>=.9)w[i]=null;});if(out.waist!=null)for(const l of [hl,hr])U.forEach((t,i)=>{if(t>=.9)l[i]=null;});}
 const shape={w,hl,hr,upperL:arm('L',at(11,13,UPPER,20)),upperR:arm('R',at(12,14,UPPER,20)),foreL:arm('L',at(13,15,FORE,16)),foreR:arm('R',at(14,16,FORE,16)),...(half?{}:{thighL:at(23,25,THIGH,30),thighR:at(24,26,THIGH,30),calfL:at(25,27,CALF,20),calfR:at(26,28,CALF,20),y:{sh:y(sh.y),hp:y(hp.y),kn:y(kn.y),an:y(an.y)}})};
 const busy=['L','R'].filter(q=>!free[q]),partial=out.waist==null&&!!(hl[W0]||hr[W0]);
 if(covered&&(!partial||!busy.length))issues.push('Le braccia toccano il busto: allargale un poco.');
 return {ok:out.waist!=null||partial&&busy.length===1,half,partial,busy,view,issues:[...new Set(issues)],m:out,shape,cm:round(cm,4)};
}
export const ellipse=(a,b)=>{const x=a/2,y=b/2,h=((x-y)/(x+y))**2;return Math.PI*(x+y)*(1+3*h/(10+Math.sqrt(4-3*h)));};
const SWAP=k=>k.endsWith('L')?k.slice(0,-1)+'R':k.endsWith('R')?k.slice(0,-1)+'L':k==='hl'?'hr':k==='hr'?'hl':k;
const swap=o=>o&&Object.fromEntries(Object.entries(o).map(([k,v])=>[SWAP(k),v]));
/** Allo specchio destra e sinistra sono scambiate. */
export const unmirror=r=>r?.ok?{...r,m:{...swap(r.m),...(r.m.tilt!=null?{tilt:-r.m.tilt}:{})},shape:swap(r.shape),busy:(r.busy||[]).map(SWAP)}:r;
const avg=(...v)=>{const a=v.filter(x=>x!=null);return a.length?round(mean(a),1):null;};
/** Più scatti di fronte, con il telefono prima in una mano e poi nell'altra: ogni braccio, spalla e fianco viene da quando era libero. */
export function mergeFronts(list){
 const L=list.filter(r=>r?.ok);if(!L.length)return list.find(Boolean)||null;const m={},shape={},issues=[...new Set(L.flatMap(r=>r.issues))],lists=[...new Set(L.flatMap(r=>Object.keys(r.shape||{})))].filter(k=>k!=='y');
 for(const k of ['armL','armR','thighL','thighR','calfL','calfR','shL','shR','tilt','hips'])m[k]=avg(...L.map(r=>r.m[k]));
 for(const k of lists){const n=Math.max(...L.map(r=>r.shape?.[k]?.length||0));shape[k]=Array.from({length:n},(_,i)=>avg(...L.map(r=>r.shape?.[k]?.[i])));}
 const u=U.map((t,i)=>shape.hl?.[i]!=null&&shape.hr?.[i]!=null?round(shape.hl[i]+shape.hr[i],1):null),half=t=>{const i=U.findIndex(x=>x>=t-1e-6);if(i<0||u[i]==null)return null;if(!i||Math.abs(U[i]-t)<1e-6)return u[i];return u[i-1]==null?null:round(u[i-1]+(u[i]-u[i-1])*(t-U[i-1])/(U[i]-U[i-1]),1);},full=L.filter(r=>r.m.waist!=null).map(r=>r.m.waist);
 m.waist=avg(...full)??half(.78);if(shape.w)shape.w=shape.w.map((x,i)=>x??half(T[i]));
 if(m.hips==null&&m.waist!=null&&!L.some(r=>r.half)){const h=T.map(t=>t>=.9?half(t):null).filter(x=>x!=null);if(h.length>1&&Math.max(...h)<=m.waist*1.6)m.hips=Math.max(...h);else if(shape.w){T.forEach((t,i)=>{if(t>=.9)shape.w[i]=null;});U.forEach((t,i)=>{if(t>=.9)u[i]=null;});}}
 m.shoulders=m.shL&&m.shR?round(m.shL+m.shR,1):m.shL||m.shR?round(2*(m.shL||m.shR),1):null;
 const y=L.map(r=>r.shape?.y).filter(Boolean);if(y.length)shape.y=Object.fromEntries(Object.keys(y[0]).map(k=>[k,round(mean(y.map(q=>q[k])),4)]));
 if(full.length>1&&Math.max(...full)/Math.min(...full)>1.08)issues.push('I due scatti di fronte non concordano sulla vita: rifalli dalla stessa distanza.');
 for(const k of Object.keys(m))if(m[k]==null)delete m[k];delete shape.hl;delete shape.hr;shape.u=u;
 return {ok:m.waist!=null,half:L.some(r=>r.half),partial:m.waist==null,issues:m.waist==null?[...issues,'Un braccio copre un fianco: serve anche lo scatto con il telefono nell’altra mano.']:issues,m,shape,both:!!(m.armL&&m.armR)};}
/** Porta un profilo sulla stessa verticale dell'altro: conta la forma, non dove stavi nella foto. */
export function alignProfile(s,ref){if(!s?.pf||!ref?.pf)return s;const q=[];for(const k of ['pf','pb'])s[k].forEach((v,i)=>{if(v!=null&&ref[k][i]!=null)q.push(ref[k][i]-v);});const o=q.length?median(q):0,mv=a=>a.map(v=>v==null?null:round(v+o,1));return {...s,pf:mv(s.pf),pb:mv(s.pb)};}
/** I due profili si completano a vicenda: dove entrambi leggono, vale la media. */
export function mergeSides(list){const L=list.filter(r=>r?.ok);if(!L.length)return list.find(Boolean)||null;const sh=L.map(r=>alignProfile(r.shape,L[0].shape)),w=L.map(r=>r.m.waist).filter(x=>x!=null),m={},h=avg(...L.map(r=>r.m.hips)),issues=[...new Set(L.flatMap(r=>r.issues))],shape={},i0=U.indexOf(.78);if(h!=null)m.hips=h;
 for(const k of ['d','pf','pb']){const n=Math.max(...sh.map(s=>s?.[k]?.length||0));shape[k]=Array.from({length:n},(_,i)=>avg(...sh.map(s=>s?.[k]?.[i])));}
 m.waist=avg(...w)??(shape.pf[i0]!=null&&shape.pb[i0]!=null?round(shape.pf[i0]-shape.pb[i0],1):null);if(m.waist==null)delete m.waist;
 if(w.length>1&&Math.max(...w)/Math.min(...w)>1.12)issues.push('I due profili non concordano: tieni la pancia rilassata e rifai il secondo.');return {ok:true,half:L.some(r=>r.half),issues,m,shape};}
/** Toglie ciò che un corpo non può essere: quasi sempre è il braccio con il telefono, un abito o la posa. */
export function tidy(m){if(!m)return m;const o={...m};delete o.shL;delete o.shR;for(const k of ['arm','thigh','calf']){const a=o[k+'L'],b=o[k+'R'];if(a&&b&&Math.abs(a-b)/mean([a,b])>.2){delete o[k+'L'];delete o[k+'R'];}}if(o.taper&&(o.taper>1.8||o.taper<1.05)){delete o.taper;delete o.shoulders;}return o;}
/** Versione della lettura: le foto più vecchie vengono rilette sul telefono. */
export const READING=3;
/** Controlli a corpo intero letti con la vecchia scala testa-piedi: stessi numeri, riportati alla scala nuova. */
export function rescale(p,k=1.04){if(p.v!==2||p.deleted)return p;if(!p.m||p.m.half)return {...p,v:READING};const n=v=>typeof v==='number'?round(v*k,1):Array.isArray(v)?v.map(n):v,keep=new Set(['taper','tilt','y']),all=o=>o&&Object.fromEntries(Object.entries(o).map(([q,v])=>[q,keep.has(q)?v:n(v)]));const f=p.factor&&p.factor!==1?{factor:round(p.factor/k,3)}:{},m=all(p.m);/* Una vita già tarata sul metro resta quella. */if(f.factor&&p.m.waist)m.waist=p.m.waist;return {...p,m,shape:all(p.shape),...f,v:READING};}
/** Unisce fronte e lato. factor: correzione personale imparata dal metro da sarta. */
export function combine(front,side,factor=1){
 if(!front?.ok||front.m.waist==null)return null;const r={...front.m};delete r.waist;delete r.hips;r.waistWidth=front.m.waist;r.hipWidth=front.m.hips;
 // Un addome più profondo che largo oltre il 15% è un errore di posa, non un corpo.
 if(side?.ok&&side.m.waist/front.m.waist<=1.15&&side.m.waist/front.m.waist>=.45){r.waistDepth=side.m.waist;r.waist=round(ellipse(front.m.waist,side.m.waist)*factor,1);if(front.m.hips&&side.m.hips)r.hips=round(ellipse(front.m.hips,side.m.hips),1);}
 if(front.half||side?.half){/* A mezzo busto la scala è incerta: restano le proporzioni, i centimetri li dà il metro. */const o={half:1};if(front.m.shoulders)o.taper=round(front.m.shoulders/front.m.waist,2);if(r.tilt!=null)o.tilt=r.tilt;return tidy(o);}
 if(front.m.shoulders)r.taper=round(front.m.shoulders/front.m.waist,2);return tidy(r);
}
/** Metro della stessa settimana e foto oltre il 12% di distanza: la foto è sbagliata (abiti, posa), non va calibrata. */
export function photoConflict(m,measures,date){const t=measures.filter(x=>!x.deleted&&x.waist!=null&&Math.abs(days(x.date,date))<=7).sort((a,b)=>Math.abs(days(a.date,date))-Math.abs(days(b.date,date)))[0];return !!(t&&m?.waist&&Math.abs(m.waist/t.waist-1)>.12);}
/** Rapporto metro/foto quando le due misure distano al massimo 7 giorni. */
export function photoFactor(photos,measures){
 const r=[];for(const p of photos.filter(p=>!p.deleted&&p.m?.waist)){const t=measures.filter(m=>!m.deleted&&m.waist!=null&&Math.abs(days(m.date,p.date))<=7).sort((a,b)=>Math.abs(days(a.date,p.date))-Math.abs(days(b.date,p.date)))[0];if(t)r.push(t.waist/(p.m.waist/(p.factor||1)));}
 const f=median(r.slice(-3));return f&&f>.88&&f<1.14?{factor:round(f,3),n:r.length}:{factor:1,n:0};
}
const LABEL={waist:'Vita',hips:'Fianchi',waistWidth:'Vita, larghezza',armL:'Braccio sinistro',armR:'Braccio destro',thighL:'Coscia sinistra',thighR:'Coscia destra',taper:'Rapporto spalle/vita'};
const NOISE={waist:2,hips:2,waistWidth:.8,armL:.6,armR:.6,thighL:.8,thighR:.8,taper:.04};
/** Sotto la soglia di rumore non si dichiara un cambiamento. */
export function compare(a,b){a=tidy(a);b=tidy(b);return Object.keys(LABEL).filter(k=>a[k]!=null&&b[k]!=null).map(k=>{const d=round(b[k]-a[k],2);return {key:k,label:LABEL[k],from:a[k],to:b[k],diff:d,real:Math.abs(d)>=NOISE[k]};});}
/** Suggerimenti di priorità: regola estetica di progetto, l'utente decide. */
export function suggestions(m){m=tidy(m);const s=[];
 if(m.taper&&m.taper<1.32)s.push({muscles:['dorsali','delt_lat'],text:'Per allargare la linea spalle-vita, dorsali e spalle laterali rendono di più.'});
 for(const [k,n,ms] of [['arm','braccia',['bicipiti']],['thigh','cosce',['quadricipiti']]]){const L=m[k+'L'],R=m[k+'R'];if(L&&R&&Math.abs(L-R)/mean([L,R])>.1)s.push({muscles:ms,text:'Le '+n+' risultano diverse tra loro: può essere la posa. Se succede anche alla prossima foto, usa esercizi a un lato per volta.'});}
 return s;}
