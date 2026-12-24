// Manichino: dalle misure di un body check a una figura tridimensionale, sempre con la stessa topologia,
// così due controlli si possono sovrapporre punto per punto. Solo numeri: nessuna immagine.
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
/** Misure complete di un controllo. waist è la circonferenza già tarata: la figura non può contraddire il numero mostrato. */
export function build({sex,height:H,weight,m={},shape=null,waist=null,joints=null}){
 const B=BASE[sex==='f'?'f':'m'],s=Math.sqrt(clamp(weight/(H/100)**2,15,50)/(sex==='f'?22:23.5)),at=l=>l.map(x=>x*H),S=shape||{},WU=U.indexOf(.78);
 const one=(list,i,v)=>list||(v!=null?Object.assign(Array(4).fill(null),{[i]:v}):null),dense=l=>{const c=curve(T,at(l));return U.map(c);},bw=dense(B.w),bd=dense(B.d);
 // Foto in contrasto col metro (abiti larghi): le larghezze lette non valgono. A mezzo busto valgono le forme, non la scala.
 const trusted=!!shape&&(m.half||m.waistWidth!=null||waist==null),near=(l,i)=>{const t=U[i],j=T.findIndex(x=>Math.abs(x-t)<=.031);return j<0?null:l[j]??null;};
 const wIn=U.map((t,i)=>trusted?S.u?.[i]??(S.w?near(S.w,i):null):null),dIn=U.map((t,i)=>trusted&&S.d?near(S.d,i):null);
 if(m.waistWidth!=null)wIn[WU]=m.waistWidth;if(m.waistDepth!=null)dIn[WU]=m.waistDepth;if(m.hipWidth!=null&&wIn[U.indexOf(1.08)]===null)wIn[U.indexOf(1.08)]=m.hipWidth;
 let uw=even(fill(sane(wIn,bw),bw,s),bw);const pr=trusted?profile(S,bd,s,H/178):null;let ud=pr?pr.d:even(fill(dIn,bd,dIn.some(x=>x!=null)?s:uw[WU]/bw[WU]),bd);
 if(waist){const k=waist/ellipse(uw[WU],ud[WU]),[lo,hi]=m.half?[.6,1.6]:[.85,1.18];if(k>lo&&k<hi){uw=uw.map(x=>x*k);ud=ud.map(x=>x*k);}
  else{const z=waist/ellipse(bw[WU],bd[WU]),g=curve(T,[.55,.6,.7,.85,.95,1,.9,.75,.7,.65]);uw=bw.map((x,i)=>x*(1+(z-1)*g(U[i])));ud=bd.map((x,i)=>x*(1+(z-1)*g(U[i])));const q=waist/ellipse(uw[WU],ud[WU]);uw=uw.map(x=>x*q);ud=ud.map(x=>x*q);}}
 const w=T.map(curve(U,uw)),d=T.map(curve(U,ud));
 // Arti: una forma sola, letta su entrambi i lati, più la differenza vera tra destra e sinistra.
 const limb=(k,base,i,key)=>{const b=at(base),n=b.length,side=q=>{const l=S[k+q]?sane(S[k+q],b):Array(n).fill(null);if(key&&m[key+q]!=null)l[i]=m[key+q];return l.map((v,j)=>v==null?null:v/b[j]);},L=side('L'),R=side('R'),both=L.map((v,j)=>v!==null&&R[j]!==null?v/R[j]:null).filter(x=>x!==null),g=both.length?clamp(mean(both),.87,1.15):1,
  pool=sane(b.map((x,j)=>{const v=[L[j],R[j]].filter(q=>q!==null);return v.length?mean(v)*x:null;}),b),f=even(fill(pool,b,s),b,2);return {L:f.map(x=>x*2*g/(1+g)),R:f.map(x=>x*2/(1+g))};};
 const ok=l=>U.map((t,i)=>trusted&&l?.[i]!=null);return {H,sex,w,d,uw,ud,uz:pr?pr.back.map((v,i)=>v+ud[i]/2):null,seen:{w:ok(S.u),f:ok(S.pf),b:ok(S.pb)},shoulders:clamp(m.shoulders??(m.taper?m.taper*uw[WU]:null)??B.sh*H*(1+(s-1)*.5),w[0]*1.12,w[0]*1.75),y:joints||S.y||Y,thigh:limb('thigh',B.thigh,1,'thigh'),calf:limb('calf',B.calf,1,'calf'),upper:limb('upper',B.upper,1,'arm'),fore:limb('fore',B.fore,1,null)};
}
// ------------------------------------------------------------ Serie storica
const live=a=>(a||[]).filter(x=>!x.deleted);
/** Sagoma senza gli arti che tidy ha scartato. */
const trust=x=>{if(!x.shape)return x.shape;const m=tidy(x.m),o={...x.shape};for(const [k,l] of [['arm',['upper','fore']],['thigh',['thigh']],['calf',['calf']]])if((x.m[k+'L']||x.m[k+'R'])&&!m[k+'L']&&!m[k+'R'])for(const n of l){delete o[n+'L'];delete o[n+'R'];}return o;};
/** Un manichino per body check. Lo scheletro è uno solo: le ossa non cambiano, cambia ciò che sta sopra. */
export function evolution({profile:p,measures,photos,today}){
 const by=new Map();for(const x of live(photos).filter(x=>x.date<=today&&x.m).sort((a,b)=>a.id.localeCompare(b.id)))by.set(x.date,{...x,m:tidy(x.m),shape:trust(x)});const P=[...by.values()];if(!P.length)return [];
 const seen=l=>l?Math.round(l.slice(2,14).filter(v=>v!=null).length/12*100):0;const C=checks({profile:p,measures,photos:P,today}),{factor}=photoFactor(P,live(measures)),ys=P.map(x=>x.shape?.y).filter(Boolean),joints=ys.length?Object.fromEntries(Object.keys(Y).map(k=>[k,median(ys.map(y=>y[k]))])):null;
 return P.map(x=>{const c=C.find(q=>q.id===x.id),waist=c?.waist??null,weight=c?.weight??p.weight,f=build({sex:p.sex,height:p.height,weight,m:x.m,shape:x.shape||null,waist,joints}),avg=k=>{const v=[x.m[k+'L'],x.m[k+'R']].filter(q=>q!=null);return v.length?round(mean(v),1):null;};
  const V={shoulders:x.m.shoulders??null,chest:x.m.waistWidth!=null&&x.shape?.w?.[CHEST]!=null?round(x.shape.w[CHEST]*factor,1):null,waist,hips:x.m.hips??null,arm:avg('arm'),thigh:avg('thigh'),calf:avg('calf')};
  return {id:x.id,date:x.date,fig:f,values:V,bf:c?.bf??null,lean:c?.lean??null,fat:c?.fat??null,weight:c?.weight??null,sides:x.m,full:!!x.shape,half:!!x.m.half,cover:x.shape?.u||x.shape?.pf?{front:seen(x.shape.u),side:Math.round((seen(x.shape.pf)+seen(x.shape.pb))/2)}:null,parts:proportions({V,m:x.m,c,height:p.height,belly:f.uz?belly(f):null})};});
}
/** Sporgenza della pancia rispetto al petto, dal solo profilo: non dipende dalla scala. */
/** Solo dai punti davvero letti: con petto o pancia coperti non si dà un numero. */
const belly=f=>{const mx=(a,b)=>{const v=f.ud.filter((v,i)=>U[i]>=a&&U[i]<=b&&f.seen.f[i]&&f.seen.b[i]);return v.length>1?median(v):null;},p=mx(.6,.84),c=mx(.24,.42);return p&&c?p/c*100:null;};
export const PARTS={shoulders:['Spalle','larghezza',1.5],chest:['Torace','larghezza',1.5],waist:['Vita','giro',2],hips:['Fianchi','giro',2],arm:['Braccia','larghezza',.6],thigh:['Cosce','larghezza',.8],calf:['Polpacci','larghezza',.6]};
/** Differenze tra due controlli. dir vale 0 quando la differenza sta dentro l'errore di misura. */
export function delta(a,b){const o={};for(const [k,[label,kind,noise]] of Object.entries(PARTS)){let x=a?.values[k]??null,y=b.values[k]??null;/* Arti: si confronta lo stesso lato, non una media di lati diversi. */if(['arm','thigh','calf'].includes(k)&&a?.sides&&b.sides){const q=['L','R'].filter(z=>a.sides[k+z]!=null&&b.sides[k+z]!=null);x=q.length?round(mean(q.map(z=>a.sides[k+z])),1):null;if(q.length)y=round(mean(q.map(z=>b.sides[k+z])),1);}const d=x===null||y===null?null:round(y-x,1),real=d!==null&&Math.abs(d)>=noise;o[k]={key:k,label,kind,from:x,to:y,diff:d,pct:d===null?null:round(d/x*100,1),real,dir:real?Math.sign(d):0};}return o;}
/** Percentuali e proporzioni, con la soglia sotto cui il cambiamento non conta. better: verso favorevole, se c'è. */
export function proportions({V,m,c,height,belly=null}){
 const L=[],add=(key,label,value,unit,noise,text,digits=0)=>{if(value!=null&&Number.isFinite(value))L.push({key,label,value:round(value,digits+1),unit,noise,text,digits});},gap=k=>m[k+'L']&&m[k+'R']?Math.abs(m[k+'L']-m[k+'R'])/mean([m[k+'L'],m[k+'R']])*100:null;
 add('bf','Grasso corporeo',c?.bf,'%',c?20*height/c.waist**2*2:1,'Stima da vita e altezza, con un margine di circa 4 punti.',1);
 add('lean','Massa magra',c?.bf!=null?100-c.bf:null,'%',c?20*height/c.waist**2*2:1,'Tutto ciò che non è grasso: muscoli, acqua, ossa, organi.',1);
 add('taper','Spalle rispetto alla vita',m.taper,'volte',.04,'È la linea a V: sale se crescono le spalle o se scende la vita.',2);
 add('whtr','Vita rispetto all’altezza',V.waist?V.waist/height*100:null,'%',2/height*100,'Sotto il 50% il rischio per la salute è più basso.');
 add('whr','Vita rispetto ai fianchi',V.waist&&V.hips?V.waist/V.hips*100:null,'%',3,'Racconta dove si deposita il grasso.');
 add('belly','Pancia rispetto al petto',belly,'%',6,'Dal profilo: spessore della pancia su quello del petto. Scende quando la pancia cala o il petto cresce.');
 add('arms','Differenza tra le braccia',gap('arm'),'%',8,'Ogni braccio è misurato quando è libero e disteso. Sotto il 10% può essere solo la posa.');add('legs','Differenza tra le cosce',gap('thigh'),'%',8,'Sotto il 10% può essere solo la posa.');return L;
}
/** Pagine senza sagoma completa: la foto è sul telefono ma le misure sono di una versione precedente. */
export const missingShapes=photos=>live(photos).filter(p=>(p.v||1)<READING);
export const span=(a,b)=>{const w=Math.round(days(a.date,b.date)/7);return w<1?'pochi giorni':w===1?'una settimana':w+' settimane';};
// ------------------------------------------------------------ Geometria
const SEG={torso:44,arm:22,leg:28,head:26};
/** Curva morbida tra punti di controllo (Hermite monotona: non supera mai i valori misurati). */
export function curve(xs,ys){const n=xs.length,h=[],s=[],m=[];for(let i=0;i<n-1;i++){h.push(xs[i+1]-xs[i]);s.push((ys[i+1]-ys[i])/h[i]);}
 m[0]=s[0];m[n-1]=s[n-2];for(let i=1;i<n-1;i++)m[i]=s[i-1]*s[i]<=0?0:3*(h[i-1]+h[i])/((2*h[i]+h[i-1])/s[i-1]+(h[i]+2*h[i-1])/s[i]);
 return x=>{if(x<=xs[0])return ys[0];if(x>=xs[n-1])return ys[n-1];let i=0;while(x>xs[i+1])i++;const t=(x-xs[i])/h[i],a=t*t,b=a*t;return (2*b-3*a+1)*ys[i]+(b-2*a+t)*h[i]*m[i]+(3*a-2*b)*ys[i+1]+(b-a)*h[i]*m[i+1];};}
const step=(a,b,n)=>Array.from({length:n+1},(_,i)=>a+(b-a)*i/n),R=Object.keys(PARTS),at=(k,v=1)=>{const o=Array(R.length).fill(0);if(k)o[R.indexOf(k)]=v;return o;},blend=(x,l)=>{if(x<=l[0][0])return at(l[0][1]);for(let i=1;i<l.length;i++)if(x<=l[i][0]){const t=(x-l[i-1][0])/(l[i][0]-l[i-1][0]),e=t*t*(3-2*t),a=at(l[i-1][1]),b=at(l[i][1]);return a.map((v,j)=>v*(1-e)+b[j]*e);}return at(l.at(-1)[1]);};
/** Braccia e piedi restano nella stessa posizione in tutti i controlli, altrimenti la sovrapposizione ingannerebbe. */
export const stance=figs=>({arm:Math.max(...figs.map(f=>Math.max(...f.w.slice(3))/2)),sh:median(figs.map(f=>f.shoulders)),hip:median(figs.map(f=>f.w[HIP]))});
const lerp=(a,b,t)=>a+(b-a)*t;
/** → {pos,nor,idx,wt,marks}. Unità: cm, y verso l'alto, z verso chi guarda.
 *  Ogni parte è una pila di ellissi; dove due parti si toccano la superficie viene raccordata, come se fosse un corpo solo. */
export function mesh(f,st=stance([f])){
 const {H,y}=f,u=H/178,top=t=>H*(1-t),torso=(y.hp-y.sh)*H,yT=t=>top(y.sh)-t*torso,none=at(null),B0=BASE[f.sex==='f'?'f':'m'],parts=[];
 const dome=(r,dir,h,n=6)=>Array.from({length:n},(_,i)=>{const a=(dir>0?n-i:i+1)/n*Math.PI/2,c=Math.max(.015,Math.cos(a));return {...r,y:r.y+dir*h*Math.sin(a),a:r.a*c,b:r.b*c};});
 const smooth=(R,n)=>{for(const k of ['a','b','z'])soft(R.map(r=>r[k]),n).forEach((v,i)=>R[i][k]=v);return R;},add=(id,seg,rings,k,mates)=>parts.push({id,seg,rings,k,mates});
 // Busto: segue le misure fino alle anche, poi si stringe tra le cosce. La pancia cresce in avanti, non sul dorso.
 const neck=H*(f.sex==='f'?.058:.067),S=f.shoulders,t0=-Math.max(.3,(y.sh-.118)/(y.hp-y.sh)),NU=U.slice(2,16),nw=f.uw.slice(2,16),nd=f.ud.slice(2,16),ts=[t0,t0*.6,t0*.31,0,.12,...NU,1.06,1.12,1.18],W=curve(ts,[neck,neck*1.1,S*.45,S*.73,Math.max(f.w[0]*1.02,S*.74),...nw,f.w[8]*.88,f.w[8]*.55,f.w[8]*.2]),D=curve(ts,[neck*1.02,neck*1.1,neck*1.3,f.d[0]*.72,f.d[0]*.9,...nd,f.d[8]*.84,f.d[8]*.6,f.d[8]*.34]);
 const zb=curve(ZT,ZC.map(v=>v*u)),zc=curve(ts,[-.4*u,-1.6*u,-2.5*u,-2.7*u,-2.1*u,...(f.uz?f.uz.slice(2,16):NU.map(zb)),-1.2*u,-1.4*u,-1.6*u]),d0=curve([t0,...T,1.3],[0,...B0.d.map(x=>x*H),0]),push=t=>f.uz||t<.3||t>1?0:Math.max(-1.5,D(t)-d0(t))*.32*Math.sin((t-.3)/.7*Math.PI);
 const zone=t=>blend(t,[[-.12,null],[.02,'shoulders'],[.12,'shoulders'],[.34,'chest'],[.48,'chest'],[.7,'waist'],[.84,'waist'],[1.02,'hips'],[1.3,'hips']]);
 const TR=smooth(step(t0,1.18,72).map(t=>({x:0,y:yT(t),z:zc(t)+push(t),a:W(t)/2,b:D(t)/2,w:zone(t)})),5);add('torso',SEG.torso,[...dome(TR[0],1,3.5*u),...TR,...dome(TR.at(-1),-1,torso*.03)],5*u,['head','armL','armR','legL','legR']);
 // Testa, senza volto.
 const hh=H*.13,hy=H-hh/2;add('head',SEG.head,step(0,1,26).map(t=>{const a=t*Math.PI,r=Math.max(.015,Math.sin(a))**.88,jaw=t>.55?1-.32*((t-.55)/.45)**1.4:1;return {x:0,y:hy+Math.cos(a)*hh/2,z:(.9+(t>.5?(t-.5)*1.6:0))*u,a:H*.0425*r*jaw,b:H*.053*r*(jaw*.6+.4),w:none};}),2.5*u,['torso']);
 for(const [k,sx] of [['L',1],['R',-1]]){
  // Braccia: scostate quanto basta a non toccare mai i fianchi.
  const U=f.upper[k],F=f.fore[k],len=torso*1.06,aw=U[0]*1.08,x0=S/2-aw/2,y0=yT(.1),sin=clamp((st.arm+H*.036-(st.sh/2-aw/2))/(len*.98),.1,.42),cos=Math.sqrt(1-sin*sin),as=[0,.12,.28,.4,.5,.58,.7,.84,.95,1.02,1.1,1.2],aW=curve(as,[aw,aw*1.03,U[0],U[1],U[2],F[0],F[1],F[2],F[3],F[3]*1.2,F[3]*1.4,F[3]*1.05]),aD=curve(as,[aw*1.06,aw*1.12,U[0]*1.1,U[1]*1.12,U[2]*1.02,F[0],F[1]*.96,F[2]*.86,F[3]*.76,F[3]*.68,F[3]*.62,F[3]*.45]),az=t=>(-1.8+(t>.45?(t-.45)*7.5:0))*u;
  const AR=smooth(step(0,1.2,44).map(t=>({x:sx*(x0+sin*len*t),y:y0-cos*len*t,z:az(t),a:aW(t)/2,b:aD(t)/2,w:blend(t,[[0,'shoulders'],[.1,'shoulders'],[.22,'arm'],[.42,'arm'],[.54,null],[1.2,null]])})),2);
  add('arm'+k,SEG.arm,[...dome(AR[0],1,aw*.52),...AR,...dome(AR.at(-1),-1,2.2*u)],4.5*u,['torso']);
  // Gambe: partono dentro il bacino e ne disegnano il fianco; le caviglie stanno sotto le anche.
  const hW=f.w[HIP]/2,/* Una coscia non è più larga di mezzo bacino: oltre, è un pantaloncino. */Q=f.thigh[k].map((v,i)=>Math.min(v,hW*[.97,.92,.88,.82][i])),C=f.calf[k],yh=yT(.58),yb=top(y.hp),yk=top(y.kn),ya=top(y.an),hipD=f.d[HIP],y2=t=>t<0?lerp(yb,yh,-t):t<=1?lerp(yb,yk,t):lerp(yk,ya,t-1);
  const xs=[-1,-.4,0,.14,.3,.45,.65,.85,1,1.1,1.35,1.6,1.85,2],kn=mean([Q[3],C[0]]),lW=curve(xs,[hW*.5,hW*.86,hW*1.0,Math.min(hW*1.0,Q[0]*1.1),...Q,kn*.98,...C,C[3]*1.04]),lD=curve(xs,[hipD*.3,hipD*.72,hipD*.92,mean([hipD*.92,Q[0]*1.2]),Q[0]*1.14,Q[1]*1.14,Q[2]*1.12,Q[3]*1.1,kn*1.1,C[0]*1.12,C[1]*1.15,C[2]*1.14,C[3]*1.2,C[3]*1.35]);
  const cx=curve(xs,[hW*.42,hW*.5,hW-lW(0)/2,hW-lW(.14)/2+.1,...[.3,.45,.65,.85,1].map(t=>Math.max(lerp(hW-lW(.14)/2,st.hip*.27,(t-.14)/.86),lW(t)/2+.35)),...[1.1,1.35,1.6,1.85,2].map(t=>Math.max(st.hip*.27,lW(t)/2+.35))]),cz=curve([-1,0,.5,1,1.4,2],[-1,-1,.1,0,-1.5,-1.7].map(v=>v*u));
  const LR=smooth(step(-1,2,76).map(t=>({x:sx*cx(t),y:y2(t),z:cz(t),a:lW(t)/2,b:lD(t)/2,w:blend(t,[[-.2,'hips'],[.08,'hips'],[.26,'thigh'],[.8,'thigh'],[1,null],[1.12,'calf'],[1.6,'calf'],[1.85,null]])})),2),e=LR.at(-1);
  // Il piede è il seguito della caviglia: scende e si allunga in avanti.
  const FT=step(.06,1,14).map(t=>{const g=t*t*(3-2*t),b=lerp(e.b,H*.072,g);return {x:e.x+sx*g*.8,y:lerp(ya,1.1*u,t),z:e.z+(b-e.b)*.66,a:lerp(e.a,H*.027,g),b,w:none};});
  add('leg'+k,SEG.leg,[...dome(LR[0],1,3*u),...LR,...FT,...dome(FT.at(-1),-1,1.1*u,4)],4*u,['torso',k==='L'?'legR':'legL']);
 }
 // --- Vertici, poi raccordo con le parti vicine
 const pos=[],nor=[],idx=[],wt=[],by=Object.fromEntries(parts.map(p=>[p.id,p]));
 const near=(p,Y0)=>{const R=p.rings;if(Y0>R[0].y||Y0<R.at(-1).y)return null;let a=0,b=R.length-1;while(b-a>1){const m=(a+b)>>1;R[m].y>=Y0?a=m:b=m;}const A=R[a],B=R[b],t=A.y===B.y?0:(A.y-Y0)/(A.y-B.y);return {x:lerp(A.x,B.x,t),z:lerp(A.z,B.z,t),a:lerp(A.a,B.a,t),b:lerp(A.b,B.b,t)};};
 for(const p of parts){const {rings:R,seg}=p,o=pos.length/3,P=[];for(const r of R)for(let j=0;j<seg;j++){const a=j/seg*2*Math.PI;P.push([r.x+r.a*Math.cos(a),r.y,r.z+r.b*Math.sin(a)]);}
  for(let i=0;i<R.length;i++)for(let j=0;j<seg;j++){const q=P[i*seg+j],a=P[i*seg+(j+1)%seg],b=P[i*seg+(j+seg-1)%seg],g=P[Math.min(R.length-1,i+1)*seg+j],h=P[Math.max(0,i-1)*seg+j],A=[a[0]-b[0],a[1]-b[1],a[2]-b[2]],B=[g[0]-h[0],g[1]-h[1],g[2]-h[2]];
   let N=[A[2]*B[1]-A[1]*B[2],A[0]*B[2]-A[2]*B[0],A[1]*B[0]-A[0]*B[1]],l=Math.hypot(...N);N=l>1e-7?N.map(v=>v/l):[0,i?-1:1,0];if(l>1e-7&&N[0]*(q[0]-R[i].x)+N[2]*(q[2]-R[i].z)<0)N=N.map(v=>-v);
   let v=q,n=N;for(const m of p.mates){const e=near(by[m],q[1]);if(!e||e.a<.3)continue;const dx=(q[0]-e.x)/e.a,dz=(q[2]-e.z)/e.b,rho=Math.hypot(dx,dz)||1e-6,dist=(rho-1)*Math.min(e.a,e.b),c=clamp((p.k-Math.max(0,dist))/p.k,0,1);if(!c||dist>p.k)continue;
    const G=[dx/e.a,0,dz/e.b],gl=Math.hypot(...G)||1,z=c*c;v=v.map((x,ax)=>x+N[ax]*z*p.k*.22);n=n.map((x,ax)=>x*(1-z*.5)+G[ax]/gl*z*.5);}
   l=Math.hypot(...n)||1;pos.push(...v);nor.push(...n.map(x=>x/l));wt.push(R[i].w);}
  for(let i=0;i<R.length-1;i++)for(let j=0;j<seg;j++){const a=o+i*seg+j,b=o+i*seg+(j+1)%seg;idx.push(a,a+seg,b,b,a+seg,b+seg);}}
 const mk={shoulders:[S/2,yT(.06)],chest:[W(.35)/2,yT(.35)],waist:[W(.78)/2,yT(.78)],hips:[f.w[HIP]/2,yT(1.1)],arm:[S/2+2,yT(.45)],thigh:[f.w[HIP]/2-1,top(y.hp)-(y.kn-y.hp)*H*.45],calf:[st.hip*.27+f.calf.L[1]/2,top(y.kn)-(y.an-y.kn)*H*.35]};
 return {pos:new Float32Array(pos),nor:new Float32Array(nor),idx:new Uint16Array(idx),wt,marks:mk,count:pos.length/3};
}
/** Colore di ogni punto: positivo dove è cresciuto, negativo dove si è ridotto, zero dentro l'errore. */
export const tint=(wt,d)=>{const v=R.map(k=>d[k]?.dir||0);return Float32Array.from(wt,w=>w.reduce((t,x,i)=>t+x*v[i],0));};
