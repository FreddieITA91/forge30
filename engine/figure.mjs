// Manichino: dalle misure di un body check a una figura tridimensionale, sempre con la stessa topologia,
// così due controlli si possono sovrapporre punto per punto. Solo numeri: nessuna immagine.
import {clamp,mean,median,round,days} from './util.mjs';
import {ellipse,photoFactor,T} from './photo.mjs';
import {checks} from './composition.mjs';
// Livelli del busto (T): 0 = linea delle spalle, 1 = anche.
const WAIST=T.indexOf(.78),HIP=T.indexOf(1.1),CHEST=T.indexOf(.35);
// Proporzioni di partenza, in frazioni della statura: servono solo dove la foto non ha potuto misurare.
const BASE={
 m:{sh:.262,w:[.188,.184,.177,.17,.165,.166,.177,.189,.193,.188],d:[.134,.135,.13,.125,.121,.123,.128,.135,.137,.126],thigh:[.096,.088,.077,.066],calf:[.059,.063,.05,.037],upper:[.06,.056,.049],fore:[.05,.046,.036,.031]},
 f:{sh:.24,w:[.166,.161,.153,.146,.144,.154,.176,.194,.203,.199],d:[.133,.134,.124,.115,.111,.117,.127,.138,.142,.13],thigh:[.104,.093,.079,.065],calf:[.058,.062,.049,.035],upper:[.053,.049,.043],fore:[.044,.041,.032,.028]}};
const Y={sh:.183,hp:.478,kn:.715,an:.95};
const LISTS=['w','d','thighL','thighR','calfL','calfR','upperL','upperR','foreL','foreR'];
/** Mediana, punto per punto, di più scatti. */
export function mergeShapes(list){const L=list.filter(Boolean);if(!L.length)return null;const o={};
 for(const k of LISTS)if(L.some(s=>s[k])){const n=Math.max(...L.map(s=>s[k]?.length||0));o[k]=Array.from({length:n},(_,i)=>{const v=L.map(s=>s[k]?.[i]).filter(x=>x!=null);return v.length*2>L.length?round(median(v),1):null;});}
 const y=L.map(s=>s.y).filter(Boolean);if(y.length)o.y=Object.fromEntries(Object.keys(Y).map(k=>[k,round(median(y.map(q=>q[k])),4)]));return o;}
/** Di fronte le larghezze, di lato le profondità. */
export const joinShapes=(front,side)=>front?{...front,...(side?.d?{d:side.d}:{})}:null;
/** Riempie i vuoti: rapporto con la figura di partenza, interpolato tra i livelli misurati. */
export function fill(values,base,scale){const r=base.map((b,i)=>values?.[i]!=null?clamp(values[i]/b,scale*.6,scale*1.6):null);if(r.every(x=>x===null))return base.map(b=>b*scale);
 return base.map((b,i)=>{if(r[i]!==null)return b*r[i];let a=i,c=i;while(a>=0&&r[a]===null)a--;while(c<r.length&&r[c]===null)c++;return b*(a<0?r[c]:c>=r.length?r[a]:r[a]+(r[c]-r[a])*(i-a)/(c-a));});}
/** Misure complete di un controllo. waist è la circonferenza già tarata: la figura non può contraddire il numero mostrato. */
export function build({sex,height:H,weight,m={},shape=null,waist=null,joints=null}){
 const B=BASE[sex==='f'?'f':'m'],s=Math.sqrt(clamp(weight/(H/100)**2,15,50)/(sex==='f'?22:23.5)),at=l=>l.map(x=>x*H),S=shape||{};
 const one=(list,i,v)=>list||(v!=null?Object.assign(Array(4).fill(null),{[i]:v}):null);
 const wIn=S.w?[...S.w]:Array(T.length).fill(null),dIn=S.d?[...S.d]:Array(T.length).fill(null);
 if(m.waistWidth!=null)wIn[WAIST]=m.waistWidth;else if(waist!=null&&shape)wIn.fill(null);
 if(m.waistDepth!=null)dIn[WAIST]=m.waistDepth;else if(waist!=null&&shape)dIn.fill(null);if(m.hipWidth!=null&&wIn[HIP]===null)wIn[HIP]=m.hipWidth;
 let w=fill(wIn,at(B.w),s),d=fill(dIn,at(B.d),dIn.some(x=>x!=null)?s:w[WAIST]/at(B.w)[WAIST]);
 if(waist){const k=waist/ellipse(w[WAIST],d[WAIST]);if(k>.85&&k<1.18){w=w.map(x=>x*k);d=d.map(x=>x*k);}
  else{const z=waist/ellipse(at(B.w)[WAIST],at(B.d)[WAIST]);w=at(B.w).map((x,i)=>x*(1+(z-1)*[.55,.6,.7,.85,.95,1,.9,.75,.7,.65][i]));d=at(B.d).map((x,i)=>x*(1+(z-1)*[.55,.6,.7,.85,.95,1,.9,.75,.7,.65][i]));const q=waist/ellipse(w[WAIST],d[WAIST]);w=w.map(x=>x*q);d=d.map(x=>x*q);}}
 const limb=(k,base,i,key)=>{const L=one(S[k+'L'],i,key&&m[key+'L']),R=one(S[k+'R'],i,key&&m[key+'R']);return {L:fill(L||R,at(base),s),R:fill(R||L,at(base),s)};};
 const limb3=(k,base,i,key)=>{const a=v=>v!=null?Object.assign(Array(3).fill(null),{[i]:v}):null,L=S[k+'L']||a(m[key+'L']),R=S[k+'R']||a(m[key+'R']);return {L:fill(L||R,at(base),s),R:fill(R||L,at(base),s)};};
 return {H,sex,w,d,shoulders:clamp(m.shoulders??B.sh*H*(1+(s-1)*.5),w[0]*1.12,w[0]*1.75),y:joints||S.y||Y,thigh:limb('thigh',B.thigh,1,'thigh'),calf:limb('calf',B.calf,1,'calf'),upper:limb3('upper',B.upper,1,'arm'),fore:limb('fore',B.fore,1,null)};
}
// ------------------------------------------------------------ Serie storica
const live=a=>(a||[]).filter(x=>!x.deleted);
/** Un manichino per body check. Lo scheletro è uno solo: le ossa non cambiano, cambia ciò che sta sopra. */
export function evolution({profile:p,measures,photos,today}){
 const by=new Map();for(const x of live(photos).filter(x=>x.date<=today&&x.m).sort((a,b)=>a.id.localeCompare(b.id)))by.set(x.date,x);const P=[...by.values()];if(!P.length)return [];
 const C=checks({profile:p,measures,photos:P,today}),{factor}=photoFactor(P,live(measures)),ys=P.map(x=>x.shape?.y).filter(Boolean),joints=ys.length?Object.fromEntries(Object.keys(Y).map(k=>[k,median(ys.map(y=>y[k]))])):null;
 return P.map(x=>{const c=C.find(q=>q.id===x.id),waist=c?.waist??null,weight=c?.weight??p.weight,f=build({sex:p.sex,height:p.height,weight,m:x.m,shape:x.shape||null,waist,joints}),avg=k=>{const v=[x.m[k+'L'],x.m[k+'R']].filter(q=>q!=null);return v.length?round(mean(v),1):null;};
  const V={shoulders:x.m.shoulders??null,chest:x.m.waistWidth!=null&&x.shape?.w?.[CHEST]!=null?round(x.shape.w[CHEST]*factor,1):null,waist,hips:x.m.hips??null,arm:avg('arm'),thigh:avg('thigh'),calf:avg('calf')};
  return {id:x.id,date:x.date,fig:f,values:V,bf:c?.bf??null,lean:c?.lean??null,fat:c?.fat??null,weight:c?.weight??null,full:!!x.shape,parts:proportions({V,m:x.m,c,height:p.height})};});
}
export const PARTS={shoulders:['Spalle','larghezza',1.5],chest:['Torace','larghezza',1.5],waist:['Vita','giro',2],hips:['Fianchi','giro',2],arm:['Braccia','larghezza',.6],thigh:['Cosce','larghezza',.8],calf:['Polpacci','larghezza',.6]};
/** Differenze tra due controlli. dir vale 0 quando la differenza sta dentro l'errore di misura. */
export function delta(a,b){const o={};for(const [k,[label,kind,noise]] of Object.entries(PARTS)){const x=a?.values[k]??null,y=b.values[k]??null,d=x===null||y===null?null:round(y-x,1),real=d!==null&&Math.abs(d)>=noise;o[k]={key:k,label,kind,from:x,to:y,diff:d,pct:d===null?null:round(d/x*100,1),real,dir:real?Math.sign(d):0};}return o;}
/** Percentuali e proporzioni, con la soglia sotto cui il cambiamento non conta. better: verso favorevole, se c'è. */
export function proportions({V,m,c,height}){
 const L=[],add=(key,label,value,unit,noise,text,digits=0)=>{if(value!=null&&Number.isFinite(value))L.push({key,label,value:round(value,digits+1),unit,noise,text,digits});},gap=k=>m[k+'L']&&m[k+'R']?Math.abs(m[k+'L']-m[k+'R'])/mean([m[k+'L'],m[k+'R']])*100:null;
 add('bf','Grasso corporeo',c?.bf,'%',c?20*height/c.waist**2*2:1,'Stima da vita e altezza, con un margine di circa 4 punti.',1);
 add('lean','Massa magra',c?.bf!=null?100-c.bf:null,'%',c?20*height/c.waist**2*2:1,'Tutto ciò che non è grasso: muscoli, acqua, ossa, organi.',1);
 add('taper','Spalle rispetto alla vita',m.taper,'volte',.04,'È la linea a V: sale se crescono le spalle o se scende la vita.',2);
 add('whtr','Vita rispetto all’altezza',V.waist?V.waist/height*100:null,'%',2/height*100,'Sotto il 50% il rischio per la salute è più basso.');
 add('whr','Vita rispetto ai fianchi',V.waist&&V.hips?V.waist/V.hips*100:null,'%',3,'Racconta dove si deposita il grasso.');
 add('arms','Differenza tra le braccia',gap('arm'),'%',8,'Sotto il 10% può essere solo la posa.');add('legs','Differenza tra le cosce',gap('thigh'),'%',8,'Sotto il 10% può essere solo la posa.');return L;
}
/** Pagine senza sagoma completa: la foto è sul telefono ma le misure sono di una versione precedente. */
export const missingShapes=photos=>live(photos).filter(p=>p.shape===undefined);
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
const soft=(a,n=3)=>{let v=a;for(let q=0;q<n;q++)v=v.map((x,i)=>i&&i<v.length-1?(v[i-1]+2*x+v[i+1])/4:x);return v;},lerp=(a,b,t)=>a+(b-a)*t;
/** → {pos,nor,idx,wt,marks}. Unità: cm, y verso l'alto, z verso chi guarda.
 *  Ogni parte è una pila di ellissi; dove due parti si toccano la superficie viene raccordata, come se fosse un corpo solo. */
export function mesh(f,st=stance([f])){
 const {H,y}=f,u=H/178,top=t=>H*(1-t),torso=(y.hp-y.sh)*H,yT=t=>top(y.sh)-t*torso,none=at(null),B0=BASE[f.sex==='f'?'f':'m'],parts=[];
 const dome=(r,dir,h,n=6)=>Array.from({length:n},(_,i)=>{const a=(dir>0?n-i:i+1)/n*Math.PI/2,c=Math.max(.015,Math.cos(a));return {...r,y:r.y+dir*h*Math.sin(a),a:r.a*c,b:r.b*c};});
 const smooth=(R,n)=>{for(const k of ['a','b','z'])soft(R.map(r=>r[k]),n).forEach((v,i)=>R[i][k]=v);return R;},add=(id,seg,rings,k,mates)=>parts.push({id,seg,rings,k,mates});
 // Busto: segue le misure fino alle anche, poi si stringe tra le cosce. La pancia cresce in avanti, non sul dorso.
 const neck=H*(f.sex==='f'?.058:.067),S=f.shoulders,ts=[-.32,-.19,-.1,0,.12,...T.slice(0,8),1.06,1.12,1.18],W=curve(ts,[neck,neck*1.1,S*.45,S*.73,Math.max(f.w[0]*1.02,S*.74),...f.w.slice(0,8),f.w[8]*.88,f.w[8]*.55,f.w[8]*.2]),D=curve(ts,[neck*1.02,neck*1.1,neck*1.3,f.d[0]*.72,f.d[0]*.9,...f.d.slice(0,8),f.d[8]*.84,f.d[8]*.6,f.d[8]*.34]);
 const zc=curve(ts,[-.4,-1.6,-2.5,-2.7,-2.1,-1.3,-.9,-.7,-.6,-.5,-.4,-.7,-1.1,-1.2,-1.4,-1.6].map(v=>v*u)),d0=curve([-.32,...T,1.3],[0,...B0.d.map(x=>x*H),0]),push=t=>t<.3||t>1?0:Math.max(-1.5,D(t)-d0(t))*.32*Math.sin((t-.3)/.7*Math.PI);
 const zone=t=>blend(t,[[-.12,null],[.02,'shoulders'],[.12,'shoulders'],[.34,'chest'],[.48,'chest'],[.7,'waist'],[.84,'waist'],[1.02,'hips'],[1.3,'hips']]);
 const TR=smooth(step(-.32,1.18,62).map(t=>({x:0,y:yT(t),z:zc(t)+push(t),a:W(t)/2,b:D(t)/2,w:zone(t)})),4);add('torso',SEG.torso,[...dome(TR[0],1,3.5*u),...TR,...dome(TR.at(-1),-1,torso*.03)],5*u,['head','armL','armR','legL','legR']);
 // Testa, senza volto.
 const hh=H*.13,hy=H-hh/2;add('head',SEG.head,step(0,1,26).map(t=>{const a=t*Math.PI,r=Math.max(.015,Math.sin(a))**.88,jaw=t>.55?1-.32*((t-.55)/.45)**1.4:1;return {x:0,y:hy+Math.cos(a)*hh/2,z:(.9+(t>.5?(t-.5)*1.6:0))*u,a:H*.0425*r*jaw,b:H*.053*r*(jaw*.6+.4),w:none};}),2.5*u,['torso']);
 for(const [k,sx] of [['L',1],['R',-1]]){
  // Braccia: scostate quanto basta a non toccare mai i fianchi.
  const U=f.upper[k],F=f.fore[k],len=torso*1.06,aw=U[0]*1.08,x0=S/2-aw/2,y0=yT(.1),sin=clamp((st.arm+H*.036-(st.sh/2-aw/2))/(len*.98),.1,.42),cos=Math.sqrt(1-sin*sin),as=[0,.12,.28,.4,.5,.58,.7,.84,.95,1.02,1.1,1.2],aW=curve(as,[aw,aw*1.03,U[0],U[1],U[2],F[0],F[1],F[2],F[3],F[3]*1.2,F[3]*1.4,F[3]*1.05]),aD=curve(as,[aw*1.06,aw*1.12,U[0]*1.1,U[1]*1.12,U[2]*1.02,F[0],F[1]*.96,F[2]*.86,F[3]*.76,F[3]*.68,F[3]*.62,F[3]*.45]),az=t=>(-1.8+(t>.45?(t-.45)*7.5:0))*u;
  const AR=smooth(step(0,1.2,44).map(t=>({x:sx*(x0+sin*len*t),y:y0-cos*len*t,z:az(t),a:aW(t)/2,b:aD(t)/2,w:blend(t,[[0,'shoulders'],[.1,'shoulders'],[.22,'arm'],[.42,'arm'],[.54,null],[1.2,null]])})),2);
  add('arm'+k,SEG.arm,[...dome(AR[0],1,aw*.52),...AR,...dome(AR.at(-1),-1,2.2*u)],4.5*u,['torso']);
  // Gambe: partono dentro il bacino e ne disegnano il fianco; le caviglie stanno sotto le anche.
  const Q=f.thigh[k],C=f.calf[k],yh=yT(.58),yb=top(y.hp),yk=top(y.kn),ya=top(y.an),hW=f.w[HIP]/2,hipD=f.d[HIP],y2=t=>t<0?lerp(yb,yh,-t):t<=1?lerp(yb,yk,t):lerp(yk,ya,t-1);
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
