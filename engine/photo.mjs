// Dalla sagoma alle misure. Il calcolo avviene sul telefono: qui entrano solo maschera e punti del corpo.
import {round,mean,median,days} from './util.mjs';
/** Livelli misurati per il manichino: frazioni di busto, coscia, polpaccio, braccio, avambraccio. */
export const T=[.25,.35,.45,.55,.65,.78,.9,1,1.1,1.2],THIGH=[.3,.45,.65,.85],CALF=[.1,.35,.6,.85],UPPER=[.35,.6,.8],FORE=[.2,.4,.7,.9];
const mid=(a,b)=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2}),lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
/** mask: valori 0–1, riga per riga. lm: 33 punti normalizzati. */
export function analyseSilhouette({mask,width:W,height:H,landmarks:lm,heightCm,view}){
 const issues=[],P=lm.map(p=>({x:p.x*W,y:p.y*H,v:p.visibility??1})),on=(x,y)=>{x=Math.round(x);y=Math.round(y);return x>=0&&y>=0&&x<W&&y<H&&mask[y*W+x]>.5;};
 const need=[0,11,12,23,24,27,28];if(need.some(i=>P[i].v<.4||P[i].y<0||P[i].y>H))return {ok:false,issues:['Inquadra il corpo intero, dalla testa ai piedi.']};
 const sh=mid(P[11],P[12]),hp=mid(P[23],P[24]),kn=mid(P[25],P[26]),an=mid(P[27],P[28]),torso=hp.y-sh.y;
 if(torso<H*.08||an.y<hp.y)return {ok:false,issues:['Stai in piedi, dritto, davanti allo specchio.']};
 let top=null,bottom=null;const half=torso*.45;
 for(let y=0;y<sh.y&&top===null;y++){let n=0;for(let x=P[0].x-half;x<=P[0].x+half;x++)if(on(x,y))n++;if(n>=3)top=y;}
 for(let y=H-1;y>an.y&&bottom===null;y--){let n=0;for(let x=Math.min(P[27].x,P[28].x)-half;x<=Math.max(P[27].x,P[28].x)+half;x++)if(on(x,y))n++;if(n>=3)bottom=y;}
 if(top===null||bottom===null||bottom-top<H*.35)return {ok:false,issues:['Non distinguo bene la figura: serve più luce o uno sfondo più semplice.']};
 if(top<=1)issues.push('La testa tocca il bordo: allontanati un poco.');if(bottom>=H-2)issues.push('I piedi toccano il bordo: allontanati un poco.');
 if(bottom-top<H*.55)issues.push('Sei lontano: avvicinati per una misura più precisa.');
 const cm=heightCm/(bottom-top);
 // Verifica della posa: di fronte le spalle sono larghe quanto il busto è alto, di lato quasi si sovrappongono.
 const facing=Math.abs(P[11].x-P[12].x)/torso;
 if(view==='lato'&&facing>.28)return {ok:false,issues:['Girati di più: serve il profilo completo, a 90°.']};
 if(view!=='lato'&&facing<.5)return {ok:false,issues:['Mettiti dritto di fronte allo specchio.']};
 // Busto inclinato o ginocchia piegate accorciano la figura e falsano la scala.
 const lean=Math.abs(sh.x-an.x)/(an.y-sh.y),leg=Math.max(...[[23,25,27],[24,26,28]].map(([i,j,k])=>{const u=Math.hypot(P[i].x-P[j].x,P[i].y-P[j].y)+Math.hypot(P[j].x-P[k].x,P[j].y-P[k].y),d=Math.hypot(P[i].x-P[k].x,P[i].y-P[k].y);return d?u/d:9;}));
 if(lean>.1||leg>1.03)return {ok:false,issues:['Stai dritto, con le gambe tese: piegato, la misura viene sbagliata.']};
 // La mano si prolunga oltre le dita: così un telefono o un manubrio non allargano i fianchi.
 for(const [w,f,k] of [[15,19,33],[16,20,34]])P[k]={x:P[w].x+(P[f].x-P[w].x)*2.2,y:P[w].y+(P[f].y-P[w].y)*2.2,v:P[w].v};
 const arms=[[11,13],[13,15],[12,14],[14,16],[15,33],[16,34]];
 const armAt=y=>arms.flatMap(([a,b])=>{const p=P[a],q=P[b];if(p.v<.4||q.v<.4||(y-p.y)*(y-q.y)>0||p.y===q.y)return [];return [lerp(p,q,(y-p.y)/(q.y-p.y)).x];});
 const run=(y,cx)=>{if(!on(cx,y))return null;let l=cx,r=cx;while(on(l-1,y))l--;while(on(r+1,y))r++;return {l,r,w:r-l+1};};
 const level=(y,cx)=>{const rows=[],touch=[];for(let d=-2;d<=2;d++){const r=run(Math.round(y+d*torso*.012),cx);if(r){rows.push(r.w);// Di lato il braccio può pendere al centro del busto; vicino al bordo lo allarga.
   touch.push(armAt(y).some(x=>x>=r.l&&x<=r.r&&(view!=='lato'||Math.min(x-r.l,r.r-x)<r.w*.3)));}}return rows.length?{w:median(rows)*cm,touch:touch.filter(Boolean).length>2}:null;};
 const spine=t=>lerp(sh,hp,t),out={},put=(k,v)=>{if(v&&v.w>5&&v.w<90){if(v.touch){issues.push(view==='lato'?'Il braccio copre il profilo della pancia: alzalo in avanti.':'Le braccia toccano il busto: allargale un poco.');return;}out[k]=round(v.w,1);}};
 put('waist',level(spine(.78).y,spine(.78).x));
 {let best=null;for(let t=-.05;t<=.25;t+=.05){const v=level(hp.y+torso*t,hp.x);if(v&&!v.touch&&(!best||v.w>best.w))best=v;}if(best&&out.waist&&best.w>out.waist*1.6)issues.push('Tieni le mani lontane dai fianchi: non li ho misurati.');else put('hips',best);}
 const cross=(a,b,t)=>{const p=lerp(P[a],P[b],t),dx=P[b].x-P[a].x,dy=P[b].y-P[a].y,n=Math.hypot(dx,dy)||1,ux=-dy/n,uy=dx/n;if(P[a].v<.5||P[b].v<.5||!on(p.x,p.y))return null;let l=0,r=0;while(on(p.x-ux*(l+1),p.y-uy*(l+1))&&l<torso)l++;while(on(p.x+ux*(r+1),p.y+uy*(r+1))&&r<torso)r++;return (l+r+1)*cm;};
 if(view!=='lato'){
  const pair=(k,a,b,t,max)=>{const L=cross(a[0],b[0],t),R=cross(a[1],b[1],t);if(L&&L<max)out[k+'L']=round(L,1);if(R&&R<max)out[k+'R']=round(R,1);};
  pair('arm',[11,12],[13,14],.6,20);pair('thigh',[23,24],[25,26],.45,30);pair('calf',[25,26],[27,28],.35,20);
  let sw=0;for(let t=.04;t<=.2;t+=.02){const v=run(Math.round(spine(t).y),spine(t).x);if(v&&v.w*cm<75)sw=Math.max(sw,v.w*cm);}if(sw)out.shoulders=round(sw,1);out.tilt=round(Math.atan2(P[11].y-P[12].y,Math.abs(P[11].x-P[12].x))*180/Math.PI,1);
 }
 return {ok:out.waist!=null,view,issues:[...new Set(issues)],m:out,shape:outline(),cm:round(cm,4)};
 /** Contorno a livelli fissi, per il manichino. Dove un braccio copre il profilo resta vuoto. */
 function outline(){
  const free=t=>{const y=hp.y*t+sh.y*(1-t),v=level(y,lerp(sh,hp,t).x);return v&&!v.touch&&v.w>8&&v.w<90?round(v.w,1):null;},rows=T.map(free);
  if(out.waist==null)rows.fill(null);if(view==='lato')return {d:rows};
  const at=(p,q,l,max)=>l.map(t=>{const w=cross(p,q,t);return w&&w<max?round(w,1):null;}),y=q=>round((q-top)/(bottom-top),4);
  // Senza fianchi affidabili (mani vicine) anche i livelli accanto sono sospetti.
  if(out.hips==null)T.forEach((t,i)=>{if(t>=.9)rows[i]=null;});
  return {w:rows,thighL:at(23,25,THIGH,30),thighR:at(24,26,THIGH,30),calfL:at(25,27,CALF,20),calfR:at(26,28,CALF,20),upperL:at(11,13,UPPER,20),upperR:at(12,14,UPPER,20),foreL:at(13,15,FORE,16),foreR:at(14,16,FORE,16),y:{sh:y(sh.y),hp:y(hp.y),kn:y(kn.y),an:y(an.y)}};}
}
export const ellipse=(a,b)=>{const x=a/2,y=b/2,h=((x-y)/(x+y))**2;return Math.PI*(x+y)*(1+3*h/(10+Math.sqrt(4-3*h)));};
/** Unisce fronte e lato. factor: correzione personale imparata dal metro da sarta. */
export function combine(front,side,factor=1){
 if(!front?.ok)return null;const r={...front.m};delete r.waist;delete r.hips;r.waistWidth=front.m.waist;r.hipWidth=front.m.hips;
 // Un addome più profondo che largo oltre il 15% è un errore di posa, non un corpo.
 if(side?.ok&&side.m.waist/front.m.waist<=1.15&&side.m.waist/front.m.waist>=.45){r.waistDepth=side.m.waist;r.waist=round(ellipse(front.m.waist,side.m.waist)*factor,1);if(front.m.hips&&side.m.hips)r.hips=round(ellipse(front.m.hips,side.m.hips),1);}
 if(front.m.shoulders)r.taper=round(front.m.shoulders/front.m.waist,2);return r;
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
export function compare(a,b){return Object.keys(LABEL).filter(k=>a[k]!=null&&b[k]!=null).map(k=>{const d=round(b[k]-a[k],2);return {key:k,label:LABEL[k],from:a[k],to:b[k],diff:d,real:Math.abs(d)>=NOISE[k]};});}
/** Suggerimenti di priorità: regola estetica di progetto, l'utente decide. */
export function suggestions(m){const s=[];
 if(m.taper&&m.taper<1.32)s.push({muscles:['dorsali','delt_lat'],text:'Per allargare la linea spalle-vita, dorsali e spalle laterali rendono di più.'});
 for(const [k,n,ms] of [['arm','braccia',['bicipiti']],['thigh','cosce',['quadricipiti']]]){const L=m[k+'L'],R=m[k+'R'];if(L&&R&&Math.abs(L-R)/mean([L,R])>.1)s.push({muscles:ms,text:'Le '+n+' risultano diverse tra loro: può essere la posa. Se succede anche alla prossima foto, usa esercizi a un lato per volta.'});}
 return s;}
