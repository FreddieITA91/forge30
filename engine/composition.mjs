// Composizione corporea da vita, altezza e peso. La vita arriva dal metro o dal body check con le foto.
// È una stima con un margine: serve soprattutto a leggere la differenza tra un controllo e l'altro.
import {days,median,round} from './util.mjs';
import {navyBodyFat,safety} from './profile.mjs';
import {photoFactor} from './photo.mjs';
const live=a=>(a||[]).filter(x=>!x.deleted),byDate=(a,b)=>a.date.localeCompare(b.date);
/** Relative Fat Mass (Woolcott & Bergman 2018): 64 − 20 × altezza/vita, +12 per le donne. */
export const rfm=({sex,height,waist})=>{if(!(height>0&&waist>0))return null;const v=64-20*height/waist+(sex==='f'?12:0);return v>=3&&v<=60?v:null;};
/** Quanti punti di grasso vale un centimetro di vita, a quella vita. */
const slope=(height,waist)=>20*height/waist**2;
// Due foto dello stesso giorno possono differire di circa 2 cm di vita; il peso medio di mezzo chilo.
export const NOISE={waist:2,weight:.5};
export function composition({sex,height,weight=null,waist,neck=null,hips=null,rough=false}){
 const r=rfm({sex,height,waist}),n=navyBodyFat({sex,height,waist,neck,hips})?.mid??null,l=[r,n].filter(x=>x!==null);if(!l.length)return null;
 const mid=l.reduce((a,b)=>a+b,0)/l.length,err=(l.length>1?Math.max(3.5,Math.abs(r-n)/2+2):4)+(rough?1:0),kg=weight?weight*mid/100:null;
 return {mid:round(mid,1),low:round(Math.max(3,mid-err),1),high:round(mid+err,1),err,rough,methods:l.length,waist,ratio:round(waist/height,2),weight,fat:kg===null?null:round(kg,1),lean:kg===null?null:round(weight-kg,1),shift:r===null?0:mid-r};
}
const near=(list,date,n)=>list.filter(x=>Math.abs(days(x.date,date))<=n).sort((a,b)=>Math.abs(days(a.date,date))-Math.abs(days(b.date,date))||byDate(b,a));
/** Peso del periodo: la mediana delle pesate vicine assorbe acqua e sale di un singolo giorno. */
const weightAt=(m,date)=>{const w=near(m.filter(x=>x.weight),date,5).map(x=>x.weight);return w.length?median(w):null;};
/** Stato attuale. Vince la vita più recente; a parità di giorni il metro. */
export function current({profile:p,measures,photos,today}){
 if(safety(p).noBody)return null;const m=live(measures).filter(x=>x.date<=today).sort(byDate),{factor,n}=photoFactor(live(photos),m),ph=live(photos).filter(x=>x.m?.waist&&x.date<=today).sort(byDate).at(-1);
 const tape=m.filter(x=>x.waist).at(-1),shot=ph&&{date:ph.date,waist:ph.m.waist/(ph.factor||1)*factor},use=!tape?shot:!shot||days(tape.date,shot.date)<=7?tape:shot;if(!use)return null;
 const last=k=>m.filter(x=>x[k]).at(-1)?.[k]??null,c=composition({sex:p.sex,height:p.height,weight:weightAt(m,use.date)??m.filter(x=>x.weight).at(-1)?.weight??p.weight,waist:use.waist,neck:last('neck'),hips:last('hips')??ph?.m.hips??null,rough:use===shot&&!n});
 return c&&{...c,date:use.date,source:use===shot?'foto':'metro'};
}
/** Storia dei body check, tutti con la stessa formula e la stessa taratura: altrimenti il confronto non vale. */
export function checks({profile:p,measures,photos,today}){
 const now=current({profile:p,measures,photos,today});if(!now)return [];const m=live(measures),{factor}=photoFactor(live(photos),m),out=new Map();
 for(const x of live(photos).filter(x=>x.date<=today).sort((a,b)=>a.id.localeCompare(b.id))){const tape=near(m.filter(y=>y.waist),x.date,3)[0]?.waist,waist=tape??(x.m?.waist?x.m.waist/(x.factor||1)*factor:null);if(!waist)continue;
  const r=rfm({...p,waist});if(r===null)continue;const bf=r+now.shift,weight=weightAt(m,x.date),fat=weight?weight*bf/100:null;
  out.set(x.date,{id:x.id,date:x.date,waist:round(waist,1),bf:round(bf,1),weight,fat:fat===null?null:round(fat,1),lean:fat===null?null:round(weight-fat,1),err:now.err,height:p.height});}
 return [...out.values()].sort(byDate);
}
/** Cambia solo ciò che supera l'errore di misura. strength: variazione % della forza nelle ultime settimane. */
export function change(a,b,strength=null){
 const d=(k,n=1)=>a[k]==null||b[k]==null?null:round(b[k]-a[k],n),bn=slope(b.height,b.waist)*NOISE.waist,kn=b.weight?Math.hypot(bn*b.weight/100,NOISE.weight):null,real=(v,n)=>v!==null&&n!==null&&Math.abs(v)>=n;
 const o={days:days(a.date,b.date),waist:{diff:d('waist'),real:real(d('waist'),NOISE.waist)},bf:{diff:d('bf'),real:real(d('bf'),bn)},weight:{diff:d('weight'),real:real(d('weight'),NOISE.weight)},fat:{diff:d('fat'),real:real(d('fat'),kn)},lean:{diff:d('lean'),real:real(d('lean'),kn===null?null:kn*1.5)}};
 const F=o.fat.diff===null?o.waist:o.fat,fd=F.real&&F.diff<0,fu=F.real&&F.diff>0,ld=o.lean.real&&o.lean.diff<0,lu=o.lean.real&&o.lean.diff>0;
 const say=(key,title,text)=>({...o,key,title,text});
 if(fd&&ld)return strength!==null&&strength<-1?say('muscolo','Cali, ma non solo di grasso','Scendono sia il grasso sia la massa magra, e anche la forza. Proteine al completo e niente sedute saltate: adesso si difende il muscolo.'):say('magra','Grasso in calo, magra da seguire','Il grasso scende. Cala anche la massa magra, che comprende acqua e glicogeno'+(strength!==null?': la forza tiene, quindi il muscolo con ogni probabilità c’è ancora.':'. Lo capiremo dai carichi in palestra.'));
 if(fd)return say('ottimo',lu?'Meno grasso e più massa magra':'Grasso in calo, muscolo al sicuro',lu?'È la ricomposizione che cerchiamo: continua così.':'Quello che perdi è grasso. È esattamente l’obiettivo.');
 if(fu)return lu?say('crescita','Cresci, con un po’ di grasso','Aumentano sia la massa magra sia il grasso. Tengo d’occhio la vita.'):say('grasso','La vita sta crescendo','La differenza supera l’errore di misura. Controlla che le giornate di alimentazione siano complete: sono quelle a guidare le calorie.');
 if(lu)return say('massa','Massa magra in crescita','Il peso sale e la vita no: è il segno giusto.');
 if(ld)return say('acqua','Il peso scende, la vita no','Può essere acqua o massa magra.'+(strength!==null&&strength>=-1?' La forza tiene: per ora nessun allarme.':' Seguiamo i carichi in palestra.'));
 return say('stabile','Nessun cambiamento misurabile','Le differenze sono più piccole dell’errore di misura. Non vuol dire che non stia succedendo nulla: la prova più fine, per ora, è la forza.');
}
