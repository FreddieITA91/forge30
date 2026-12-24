// Parametri che accompagnano condizione fisica e progressi. Il cortisolo si misura solo in laboratorio:
// qui si seguono i fattori che lo muovono e che frenano il recupero, più gli esami inseriti dalla persona.
import {clamp,days,mean,median,round,shift,trend} from './util.mjs';
const live=a=>(a||[]).filter(x=>!x.deleted);
export const LEVEL={dati:'In raccolta',basso:'Basso',medio:'Medio',alto:'Alto'};
/** Riferimento personale: mediana delle letture precedenti, mai un valore uguale per tutti. */
export function baseline(checkins,key,today){const v=live(checkins).filter(c=>c[key]!=null&&c.date<shift(today,-6)&&c.date>=shift(today,-48)).map(c=>c[key]);return v.length>=5?median(v):null;}
export function analyse({checkins,sets,measures,food,strat,today}){
 const from=shift(today,-6),C=live(checkins).filter(c=>c.date<=today).sort((a,b)=>a.date.localeCompare(b.date)),W=C.filter(c=>c.date>=from),of=(k,l=W)=>l.filter(c=>c[k]!=null).map(c=>c[k]),avg=(k,n=3)=>{const v=of(k);return v.length>=n?mean(v):null;},line=k=>C.filter(c=>c[k]!=null&&c.date>=shift(today,-27)).map(c=>c[k]);
 const P=[],add=(id,label,o)=>P.push({id,label,points:0,state:o.value==null?'dati':o.points>=12?'alto':o.points>=4?'occhio':'ok',...o,points:o.value==null?0:round(o.points||0,0)});
 const sleep=avg('sleep'),stress=avg('stress'),energy=avg('energy'),rhr=avg('rhr'),rb=baseline(C,'rhr',today),hrv=avg('hrv'),hb=baseline(C,'hrv',today);
 add('sleep','Sonno',{value:sleep,unit:'h',digits:1,line:line('sleep'),points:sleep==null?0:clamp((7-sleep)*15,0,30),why:'Dormendo poco, a parità di dieta si perde meno grasso e più massa magra.',act:'Obiettivo di oggi: a letto 45 minuti prima, stessa ora anche domani.',need:'Compila “Come stai?” per almeno 3 giorni su 7.'});
 add('stress','Stress percepito',{value:stress,unit:'su 5',digits:1,line:line('stress'),points:stress==null?0:clamp((stress-2.5)*12,0,30),why:'Con molto stress i muscoli recuperano più lentamente, fino a quattro giorni dopo la seduta.',act:'Dieci minuti al giorno senza telefono, a passeggio o respirando piano. Non aggiungo volume finché non scende.',need:'Compila “Come stai?” per almeno 3 giorni su 7.'});
 add('energy','Energia',{value:energy,unit:'su 5',digits:1,line:line('energy'),points:energy==null?0:clamp((3-energy)*10,0,20),why:'Come ti senti riflette il carico di allenamento meglio di molti esami.',act:'Allenati anche con poca energia, ma accetta la seduta alleggerita.',need:'Compila “Come stai?” per almeno 3 giorni su 7.'});
 add('rhr','Battito a riposo',{value:rhr,unit:'bpm',digits:0,line:line('rhr'),base:rb,points:rhr==null||rb==null?0:clamp((rhr-rb-2)*3,0,15),why:'Se resta sopra il tuo solito può indicare fatica, poco sonno o un malanno in arrivo. Da solo non basta.',act:'Oggi niente cardio intenso. Se sale ancora o ti senti male, fermati e senti un medico.',need:'Facoltativo: mattino, da sdraiato. Servono 3 letture a settimana.'});
 add('hrv','Variabilità cardiaca',{value:hrv,unit:'ms',digits:0,line:line('hrv'),base:hb,points:hrv==null||!hb?0:clamp((.95-hrv/hb)*100,0,10),why:'Si confronta solo con la tua media: un giorno isolato non dice nulla.',act:'Conta la media della settimana: se resta bassa, tengo la seduta più lontana dal limite.',need:'Facoltativo, se hai un orologio o una fascia che la misura.'});
 if(!strat.hidden){
  const w=trend(live(measures).filter(m=>m.weight!=null&&m.date<=today).map(m=>({date:m.date,value:m.weight})),{from:shift(today,-27),minPoints:6,minSpan:14}),pct=w.ready?round(w.perWeek/w.start*100,2):null;
  add('rate','Velocità del peso',{value:pct,unit:'% a sett.',digits:2,sign:true,points:pct==null?0:clamp((-pct-.7)*30,0,15),why:'Un taglio troppo rapido mette a rischio il muscolo. Il digiuno alza il cortisolo; una dieta moderata, in media, no.',act:'Stai calando in fretta: mangia tutte le calorie previste, senza saltare pasti.',need:'Servono 6 pesate in almeno 14 giorni.'});
  const f=live(food).filter(x=>(!x.entries||x.full)&&x.date>=from&&x.date<=today&&x.kcal>500),pr=f.length>=3?mean(f.map(x=>x.protein||0)):null;
  add('protein','Proteine',{value:pr,unit:'g al giorno',digits:0,base:strat.protein,goal:true,points:pr==null?0:clamp((.9-pr/strat.protein)*40,0,12),why:'In deficit sono il primo scudo della massa magra.',act:'Mancano proteine: aggiungi una porzione a colazione, dove di solito sono poche.',need:'Servono 3 giornate complete di alimentazione su 7.'});}
 const S=live(sets).filter(s=>s.kind!=='riscaldamento'),count=(a,b)=>S.filter(s=>s.date>=a&&s.date<=b).length,vol=count(from,today),old=[1,2,3,4].map(i=>count(shift(from,-7*i),shift(today,-7*i))).filter(n=>n>0),usual=old.length>=2?mean(old):null;
 add('volume','Serie, ultimi 7 giorni',{value:usual===null?null:vol,unit:'serie',digits:0,base:usual,points:usual===null?0:clamp((vol/usual-1.3)*30,0,10),why:'Un salto improvviso di lavoro pesa più del lavoro in sé.',act:'Hai fatto molto più del solito: rispetta i giorni di recupero in calendario.',need:'Servono almeno due settimane di allenamenti.'});
 const al=of('alcohol'),co=of('caffeine'),big=al.filter(x=>x>=3).length,late=co.filter(x=>x>0).length;
 if(line('alcohol').length)add('alcohol','Alcol',{value:al.length?al.filter(x=>x>0).length:null,unit:'giorni su '+al.length,digits:0,points:Math.min(12,big*6),why:'In quantità, dopo l’allenamento, riduce la costruzione di nuove proteine muscolari anche se mangi bene.',act:'Tieni l’alcol lontano dai giorni di pesi.',need:'Indicalo in “Come stai?”.'});
 if(line('caffeine').length)add('caffeine','Caffè al pomeriggio',{value:co.length?late:null,unit:'giorni su '+co.length,digits:0,points:late>=3?6:0,why:'Una dose alta sei ore prima di dormire ha tolto più di un’ora di sonno, senza che le persone se ne accorgessero.',act:'Ultimo caffè entro le 15.',need:'Indicalo in “Come stai?”.'});
 const enough=sleep!==null&&stress!==null,score=enough?Math.min(100,P.reduce((t,p)=>t+p.points,0)):null,level=score===null?'dati':score<25?'basso':score<50?'medio':'alto',top=P.filter(p=>p.points>=4).sort((a,b)=>b.points-a.points);
 return {score,level,params:P,top,checkins:W.length,text:{dati:'Mi servono 3 check-in negli ultimi 7 giorni. Finora: '+W.length+'.',basso:'Le condizioni per recuperare ci sono: si può spingere.',medio:'Qualcosa frena il recupero. Sistema il primo punto dell’elenco.',alto:'Troppi freni insieme. Finché resta così non aggiungo serie e, se cala anche la forza, programmo uno scarico.'}[level]};
}
/** Segnali di oggi rispetto al riferimento personale, per alleggerire la seduta. */
export function todaySignals(c,checkins,today){if(!c)return 0;const r=baseline(checkins,'rhr',today),v=baseline(checkins,'hrv',today);return (r&&c.rhr>=r+6?8:0)+(v&&c.hrv&&c.hrv<=v*.75?6:0)+((c.alcohol||0)>=3?8:0);}
// ---------------------------------------------------------------- Esami
export const LABS={
 cortisolo:{name:'Cortisolo',units:['µg/dL','nmol/L'],note:'Cambia molto nell’arco della giornata: confronta solo prelievi fatti alla stessa ora, al mattino.'},
 testosterone:{name:'Testosterone totale',units:['ng/mL','ng/dL','nmol/L'],note:'Va dosato al mattino. Un valore isolato non basta a trarre conclusioni.'},
 tsh:{name:'TSH',units:['mUI/L'],note:'Riguarda la tiroide, che regola il consumo di energia.'},
 glicemia:{name:'Glicemia a digiuno',units:['mg/dL','mmol/L'],note:'A digiuno da almeno 8 ore.'},
 hba1c:{name:'Emoglobina glicata',units:['mmol/mol','%'],note:'Riassume la glicemia degli ultimi due o tre mesi.'},
 ferritina:{name:'Ferritina',units:['ng/mL','µg/L'],note:'Racconta le riserve di ferro. Sale anche con le infiammazioni.'},
 emoglobina:{name:'Emoglobina',units:['g/dL'],note:'Porta l’ossigeno ai muscoli.'},
 vitamina_d:{name:'Vitamina D (25-OH)',units:['ng/mL','nmol/L'],note:'Varia con la stagione.'},
 pcr:{name:'Proteina C reattiva',units:['mg/L','mg/dL'],note:'Sale con infezioni e infiammazioni, e può salire dopo sforzi intensi.'},
 ck:{name:'Creatinchinasi (CK)',units:['U/L'],note:'Dopo una seduta pesante sale per giorni ed è normale. Avvisa chi legge il referto che ti alleni.'}
};
export function validateLab(o,today){const L=Object.hasOwn(LABS,o.key)?LABS[o.key]:null;if(!L)throw Error('Scegli l’esame.');if(!L.units.includes(o.unit))throw Error('Scegli l’unità scritta sul referto.');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(o.date||'')||o.date>today)throw Error('Controlla la data del prelievo.');if(!(o.value>=0)||o.value>100000)throw Error('Inserisci il valore del referto.');
 if(o.low!==null&&!(o.low>=0)||o.high!==null&&!(o.high>0)||o.low!==null&&o.high!==null&&o.low>=o.high)throw Error('Controlla i limiti: il minimo deve essere più piccolo del massimo.');
 return {id:'lab-'+o.date+'-'+o.key,date:o.date,key:o.key,value:o.value,unit:o.unit,low:o.low,high:o.high};}
/** I limiti sono quelli del referto. L'app dice solo se il valore è dentro, sotto o sopra. */
export const labState=r=>r.low!=null&&r.value<r.low?'sotto':r.high!=null&&r.value>r.high?'sopra':r.low==null&&r.high==null?'senza limiti':'dentro';
export function labHistory(labs){const by=new Map();for(const r of live(labs).filter(r=>Object.hasOwn(LABS,r.key)).sort((a,b)=>a.date.localeCompare(b.date))){if(!by.has(r.key))by.set(r.key,[]);by.get(r.key).push(r);}
 return [...by].map(([key,l])=>{const last=l.at(-1),prev=l.slice(0,-1).filter(x=>x.unit===last.unit).at(-1)||null;return {key,...LABS[key],last,prev,state:labState(last),diff:prev?round(last.value-prev.value,2):null,gap:prev?days(prev.date,last.date):null};});}
