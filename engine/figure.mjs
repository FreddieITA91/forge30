// Scheda antropometrica: dalle misure di un body check al contorno del corpo, di fronte e di profilo,
// sempre con gli stessi punti, così due controlli si sovrappongono. Solo numeri: nessuna immagine.
import {clamp,mean,median,round,days} from './util.mjs';
import {ellipse,photoFactor,tidy,alignProfile,READING,T,U} from './photo.mjs';
import {checks} from './composition.mjs';
// Livelli del busto (T): 0 = linea delle spalle, 1 = anche.
const WAIST=T.indexOf(.78),HIP=T.indexOf(1.1),CHEST=T.indexOf(.35);
// Proporzioni di partenza, in frazioni della statura: servono solo dove la foto non ha potuto misurare.
const BASE={
 m:{sh:.262,w:[.188,.184,.177,.17,.165,.166,.177,.189,.193,.188],d:[.134,.135,.13,.125,.121,.123,.128,.135,.137,.126],thigh:[.096,.088,.077,.066],calf:[.059,.063,.05,.037],upper:[.06,.056,.049],fore:[.05,.046,.036,.031]},
 f:{sh:.24,w:[.166,.161,.153,.146,.144,.154,.176,.194,.203,.199],d:[.133,.134,.124,.115,.111,.117,.127,.138,.142,.13],thigh:[.104,.093,.079,.065],calf:[.058,.062,.049,.035],upper:[.053,.049,.043],fore:[.044,.041,.032,.028]}};
const Y={sh:.183,hp:.478,kn:.715,an:.95};
const LISTS=['w','d','u','hl','hr','pf','pb','thighL','thighR','calfL','calfR','upperL','upperR','foreL','foreR'];
/** Mediana, punto per punto, di più scatti. */
export function mergeShapes(list){let L=list.filter(Boolean);if(!L.length)return null;L=L.map(s=>alignProfile(s,L[0]));const o={};
 for(const k of LISTS)if(L.some(s=>s[k])){const n=Math.max(...L.map(s=>s[k]?.length||0));o[k]=Array.from({length:n},(_,i)=>{const v=L.map(s=>s[k]?.[i]).filter(x=>x!=null);return v.length*2>L.length?round(median(v),1):null;});}
 const y=L.map(s=>s.y).filter(Boolean);if(y.length)o.y=Object.fromEntries(Object.keys(Y).map(k=>[k,round(median(y.map(q=>q[k])),4)]));return o;}
/** Di fronte le larghezze, di lato le profondità. */
export const joinShapes=(front,side)=>front?{...front,...(side?.d?{d:side.d}:{}),...(side?.pf?{pf:side.pf,pb:side.pb}:{})}:null;
/** Riempie i vuoti: rapporto con la figura di partenza, interpolato tra i livelli misurati. */
export function fill(values,base,scale){const r=base.map((b,i)=>values?.[i]!=null?clamp(values[i]/b,scale*.6,scale*1.6):null);if(r.every(x=>x===null))return base.map(b=>b*scale);
 return base.map((b,i)=>{if(r[i]!==null)return b*r[i];let a=i,c=i;while(a>=0&&r[a]===null)a--;while(c<r.length&&r[c]===null)c++;return b*(a<0?r[c]:c>=r.length?r[a]:r[a]+(r[c]-r[a])*(i-a)/(c-a));});}
const soft=(a,n=3)=>{let v=a;for(let q=0;q<n;q++)v=v.map((x,i)=>i&&i<v.length-1?(v[i-1]+2*x+v[i+1])/4:x);return v;};
/** Toglie l'ondulazione fine, che è errore di lettura; pancia, petto e curva della schiena sono molto più larghi e restano. */
const even=(l,base,n=3)=>soft(l.map((x,i)=>x/base[i]),n).map((q,i)=>q*base[i]);
/** Un rapporto lontano da quelli vicini è un errore di lettura (una mano, un abito), non un muscolo. */
const sane=(values,base,k=.16)=>{if(!values)return values;const q=base.map((b,i)=>values[i]!=null?values[i]/b:null),m=median(q.filter(x=>x!==null));return m===null?values:values.map((v,i)=>{if(v==null)return null;const n=base.length>8?median(q.slice(Math.max(0,i-3),i+4).filter(x=>x!==null)):m;return Math.abs(q[i]/n-1)>k?null:v;});};
/** Asse del busto visto di lato, in cm su una statura di 178: serve da riferimento, la foto dice quanto ci si discosta. */
const ZT=[0,.12,...T.slice(0,8),1.06,1.12,1.2],ZC=[-2.7,-2.1,-1.3,-.9,-.7,-.6,-.5,-.4,-.7,-1.1,-1.2,-1.4,-1.6];
/** Dal contorno di profilo: spessore e linea della schiena. L'inclinazione si misura sulla schiena, che non cambia con la pancia: così la pancia cresce solo in avanti. */
function profile(S,baseD,scale,u){
 const both=U.map((t,i)=>S.pf?.[i]!=null&&S.pb?.[i]!=null),n=both.filter(Boolean).length;if(n<4)return null;
 const d=even(fill(sane(U.map((t,i)=>both[i]?S.pf[i]-S.pb[i]:null),baseD,.22),baseD,scale),baseD),z0=curve(ZT,ZC.map(v=>v*u)),b0=U.map((t,i)=>z0(t)-baseD[i]/2),q=U.map((t,i)=>S.pb?.[i]!=null?S.pb[i]-b0[i]:null);
 const K=U.map((t,i)=>i).filter(i=>q[i]!==null),mt=mean(K.map(i=>U[i])),mq=mean(K.map(i=>q[i])),vt=K.reduce((s,i)=>s+(U[i]-mt)**2,0),b=vt?K.reduce((s,i)=>s+(U[i]-mt)*(q[i]-mq),0)/vt:0,res=curve([U[K[0]]-.12,...K.map(i=>U[i]),U[K.at(-1)]+.18],[0,...K.map(i=>clamp(q[i]-mq-b*(U[i]-mt),-4*u,4*u)),0]);
 const e=soft(U.map(res),3);return {d,back:b0.map((v,i)=>v+e[i])};}
/** Quanto il metro in vita può cambiare la scala di una foto a corpo intero. */
const SCALE=1.02;
/** Misure complete di un controllo. waist è la circonferenza già tarata: la figura non può contraddire il numero mostrato. */
export function build({sex,height:H,weight,m={},shape=null,waist=null,joints=null}){
 const B=BASE[sex==='f'?'f':'m'],s=Math.sqrt(clamp(weight/(H/100)**2,15,50)/(sex==='f'?22:23.5)),at=l=>l.map(x=>x*H),S=shape||{},WU=U.indexOf(.78);
 const one=(list,i,v)=>list||(v!=null?Object.assign(Array(4).fill(null),{[i]:v}):null),dense=l=>{const c=curve(T,at(l));return U.map(c);},bw=dense(B.w),bd=dense(B.d);
 // Foto in contrasto col metro (abiti larghi): le larghezze lette non valgono. A mezzo busto valgono le forme, non la scala.
 const trusted=!!shape&&(m.half||m.waistWidth!=null||waist==null),near=(l,i)=>{const t=U[i],j=T.findIndex(x=>Math.abs(x-t)<=.031);return j<0?null:l[j]??null;};
 const wIn=U.map((t,i)=>trusted?S.u?.[i]??(S.w?near(S.w,i):null):null),dIn=U.map((t,i)=>trusted&&S.d?near(S.d,i):null);
 if(m.waistWidth!=null)wIn[WU]=m.waistWidth;if(m.waistDepth!=null)dIn[WU]=m.waistDepth;if(m.hipWidth!=null&&wIn[U.indexOf(1.08)]===null)wIn[U.indexOf(1.08)]=m.hipWidth;
 let uw=even(fill(sane(wIn,bw),bw,s),bw);const pr=trusted?profile(S,bd,s,H/178):null;let ud=pr?pr.d:even(fill(dIn,bd,dIn.some(x=>x!=null)?s:uw[WU]/bw[WU]),bd);
 /* A mezzo busto i centimetri della foto sono approssimati: la vita col metro dà la scala a tutto ciò che la foto ha letto, braccia comprese. */const pw=S.u?.[WU]??(S.w?near(S.w,WU):null),pd=S.pf?.[WU]!=null&&S.pb?.[WU]!=null?S.pf[WU]-S.pb[WU]:S.d?near(S.d,WU):null,kh=m.half&&waist&&pw?clamp(waist/ellipse(pw,pd??pw*bd[WU]/bw[WU]),.75,1.35):1;
 if(waist){const k=waist/ellipse(uw[WU],ud[WU]),[lo,hi]=m.half?[.6,1.6]:[.8,1.25];if(k>lo&&k<hi){/* A corpo intero la scala c'è già: il metro la ritocca appena, il resto riguarda solo il punto vita. */const g=m.half?k:clamp(k,1/SCALE,SCALE),z=(x,i)=>x*g*(1+(k/g-1)*Math.exp(-(((U[i]-U[WU])/.17)**2)/2));uw=uw.map(z);ud=ud.map(z);}
  else{const z=waist/ellipse(bw[WU],bd[WU]),g=curve(T,[.55,.6,.7,.85,.95,1,.9,.75,.7,.65]);uw=bw.map((x,i)=>x*(1+(z-1)*g(U[i])));ud=bd.map((x,i)=>x*(1+(z-1)*g(U[i])));const q=waist/ellipse(uw[WU],ud[WU]);uw=uw.map(x=>x*q);ud=ud.map(x=>x*q);}}
 const w=T.map(curve(U,uw)),d=T.map(curve(U,ud));
 // Arti: una forma sola, letta su entrambi i lati, più la differenza vera tra destra e sinistra.
 // Braccio e avambraccio si leggono insieme: se ne è letto uno solo, l'altro lo segue a metà strada verso la corporatura, senza gradini al gomito.
 const limb=(k,bases,i,key)=>{const b=at(bases.flat()),n=b.length,cut=bases[0].length,side=q=>{const l=k.flatMap((x,j)=>S[x+q]?sane(S[x+q],at(bases[j])):Array(bases[j].length).fill(null)).map(v=>v==null?null:v*kh);if(m[key+q]!=null)l[i]=m[key+q];return l.map((v,j)=>v==null?null:clamp(v/b[j],s*.75,s*1.35));},L=side('L'),R=side('R'),both=L.map((v,j)=>v!==null&&R[j]!==null?v/R[j]:null).filter(x=>x!==null),g=both.length?clamp(mean(both),.87,1.15):1;
  const r=L.map((v,j)=>{const q=[v,R[j]].filter(x=>x!==null);return q.length?mean(q):null;}),K=r.map((v,j)=>v===null?null:j).filter(j=>j!==null),full=K.length?r.map((v,j)=>{if(v!==null)return v;const a=K.filter(x=>x<j).at(-1),c=K.find(x=>x>j);if(a!==undefined&&c!==undefined)return r[a]+(r[c]-r[a])*(j-a)/(c-a);const e=a??c;return s+(r[e]-s)*Math.max(.5,1-Math.abs(j-e)*.15);}):b.map(()=>s),f=soft(full,3).map((q,j)=>q*b[j]),out=z=>{const v=f.map(x=>x*z);return k.length>1?[v.slice(0,cut),v.slice(cut)]:[v];},l=out(2*g/(1+g)),d=out(2/(1+g));return k.map((_,j)=>({L:l[j],R:d[j]}));};
 const [upper,fore]=limb(['upper','fore'],[B.upper,B.fore],1,'arm'),[thigh]=limb(['thigh'],[B.thigh],1,'thigh'),[calf]=limb(['calf'],[B.calf],1,'calf');
 const ok=l=>U.map((t,i)=>trusted&&l?.[i]!=null);return {H,sex,w,d,uw,ud,uz:pr?pr.back.map((v,i)=>v+ud[i]/2):null,seen:{w:ok(S.u),f:ok(S.pf),b:ok(S.pb),...Object.fromEntries(['thigh','calf','upper','fore'].flatMap(k=>['L','R'].map(q=>[k+q,(S[k+q]||[]).map(v=>v!=null)])))},shoulders:clamp(m.shoulders??(m.taper?m.taper*uw[WU]:null)??B.sh*H*(1+(s-1)*.5),w[0]*1.12,w[0]*1.75),y:joints||S.y||Y,thigh,calf,upper,fore,kh};
}
const PI=Math.PI,near2=t=>U.reduce((b,x,i)=>Math.abs(x-t)<Math.abs(U[b]-t)?i:b,0),I={chest:near2(.36),belly:near2(.72),waist:near2(.78),hips:near2(1.08)},zone=(a,b)=>U.map((t,i)=>i).filter(i=>U[i]>=a&&U[i]<=b);
/** Un torace e un bacino veri non sono ellissi: a pari larghezza e profondità il metro segna circa il 5% in più (misurato su corpi 3D). */
const GIRTH={chest:1.055,hips:1.05};
/** Porta la figura sulle misure prese col metro o corrette a mano: ogni valore sposta la sua zona, sfumando in quelle vicine. Il dorso resta fermo.
 *  G: shoulders, chest (larghezze), chestD, bellyD (profondità), arm, thigh, calf (larghezze), neckT, chestT, hipsT, armT, thighT, calfT (circonferenze). */
export function adapt(f,G){G=Object.fromEntries(Object.entries(G).filter(([,v])=>v>0));if(!Object.keys(G).length)return f;
 let uw=[...f.uw],ud=[...f.ud];const W0=ellipse(uw[I.waist],ud[I.waist]),back=f.uz?f.uz.map((z,i)=>z-ud[i]/2):null,bump=(a,c,s,k)=>a.map((v,i)=>v*(1+(k-1)*Math.exp(-(((U[i]-c)/s)**2)/2))),mid=(a,b)=>median(zone(a,b).map(i=>ud[i])),seen={...f.seen},mark=(l,a,b)=>{seen[l]=seen[l].map((v,i)=>v||U[i]>=a&&U[i]<=b);};
 // Più giri: le zone si toccano, e ognuna deve arrivare al suo valore.
 for(let n=0;n<12;n++){
  if(G.chest)uw=bump(uw,.36,.15,G.chest/uw[I.chest]);if(G.chestD)ud=bump(ud,.33,.13,G.chestD/mid(.24,.42));
  if(G.chestT){const k=G.chestT/GIRTH.chest/ellipse(uw[I.chest],ud[I.chest]);uw=bump(uw,.36,.15,k);ud=bump(ud,.36,.15,k);}
  if(G.hipsT){const k=G.hipsT/GIRTH.hips/ellipse(uw[I.hips],ud[I.hips]);uw=bump(uw,1.08,.13,k);ud=bump(ud,1.08,.13,k);}
  if(G.bellyD)ud=bump(ud,.72,.12,G.bellyD/mid(.6,.84));
  // La vita resta quella mostrata: con la pancia corretta cambia la larghezza, altrimenti tutte e due.
  const k=W0/ellipse(uw[I.waist],ud[I.waist]);if(G.bellyD)uw=bump(uw,.78,.13,clamp(1+(k-1)*1.6,.8,1.25));else{uw=bump(uw,.78,.1,k);ud=bump(ud,.78,.1,k);}}
 if(G.chest||G.chestT)mark('w',.3,.42);if(G.hipsT)mark('w',1,1.12);if(back&&(G.chestD||G.chestT))for(const q of ['f','b'])mark(q,.24,.42);if(back&&G.bellyD)for(const q of ['f','b'])mark(q,.6,.84);
 const o={...f,uw,ud,uz:back?back.map((b,i)=>b+ud[i]/2):null,w:T.map(curve(U,uw)),d:T.map(curve(U,ud)),seen};
 if(G.shoulders)o.shoulders=G.shoulders;if(G.neckT)o.neck=G.neckT/(PI*1.01);
 const scale=(l,k)=>({L:l.L.map(v=>v*k),R:l.R.map(v=>v*k)}),limb=(name,w,t,form)=>{const to=t?t/(PI*form):w;if(!to)return 1;const k=to/mean([o[name].L[1],o[name].R[1]]);o[name]=scale(o[name],k);for(const q of ['L','R'])seen[name+q]=o[name][q].map(()=>true);return k;};
 const ka=limb('upper',G.arm,G.armT,1.06);if(ka!==1)o.fore={L:f.fore.L.map((v,i)=>v*(1+(ka-1)*[.8,.55,.35,.2][i])),R:f.fore.R.map((v,i)=>v*(1+(ka-1)*[.8,.55,.35,.2][i]))};
 if(limb('thigh',G.thigh,G.thighT,1.07)!==1)o.free=true;limb('calf',G.calf,G.calfT,1.075);return o;}
// ------------------------------------------------------------ Serie storica
const live=a=>(a||[]).filter(x=>!x.deleted);
/** Sagoma senza gli arti che tidy ha scartato. */
const trust=x=>{if(!x.shape)return x.shape;const m=tidy(x.m),o={...x.shape};for(const [k,l] of [['arm',['upper','fore']],['thigh',['thigh']],['calf',['calf']]])if((x.m[k+'L']||x.m[k+'R'])&&!m[k+'L']&&!m[k+'R'])for(const n of l){delete o[n+'L'];delete o[n+'R'];}return o;};
/** Un manichino per body check. Lo scheletro è uno solo: le ossa non cambiano, cambia ciò che sta sopra. */
export function evolution({profile:p,measures,photos,today}){
 const by=new Map();for(const x of live(photos).filter(x=>x.date<=today&&x.m).sort((a,b)=>a.id.localeCompare(b.id)))by.set(x.date,{...x,fix:x.fix||{},m:tidy(x.m),shape:trust(x)});const P=[...by.values()];if(!P.length)return [];
 const seen=l=>l?Math.round(l.slice(2,14).filter(v=>v!=null).length/12*100):0;const C=checks({profile:p,measures,photos:P,today}),{factor}=photoFactor(P,live(measures)),ys=P.map(x=>x.shape?.y).filter(Boolean),joints=ys.length?Object.fromEntries(Object.keys(Y).map(k=>[k,median(ys.map(y=>y[k]))])):null;
 /* Circonferenze prese col metro entro dieci giorni dal controllo. */const M=live(measures),tape=(d,k)=>M.filter(m=>m[k]!=null&&m.date<=today&&Math.abs(days(m.date,d))<=10).sort((a,b)=>Math.abs(days(a.date,d))-Math.abs(days(b.date,d)))[0]?.[k]??null;return P.map(x=>{const c=C.find(q=>q.id===x.id),waist=c?.waist??null,weight=c?.weight??p.weight,f0=build({sex:p.sex,height:p.height,weight,m:x.m,shape:x.shape||null,waist,joints}),avg=k=>{const v=[x.m[k+'L'],x.m[k+'R']].filter(q=>q!=null);return v.length?round(mean(v),1):null;};
  const F=x.fix,half=x.m.half&&waist&&f0.kh!==1,T10=Object.fromEntries(['neck','chest','hips','arm','thigh','calf'].map(k=>[k+'T',tape(x.date,k)])),read=k=>{const l=['L','R'].map(q=>x.shape?.[k+q]?.[1]).filter(v=>v!=null);return l.length?round(mean(l)*f0.kh,1):null;},
   f=adapt(f0,{...T10,...F}),V={shoulders:x.m.shoulders??(half&&x.m.taper?round(f0.shoulders,1):null),chest:x.m.waistWidth!=null&&x.shape?.w?.[CHEST]!=null?round(x.shape.w[CHEST]*clamp(factor,1/SCALE,SCALE),1):half&&x.shape?.u?.[I.chest]!=null?round(f0.uw[I.chest],1):null,waist,hips:x.m.hips??null,arm:avg('arm')??(half?read('upper'):null),thigh:avg('thigh'),calf:avg('calf'),...T10,chestD:depth(f0,.24,.42),bellyD:depth(f0,.6,.84),...F},m=fixed({...x,fix:F},f.uw[I.waist]);
  return {id:x.id,date:x.date,kept:x.kept!==false,taped:tape(x.date,'waist')!=null,fig:f,values:V,bf:c?.bf??null,err:c?.err??null,lean:c?.lean??null,fat:c?.fat??null,weight:c?.weight??null,fix:F,sides:x.m,full:!!x.shape,half:!!x.m.half,cover:x.shape?.u||x.shape?.pf?{front:seen(x.shape.u),side:Math.round((seen(x.shape.pf)+seen(x.shape.pb))/2)}:null,parts:proportions({V,m,c,height:p.height,belly:V.bellyD&&V.chestD?V.bellyD/V.chestD*100:null})};});
}
/** Spessore di profilo tra due quote, solo dai punti davvero letti: con petto o pancia coperti non si dà un numero. */
const depth=(f,a,b)=>{if(!f.uz)return null;const v=f.ud.filter((v,i)=>U[i]>=a&&U[i]<=b&&f.seen.f[i]&&f.seen.b[i]);return v.length>1?round(median(v),1):null;};
/** Misure con le correzioni della persona: servono anche al coach, che legge il rapporto spalle/vita. */
export const fixed=(x,waistWidth=x.m?.waistWidth)=>x.fix?.shoulders&&waistWidth?{...x.m,shoulders:x.fix.shoulders,taper:round(x.fix.shoulders/waistWidth,2)}:x.m;
/** Valori ammessi, in cm, e campo del diario per le circonferenze: quelle corrette a mano sono misure col metro a tutti gli effetti. */
export const EDIT={neckT:[20,70,'neck'],shoulders:[25,80],chestT:[50,200,'chest'],chest:[18,70],chestD:[10,60],bellyD:[10,80],waist:[40,200,'waist'],hipsT:[50,200,'hips'],hips:[50,200,'hips'],armT:[15,70,'arm'],arm:[5,25],thighT:[25,110,'thigh'],thigh:[8,40],calfT:[20,70,'calf'],calf:[5,25]};
/** Nome, tipo di misura, errore atteso in cm, strumento. */
export const PARTS={neckT:['Collo','giro',.7,'metro'],shoulders:['Spalle','larghezza',1.5,'foto'],chestT:['Torace','giro',1.5,'metro'],chest:['Torace','larghezza',1.5,'foto'],chestD:['Petto','profondità',1.5,'foto'],bellyD:['Pancia','profondità',1.5,'foto'],waist:['Vita','giro',2,'foto'],hipsT:['Fianchi','giro',1.5,'metro'],hips:['Fianchi','giro',2,'foto'],armT:['Braccio','giro',.7,'metro'],arm:['Braccia','larghezza',.6,'foto'],thighT:['Coscia','giro',1,'metro'],thigh:['Cosce','larghezza',.8,'foto'],calfT:['Polpaccio','giro',.7,'metro'],calf:['Polpacci','larghezza',.6,'foto']};
/** Differenze tra due controlli. dir vale 0 quando la differenza sta dentro l'errore di misura. */
export function delta(a,b){const o={};for(const [k,[label,kind,noise,tool]] of Object.entries(PARTS)){let x=a?.values[k]??null,y=b.values[k]??null;/* Arti: si confronta lo stesso lato, non una media di lati diversi. */if(['arm','thigh','calf'].includes(k)&&a?.sides&&b.sides&&a.fix?.[k]==null&&b.fix?.[k]==null&&['L','R'].some(z=>b.sides[k+z]!=null)){const q=['L','R'].filter(z=>a.sides[k+z]!=null&&b.sides[k+z]!=null);x=q.length?round(mean(q.map(z=>a.sides[k+z])),1):null;if(q.length)y=round(mean(q.map(z=>b.sides[k+z])),1);}const d=x===null||y===null?null:round(y-x,1),real=d!==null&&Math.abs(d)>=noise;o[k]={key:k,label,kind,tool:b.fix?.[k]!=null?'corretto da te':k==='waist'&&b.taped?'metro':tool,from:x,to:y,diff:d,pct:d===null?null:round(d/x*100,1),real,dir:real?Math.sign(d):0};}return o;}
/** Percentuali e proporzioni, con la soglia sotto cui il cambiamento non conta. better: verso favorevole, se c'è. */
export function proportions({V,m,c,height,belly=null}){
 const L=[],add=(key,label,value,unit,noise,text,digits=0,err=null)=>{if(value!=null&&Number.isFinite(value))L.push({key,label,value:round(value,digits+1),unit,noise,text,digits,...(err?{low:Math.round(Math.max(3,value-err)),high:Math.round(Math.min(97,value+err))}:{})});},gap=k=>m[k+'L']&&m[k+'R']?Math.abs(m[k+'L']-m[k+'R'])/mean([m[k+'L'],m[k+'R']])*100:null;
 add('bf','Grasso corporeo',c?.bf,'%',c?20*height/c.waist**2*2:1,'Il valore vero sta con ogni probabilità in questo intervallo. Tra un controllo e l’altro conta di quanto si sposta.',1,c?.err);
 add('lean','Massa magra',c?.bf!=null?100-c.bf:null,'%',c?20*height/c.waist**2*2:1,'Tutto ciò che non è grasso: muscoli, acqua, ossa, organi.',1,c?.err);
 add('taper','Spalle rispetto alla vita',m.taper,'volte',.04,'È la linea a V: sale se crescono le spalle o se scende la vita.',2);
 add('whtr','Vita rispetto all’altezza',V.waist?V.waist/height*100:null,'%',2/height*100,'Sotto il 50% il rischio per la salute è più basso.');
 add('whr','Vita rispetto ai fianchi',V.waist&&(V.hipsT||V.hips)?V.waist/(V.hipsT||V.hips)*100:null,'%',3,'Racconta dove si deposita il grasso.');
 add('belly','Pancia rispetto al petto',belly,'%',6,'Dal profilo: spessore della pancia su quello del petto. Scende quando la pancia cala o il petto cresce.');
 add('arms','Differenza tra le braccia',gap('arm'),'%',8,'Ogni braccio è misurato quando è libero e disteso. Sotto il 10% può essere solo la posa.');add('legs','Differenza tra le cosce',gap('thigh'),'%',8,'Sotto il 10% può essere solo la posa.');return L;
}
/** Pagine senza sagoma completa: la foto è sul telefono ma le misure sono di una versione precedente. */
export const missingShapes=photos=>live(photos).filter(p=>(p.v||1)<READING);
export const span=(a,b)=>{const w=Math.round(days(a.date,b.date)/7);return w<1?'pochi giorni':w===1?'una settimana':w+' settimane';};
// ------------------------------------------------------------ Geometria
/** Curva morbida tra punti di controllo (Hermite monotona: non supera mai i valori misurati). */
export function curve(xs,ys){const n=xs.length,h=[],s=[],m=[];for(let i=0;i<n-1;i++){h.push(xs[i+1]-xs[i]);s.push((ys[i+1]-ys[i])/h[i]);}
 m[0]=s[0];m[n-1]=s[n-2];for(let i=1;i<n-1;i++)m[i]=s[i-1]*s[i]<=0?0:3*(h[i-1]+h[i])/((2*h[i]+h[i-1])/s[i-1]+(h[i]+2*h[i-1])/s[i]);
 return x=>{if(x<=xs[0])return ys[0];if(x>=xs[n-1])return ys[n-1];let i=0;while(x>xs[i+1])i++;const t=(x-xs[i])/h[i],a=t*t,b=a*t;return (2*b-3*a+1)*ys[i]+(b-2*a+t)*h[i]*m[i]+(3*a-2*b)*ys[i+1]+(b-a)*h[i]*m[i+1];};}
const step=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n);
/** Braccia e piedi restano nella stessa posizione in tutti i controlli, altrimenti la sovrapposizione ingannerebbe. */
export const stance=figs=>({arm:Math.max(...figs.map(f=>Math.max(...f.w.slice(3))/2)),sh:median(figs.map(f=>f.shoulders)),hip:median(figs.map(f=>f.w[HIP]))});
const lerp=(a,b,t)=>a+(b-a)*t;
/** Le parti del corpo come pile di sezioni {x,y,z,a,b}: centro, mezza larghezza, mezza profondità. In cm, y verso l'alto, z in avanti.
 *  t è la quota lungo la parte: serve a sapere quali tratti vengono dalle foto. */
export function rings(f,st=stance([f])){
 const {H,y}=f,u=H/178,top=t=>H*(1-t),torso=(y.hp-y.sh)*H,yT=t=>top(y.sh)-t*torso,B0=BASE[f.sex==='f'?'f':'m'],parts=[];
 const dome=(r,dir,h,n=6)=>Array.from({length:n},(_,i)=>{const a=(dir>0?n-i:i+1)/n*Math.PI/2,c=Math.max(.015,Math.cos(a));return {...r,y:r.y+dir*h*Math.sin(a),a:r.a*c,b:r.b*c};});
 const smooth=(R,n)=>{for(const k of ['a','b','z'])soft(R.map(r=>r[k]),n).forEach((v,i)=>R[i][k]=v);return R;},add=(id,rings)=>parts.push({id,rings});
 // Busto: segue le misure fino alle anche, poi si stringe tra le cosce. La pancia cresce in avanti, non sul dorso.
 const neck=f.neck||H*(f.sex==='f'?.058:.067),S=f.shoulders,t0=-Math.max(.3,(y.sh-.118)/(y.hp-y.sh)),NU=U.slice(2,16),nw=f.uw.slice(2,16),nd=f.ud.slice(2,16),ts=[t0,t0*.6,t0*.31,0,.12,...NU,1.06,1.12,1.18],W=curve(ts,[neck,neck*1.1,S*.45,S*.73,Math.max(f.w[0]*1.02,S*.74),...nw,f.w[8]*.88,f.w[8]*.55,f.w[8]*.2]),D=curve(ts,[neck*1.02,neck*1.1,neck*1.3,f.d[0]*.72,f.d[0]*.9,...nd,f.d[8]*.84,f.d[8]*.6,f.d[8]*.34]);
 const zb=curve(ZT,ZC.map(v=>v*u)),zc=curve(ts,[-.4*u,-1.6*u,-2.5*u,-2.7*u,-2.1*u,...(f.uz?f.uz.slice(2,16):NU.map(zb)),-1.2*u,-1.4*u,-1.6*u]),d0=curve([t0,...T,1.3],[0,...B0.d.map(x=>x*H),0]),push=t=>f.uz||t<.3||t>1?0:Math.max(-1.5,D(t)-d0(t))*.32*Math.sin((t-.3)/.7*Math.PI);
 const TR=smooth(step(t0,1.18,72).map(t=>({x:0,y:yT(t),z:zc(t)+push(t),a:W(t)/2,b:D(t)/2,t})),5);add('torso',[...dome(TR[0],1,3.5*u),...TR,...dome(TR.at(-1),-1,torso*.03)]);
 // Testa, senza volto.
 const hh=H*.13,hy=H-hh/2;add('head',step(0,1,26).map(t=>{const a=t*Math.PI,r=Math.max(.015,Math.sin(a))**.88,jaw=t>.55?1-.32*((t-.55)/.45)**1.4:1;return {x:0,y:hy+Math.cos(a)*hh/2,z:(.9+(t>.5?(t-.5)*1.6:0))*u,a:H*.0425*r*jaw,b:H*.053*r*(jaw*.6+.4)};}));
 for(const [k,sx] of [['L',1],['R',-1]]){
  // Braccia: scostate quanto basta a non toccare mai i fianchi.
  const U=f.upper[k],F=f.fore[k],len=torso*1.06,aw=U[0]*1.08,x0=S/2-aw/2,y0=yT(.1),sin=clamp((st.arm+H*.036-(st.sh/2-aw/2))/(len*.98),.1,.42),cos=Math.sqrt(1-sin*sin),as=[0,.12,.28,.4,.5,.58,.7,.84,.95,1.02,1.1,1.2],aW=curve(as,[aw,aw*1.03,U[0],U[1],U[2],F[0],F[1],F[2],F[3],F[3]*1.2,F[3]*1.4,F[3]*1.05]),aD=curve(as,[aw*1.06,aw*1.12,U[0]*1.1,U[1]*1.12,U[2]*1.02,F[0],F[1]*.96,F[2]*.86,F[3]*.76,F[3]*.68,F[3]*.62,F[3]*.45]),az=t=>(-1.8+(t>.45?(t-.45)*7.5:0))*u;
  const AR=smooth(step(0,1.2,44).map(t=>({x:sx*(x0+sin*len*t),y:y0-cos*len*t,z:az(t),a:aW(t)/2,b:aD(t)/2,t})),2);
  add('arm'+k,[...dome(AR[0],1,aw*.52),...AR,...dome(AR.at(-1),-1,2.2*u)]);
  // Gambe: partono dentro il bacino e ne disegnano il fianco; le caviglie stanno sotto le anche.
  const hW=f.w[HIP]/2,/* Una coscia non è più larga di mezzo bacino: oltre, è un pantaloncino. */Q=f.thigh[k].map((v,i)=>Math.min(v,hW*[.97,.92,.88,.82][i]*(f.free?1.12:1))),C=f.calf[k],yh=yT(.58),yb=top(y.hp),yk=top(y.kn),ya=top(y.an),hipD=f.d[HIP],y2=t=>t<0?lerp(yb,yh,-t):t<=1?lerp(yb,yk,t):lerp(yk,ya,t-1);
  const xs=[-1,-.4,0,.14,.3,.45,.65,.85,1,1.1,1.35,1.6,1.85,2],kn=mean([Q[3],C[0]]),lW=curve(xs,[hW*.5,hW*.86,hW*1.0,Math.min(hW*1.0,Q[0]*1.1),...Q,kn*.98,...C,C[3]*1.04]),lD=curve(xs,[hipD*.3,hipD*.72,hipD*.92,mean([hipD*.92,Q[0]*1.2]),Q[0]*1.14,Q[1]*1.14,Q[2]*1.12,Q[3]*1.1,kn*1.1,C[0]*1.12,C[1]*1.15,C[2]*1.14,C[3]*1.2,C[3]*1.35]);
  const cx=curve(xs,[hW*.42,hW*.5,hW-lW(0)/2,hW-lW(.14)/2+.1,...[.3,.45,.65,.85,1].map(t=>Math.max(lerp(hW-lW(.14)/2,st.hip*.27,(t-.14)/.86),lW(t)/2+.35)),...[1.1,1.35,1.6,1.85,2].map(t=>Math.max(st.hip*.27,lW(t)/2+.35))]),cz=curve([-1,0,.5,1,1.4,2],[-1,-1,.1,0,-1.5,-1.7].map(v=>v*u));
  const LR=smooth(step(-1,2,76).map(t=>({x:sx*cx(t),y:y2(t),z:cz(t),a:lW(t)/2,b:lD(t)/2,t})),2),e=LR.at(-1);
  // Il piede è il seguito della caviglia: scende e si allunga in avanti.
  const FT=step(.06,1,14).map(t=>{const g=t*t*(3-2*t),b=lerp(e.b,H*.072,g);return {x:e.x+sx*g*.8,y:lerp(ya,1.1*u,t),z:e.z+(b-e.b)*.66,a:lerp(e.a,H*.027,g),b};});
  add('leg'+k,[...dome(LR[0],1,3*u),...LR,...FT,...dome(FT.at(-1),-1,1.1*u,4)]);
 }
 return {parts,yT,top};
}
/** Quali tratti di un arto sono letti: attorno a ogni quota misurata. */
const near=(t,at,ok)=>at.some((q,i)=>ok?.[i]&&(Math.abs(t-q)<=.07||i&&ok[i-1]&&t<=q&&t>=at[i-1]));
/** Contorni pronti da disegnare. y dall'alto. parts: sagome chiuse; read: tratti che vengono dalle foto; level: estremi di ogni misura. */
export function drawing(f,st=stance([f])){
 const {parts,yT,top}=rings(f,st),H=f.H,P=Object.fromEntries(parts.map(p=>[p.id,p.rings])),Y=r=>H-r.y,shape=(R,c,h)=>[...R.map(r=>[r[c]+r[h],Y(r)]),...[...R].reverse().map(r=>[r[c]-r[h],Y(r)])];
 const lines=(R,c,h,ok)=>{const o=[];for(const s of [1,-1]){let l=[];for(const r of [...R,{}]){if(r.t!==undefined&&ok(r.t,s))l.push([r[c]+s*r[h],Y(r)]);else{if(l.length>1)o.push(l);l=[];}}}return o;},onU=l=>t=>{const i=Math.round((t-U[0])/.06);return t>=U[0]-.03&&t<=U.at(-1)&&!!l[i];};
 const arm=k=>t=>near(t,[.28,.4,.5],f.seen['upper'+k])||near(t,[.58,.7,.84,.95],f.seen['fore'+k]),leg=k=>t=>near(t,[.3,.45,.65,.85],f.seen['thigh'+k])||near(t,[1.1,1.35,1.6,1.85],f.seen['calf'+k]),S=k=>lines(P['arm'+k],'x','a',arm(k)).concat(lines(P['leg'+k],'x','a',leg(k)));
 const hit=(R,y,c,h)=>{const q=R.reduce((m,r)=>Math.abs(r.y-y)<Math.abs(m.y-y)?r:m);return [q[c]-q[h],q[c]+q[h],Y(q)];},armY=P.armL.find(r=>r.t>=.38).y,thY=top(f.y.hp)-(f.y.kn-f.y.hp)*H*.4,caY=top(f.y.kn)-(f.y.an-f.y.kn)*H*.33,body=(t,c='x',h='a')=>hit(P.torso,yT(t),c,h),hip=(c,h)=>{const L=hit(P.legL,yT(1.06),c,h),T=body(1.02,c,h);return c==='x'?[-L[1],L[1],L[2]]:[Math.min(L[0],T[0]),Math.max(L[1],T[1]),L[2]];};
 return {H,front:{parts:['torso','head','armL','armR','legL','legR'].map(k=>shape(P[k],'x','a')),read:[...lines(P.torso,'x','a',onU(f.seen.w)),...S('L'),...S('R')],
   level:{neck:body(-.24),shoulders:[-f.shoulders/2,f.shoulders/2,H-yT(.06)],chest:body(.33),waist:body(.78),hips:hip('x','a'),arm:hit(P.armR,armY,'x','a'),thigh:hit(P.legL,thY,'x','a'),calf:hit(P.legR,caY,'x','a')}},
  side:{parts:['torso','head','legL'].map(k=>shape(P[k],'z','b')),read:f.uz?lines(P.torso,'z','b',(t,s)=>onU(s>0?f.seen.f:f.seen.b)(t)):[],level:{chest:body(.33,'z','b'),belly:body(.72,'z','b'),waist:body(.78,'z','b'),hips:hip('z','b')}}};
}
/** Busto ingrandito: bordi a ogni quota U, in cm dalle ascelle. */
export const bust=f=>{const h=f.H*(f.y.hp-f.y.sh),y=U.map(t=>(t-U[0])*h);return {h:y.at(-1),y,front:[[f.uw.map(v=>-v/2),f.seen.w],[f.uw.map(v=>v/2),f.seen.w]],side:f.uz?[[f.uz.map((z,i)=>z-f.ud[i]/2),f.seen.b],[f.uz.map((z,i)=>z+f.ud[i]/2),f.seen.f]]:null,waist:(.78-U[0])*h};};
/** Figura intermedia tra due controlli, per far scorrere il tempo. */
export function between(a,b,k){if(k<=0||a===b)return a;if(k>=1)return b;const m=(x,y)=>typeof x==='number'&&typeof y==='number'?x+(y-x)*k:Array.isArray(x)&&Array.isArray(y)&&typeof x[0]==='number'?x.map((v,i)=>m(v,y[i])):x&&y&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(y).map(q=>[q,m(x[q],y[q])])):k<.5?x:y;return {...m(a,b),seen:k<.5?a.seen:b.seen};}
