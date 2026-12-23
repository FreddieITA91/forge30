// Peso, vita e forza letti insieme: è l'unico modo per capire se stai perdendo grasso e non muscolo.
import {round,shift,trend,days,mean,clamp} from './util.mjs';
import {exerciseTrend} from './review.mjs';
const live=a=>(a||[]).filter(x=>!x.deleted);
export const series=(measures,key)=>live(measures).filter(m=>m[key]!=null).map(m=>({date:m.date,value:m[key]})).sort((a,b)=>a.date.localeCompare(b.date));
/** Dispendio reale: calorie registrate meno variazione di peso. Serve costanza nel diario. */
export function adaptiveTdee({food,measures,today,formula}){
 const from=shift(today,-27),f=live(food).filter(x=>x.date>=from&&x.date<today&&x.kcal>500),w=trend(series(measures,'weight'),{from,minPoints:6,minSpan:14});
 if(f.length<14||!w.ready)return {ready:false,days:f.length,need:Math.max(0,14-f.length),tdee:null};
 const raw=mean(f.map(x=>x.kcal))-w.perWeek/7*7700;return {ready:true,days:f.length,need:0,tdee:Math.round(clamp(raw,formula*.75,formula*1.25)/10)*10};
}
const TEXT={dati:['Sto raccogliendo dati','Servono 6 pesate in almeno 14 giorni per una tendenza affidabile.'],ricomposizione:['Ricomposizione in corso','La vita scende e la forza tiene o sale: è quello che cerchiamo.'],in_linea:['In linea','Il peso si muove al ritmo giusto.'],
 troppo_rapido:['Calo troppo rapido','Oltre l’1% a settimana cresce il rischio di perdere muscolo.'],muscolo:['Forza in calo','Il peso scende ma anche i carichi: prima si protegge il muscolo.'],stallo:['Fermo','Peso e vita non si muovono.'],lento:['Più lento del previsto','Ti muovi nella direzione giusta, ma piano.'],salita:['Peso in salita','Il peso cresce più del previsto.'],vita:['Serve la vita','Il peso è fermo: con 3 misure della vita in 14 giorni capisco se stai cambiando composizione.']};
export function assess({measures,sets,food,today,strategy:s,decisions=[]}){
 const last=live(decisions).filter(d=>d.kind==='kcal'&&d.date<=today).map(d=>d.date).sort().at(-1)||null,window=shift(today,-27),from=last&&last>window?last:window;
 const w=trend(series(measures,'weight'),{from,minPoints:6,minSpan:14}),v=trend(series(measures,'waist'),{from:shift(today,-41),minPoints:3,minSpan:14});
 const pct=w.ready?round(w.perWeek/w.start*100,2):null,ids=[...new Set(live(sets).map(x=>x.ex))],st=ids.map(id=>exerciseTrend(id,live(sets),today)).filter(t=>t?.ready),strength=st.length?round(mean(st.map(t=>t.change)),1):null;
 const waist=v.ready?v.perWeek:null,[lo,hi]=s.rate;let status='dati';
 if(pct!==null){
  if(pct<=-.25&&strength!==null&&strength<=-2.5)status='muscolo';
  else if(pct<-1)status='troppo_rapido';
  else if(waist!==null&&waist<=-.15&&(strength===null||strength>=-1)&&pct>-.25)status='ricomposizione';
  else if(pct>=lo-.05&&pct<=hi+.05)status=s.delta>-100&&s.goal!=='massa'&&waist===null?'vita':'in_linea';
  else if(pct>hi)status=pct<-.1?'lento':pct<=.15?(waist===null?'vita':'stallo'):'salita';
  else status='in_linea';
  if(status==='in_linea'&&s.goal==='massa'&&pct<.03&&w.ready)status='stallo';
 }
 const [title,text]=TEXT[status];let propose=null;const locked=last&&days(last,today)<14;
 if(!locked&&!s.hidden){
  if(['troppo_rapido','muscolo'].includes(status)&&s.delta<0)propose={kcal:150,why:'Più energia per proteggere il muscolo.'};
  else if(['stallo','lento'].includes(status)&&s.goal!=='massa'&&s.delta>=-450&&!s.safety.noDeficit)propose={kcal:-Math.min(100,Math.floor((500+s.delta)/10)*10),why:'Un piccolo passo, poi due settimane di verifica.'};
  else if(status==='stallo'&&s.goal==='massa')propose={kcal:100,why:'Per crescere serve un po’ di energia in più.'};
  else if(status==='salita'&&s.goal!=='massa'&&!s.safety.noDeficit)propose={kcal:-100,why:'Il peso sale più del previsto.'};
  else if(status==='salita'&&s.goal==='massa')propose={kcal:-100,why:'Salita oltre il previsto: parte sarebbe grasso.'};
 }
 return {status,title,text,weight:{...w,pct,last:series(measures,'weight').at(-1)||null},waist:{...v,perWeek:waist,last:series(measures,'waist').at(-1)||null},strength,strengthCount:st.length,propose,locked,lastChange:last};
}
/** Cosa misurare oggi. */
export function due(measures,today,hidden=false){
 const at=k=>series(measures,k).at(-1)?.date,out=[];const late=(k,n)=>!at(k)||days(at(k),today)>=n;
 if(!hidden&&late('weight',2))out.push('weight');if(!hidden&&late('waist',7))out.push('waist');return out;
}
