// Recupero da CUT30: tutto il foglio Google in un solo file Excel, oppure una scheda CSV, oppure il backup JSON.
// Regola: niente si perde in silenzio. Ciò che non è confrontabile resta nel diario con una voce propria, e ciò che non è leggibile viene elencato.
import {byId,variantId,customId} from '../engine/exercises.mjs';
import {num,validDay} from '../engine/util.mjs';
import {readXlsx,table} from './xlsx.mjs';
export const TABS=['Carichi','Allenamenti','Esercizi','Misure','Nutrizione','Config','Valutazioni','CardioSegmenti'];
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const live=r=>!r.deleted&&![r.stato,r.qualita,r.contesto].some(x=>['eliminato','annullato'].includes(norm(x)));
// Nomi usati da CUT30 (schede, sigle interne e varianti scritte a mano).
const NAMES={
 bench:['Panca piana','bench','bench press','Panca piana bilanciere','Panca piana con bilanciere'],chestpress:['Chest press','chest press macchina'],
 dbbench:['Distensioni manubri panca piana','ub-dbpress','dumbbell bench press','Panca piana con manubri','Panca piana manubri','Distensioni con manubri'],
 incline:['Panca inclinata manubri','incline','incline dumbbell press','dumbbell incline bench press','Panca inclinata con manubri'],
 fly:['Croci ai cavi','ub-chest','cable fly','cable crossover','croci cavi'],
 chestrow:['Rematore con supporto toracico','row','chest supported row','rematore supportato','rematore chest supported','Rematore con petto appoggiato'],
 cablerow:['Rematore al cavo','ub-cablerow','seated cable row','pulley','pulley basso','rematore cavo'],
 pulldown:['Lat machine','pulldown','lat pulldown','lat machine avanti'],pullup:['Trazioni assistite','ub-pullup','pull up assistite','trazioni assistite macchina','Trazioni','Trazioni alla sbarra','pull up'],
 ohp:['Shoulder press','shoulder','dumbbell shoulder press','Shoulder press con manubri','military press','shoulder press macchina'],
 lateral:['Alzate laterali','lateral','ub-lateral','lateral raise','alzate laterali manubri'],lateralcable:['Alzate laterali al cavo','alzate laterali ai cavi'],
 rearfly:['Reverse fly','ub-rear','rear delt fly','reverse pec deck'],facepull:['Face pull'],
 curl:['Curl bicipiti','Curl con manubri','curl','ub-bicep','biceps curl','curl manubri','dumbbell curl','curl con singola barra'],curlcable:['Curl al cavo','curl ai cavi'],
 pushdown:['Pushdown tricipiti','pushdown','Estensioni tricipiti ai cavi','ub-tricep','triceps pushdown','push down tricipiti','triceps extension','triceps pushdown con corda'],
 squat:['Squat','squat','barbell squat','back squat','Squat con bilanciere'],legpress:['Leg press','lb-press','leg press 45','pressa'],goblet:['Goblet squat'],
 rdl:['Stacco rumeno','rdl','romanian deadlift'],rdldb:['Stacco rumeno con manubri','stacco rumeno manubri'],bulgarian:['Bulgarian split squat','split','affondi bulgari'],
 legcurl:['Leg curl','Leg curl seduto','curlleg','lb-curl','lying leg curl','seated leg curl','leg curl sdraiato'],legext:['Leg extension','lb-extension','leg extensions'],
 hipthrust:['Hip thrust','lb-hip','barbell hip thrust'],calf:['Calf raise','calf','lb-calf','standing calf raise'],
 crunch:['Cable crunch','crunch','crunch ai cavi'],kneeraise:['Hanging knee raise','lb-core','hanging knee raises','sollevamento ginocchia alla sbarra'],deadbug:['Dead bug','deadbug'],
 plank:['Plank'],pallof:['Pallof press','pallof'],pushup:['Piegamenti','push up'],dbrow:['Rematore con manubrio','rematore manubrio']};
const MAP=new Map(Object.entries(NAMES).flatMap(([id,l])=>l.map(n=>[norm(n),id])));
// Stesso nome, attrezzo diverso: qui esiste già l'esercizio giusto.
const SAME={bench:{'kg per mano':'dbbench','kg macchina':'chestpress'},squat:{'kg macchina':'legpress'},rdl:{'kg per mano':'rdldb'},curl:{'kg macchina':'curlcable'},lateral:{'kg macchina':'lateralcable'},calf:{'kg per mano':'calfdb'}};
// CUT30 univa due esercizi in una sola voce da spuntare.
const TWIN={bench:['chestpress'],squat:['legpress'],pullup:['pulldown'],curl:['curlcable'],lateral:['lateralcable'],calf:['calfdb'],rdl:['rdldb']};
const CARDIO=['camminata facoltativa','cardio continuo','walk','cz cardio','mobilita'];
/** Nome CUT30 + unità + chili → voce del catalogo, o una voce solo storica. Mai scartare, mai mescolare chili di attrezzi diversi. */
export function resolve(name,unit='',kg=null){
 const parts=String(name??'').split('/').map(x=>x.trim()).filter(Boolean),u=['kg totale','kg macchina','kg per mano'].find(x=>norm(unit)===x)||null;
 let id=MAP.get(norm(name));if(!id&&parts.length>1){const l=parts.map(p=>MAP.get(norm(p))).filter(Boolean);id=l.find(x=>byId(x).unit===u)||l[0];}
 if(!id)return parts.length?customId(String(name).trim(),kg>0?u||'kg totale':'corpo libero'):null;
 if(u&&SAME[id]?.[u]&&kg>0)id=SAME[id][u];const e=byId(id);
 if(e.bw)return kg>0?variantId(id,u||'kg totale'):id;
 if(!(kg>0))return variantId(id,'corpo libero');
 // I dischi caricati su una macchina o su un cavo sono già il numero che si legge sull'attrezzo.
 return !u||u===e.unit||(u==='kg totale'&&e.unit==='kg macchina')?id:variantId(id,u);
}
export function parseCsv(text){
 const first=text.split('\n',1)[0],sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':first.includes('\t')?'\t':',';
 const rows=[[]];let cell='',q=false;const t=text.replace(/^\ufeff/,'');
 for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=c;}
  else if(c==='"')q=true;else if(c===sep){rows.at(-1).push(cell);cell='';}else if(c==='\n'){rows.at(-1).push(cell.replace(/\r$/,''));cell='';rows.push([]);}else cell+=c;}
 rows.at(-1).push(cell);return table(rows);
}
/** Date come testo, all'italiana o come numero di serie dei fogli di calcolo. */
export const day=v=>{const s=String(v??'').trim(),m=s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})(?!\d)/),n=/^\d{5}(\.\d+)?$/.test(s)?Number(s):0;
 const d=n>=30000&&n<80000?new Date(Math.floor(n-25569)*864e5).toISOString().slice(0,10):m?(m[3].length===2?'20':'')+m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):s.slice(0,10);return validDay(d)?d:null;};
const effort=o=>{const s=String(o||''),i=s.lastIndexOf('{');if(i<0)return {};try{return JSON.parse(s.slice(i));}catch{return {};}};
const latest=rows=>{const m=new Map(),o=[];for(const r of rows||[]){if(!r.id){o.push(r);continue;}const p=m.get(String(r.id));if(!p||String(r.updated_at||'')>=String(p.updated_at||''))m.set(String(r.id),r);}return [...m.values(),...o];};
const first=v=>num(v)??num(String(v??'').match(/\d+(?:[.,]\d+)?/)?.[0]);
export function importLoads(rows){
 const sets=[],bad=[],seen=new Set(),used=new Map();let twins=0;
 const list=latest(rows).filter(live).map((r,i)=>({r,i,date:day(r.data),n:first(r.numero_serie)})).sort((a,b)=>String(a.date).localeCompare(String(b.date))||(a.n??99)-(b.n??99)||a.i-b.i);
 for(const {r,date,n} of list){const kg=first(r.carico_kg),reps=first(r.ripetizioni),f=effort(r.origine),say=why=>bad.push({date:date||String(r.data||'senza data'),name:String(r.esercizio||'senza nome'),why});
  if(!date){say('data non leggibile');continue;}if(!String(r.esercizio||'').trim()){say('manca l’esercizio');continue;}
  if(!(reps>=1)||reps>999){say('mancano le ripetizioni');continue;}if(kg<0||kg>1000){say('peso non valido: '+r.carico_kg);continue;}
  const [unit='']=String(r.unita_carico||'').split(' | '),ex=resolve(r.esercizio,unit,kg),program=String(r.programma||'').trim(),warm=['riscaldamento','test_submassimale'].includes(f.tipo_serie);
  const twin=[date,program,norm(r.esercizio),n,kg,reps,r.unita_carico,warm].join('|');if(n!==null&&seen.has(twin)){twins++;continue;}seen.add(twin);
  const k=date+ex,no=Number.isInteger(n)&&n>0?n:(used.get(k)||0)+1;used.set(k,Math.max(used.get(k)||0,no));
  const rpe=num(f.rpe),rir=num(f.rir)??(rpe!==null&&rpe>=6?Math.floor(10-rpe):null),gym=String(r.unita_carico||'').match(/\| palestra ([AB])\b/)?.[1]||null;
  sets.push({id:'cut30-'+(r.id||date+'-'+ex+'-'+no),date,session:'cut30-'+date,ex,n:no,kg:kg||0,reps:Math.round(reps),rir,gym,equip:String(r.unita_carico||''),program,src:'cut30',...warm?{kind:'riscaldamento'}:{}});}
 return {sets,bad,twins};
}
const METRICS=['durata_pesi_min','durata_core_min','durata_cardio_min','distanza_cardio_km','passi_tapis','kcal_attive'];
/** Una seduta per giorno: riga migliore di Allenamenti, più serie, spunte e voto dello stesso giorno. */
export function importSessions(t,sets=[]){
 const by=new Map(),at=d=>{if(!by.has(d))by.set(d,{rows:[],checks:[],program:''});return by.get(d);};
 for(const r of latest(t.Allenamenti).filter(live)){const d=day(r.data);if(d&&(norm(r.stato)==='completato'||METRICS.some(k=>num(r[k])>0)))at(d).rows.push(r);}
 for(const r of latest(t.Esercizi).filter(live)){const d=day(r.data);if(d&&['true','vero','1','si'].includes(norm(r.completato))){const x=at(d);x.checks.push(r.esercizio);x.program||=String(r.programma||'');}}
 for(const s of sets){const x=at(s.date);x.sets=(x.sets||0)+(s.kind?0:1);x.lifted=true;x.program||=s.program;(x.done||=new Set()).add(s.ex);}
 const segments=new Map();for(const r of latest(t.CardioSegmenti).filter(live)){const d=day(r.data),m=num(r.durata_min);if(d&&m>0){segments.set(d,(segments.get(d)||0)+m);at(d);}}
 const score=r=>(norm(r.stato)==='completato'?100:0)+[...METRICS,'fc_media','fc_max'].filter(k=>num(r[k])!==null).length;
 const votes=new Map(latest(t.Valutazioni).filter(live).map(r=>[day(r.data),r])),out=[];
 for(const [date,x] of by){const r=x.rows.sort((a,b)=>score(b)-score(a)||String(b.updated_at||'').localeCompare(String(a.updated_at||'')))[0]||{},v=votes.get(date)||{},some=k=>num(r[k])>0?num(r[k]):null;
  const mins=(some('durata_pesi_min')||0)+(some('durata_core_min')||0)||null,cardio=some('durata_cardio_min')||segments.get(date)||null,name=String(r.programma||x.program||'').trim();
  const checks=[...new Set(x.checks.filter(c=>!CARDIO.some(k=>norm(c).startsWith(k))).map(c=>{const id=resolve(c,'',null);return id?.startsWith('altro')?id:id?.split('@')[0];}))].filter(id=>id&&![...(x.done||[])].some(d=>{const b=d.split('@')[0];return b===id||TWIN[id]?.includes(b);}));
  const weights=!!(x.lifted||mins||checks.length||name&&!/^(cardio|recupero)/i.test(name)&&norm(r.stato)==='completato');
  const s={id:'cut30-s-'+date,date,src:'cut30',status:weights?'conclusa':'cardio',name:name||null,minutes:mins,cardio,km:some('distanza_cardio_km'),kcal:some('kcal_attive'),hr:some('fc_media'),hrMax:some('fc_max'),sets:x.sets||null,checks:checks.length?checks:null,vote:num(v.voto_1_5),note:String(v.esito||'').trim()||null};
  out.push(Object.fromEntries(Object.entries(s).filter(([,y])=>y!==null)));}
 return out.sort((a,b)=>a.date.localeCompare(b.date));
}
// CUT30 scrive "mattino a digiuno" dall'app e "PRE …" / "POST …" dalla chat: la tendenza usa solo le pesate confrontabili.
const fasting=c=>{const n=norm(c);return !/\b(post|dopo|sera|altro)\b/.test(n)&&(n===''||/\b(pre|prima|digiuno|mattin[oa])\b/.test(n));};
export function importBackup(b){
 if(!b?.tables)throw Error('Non sembra un backup di CUT30.');
 const measures=new Map(),food=new Map(),t=b.tables;const m=d=>{if(!measures.has(d))measures.set(d,{id:'cut30-m-'+d,date:d,src:'cut30'});return measures.get(d);};
 for(const r of latest(t.Misure).filter(live)){const d=day(r.data),w=num(r.peso_kg);if(!d||!(w>30&&w<300))continue;if(fasting(r.contesto))m(d).weight=w;else (m(d).others||=[]).push({kg:w,when:String(r.contesto||'')});}
 for(const r of t.Config||[]){const k=String(r.chiave).match(/^(body_measure_v1_|coach_check_v1_)(\d{4}-\d{2}-\d{2})$/);if(!k||!validDay(k[2]))continue;try{const v=JSON.parse(r.valore);for(const f of ['waist','hips','chest','arm','thigh']){const x=num(v[f]);if(x!==null&&(k[1].startsWith('body')||m(k[2])[f]==null))m(k[2])[f]=x;}}catch{}}
 for(const r of latest(t.Nutrizione).filter(live)){const d=day(r.data),k=num(r.kcal);if(!d||k===null)continue;const x=food.get(d)||{id:'cut30-f-'+d,date:d,kcal:0,protein:0,src:'cut30'};x.kcal=Math.round(x.kcal+k);x.protein=Math.round(x.protein+(num(r.proteine)||0));food.set(d,x);}
 const loads=importLoads(t.Carichi||[]),sessions=importSessions(t,loads.sets),cardio=sessions.filter(s=>s.cardio).map(s=>({id:'cut30-c-'+s.date,date:s.date,minutes:s.cardio,hr:s.status==='cardio'?s.hr??null:null,src:'cut30'}));
 return {measures:[...measures.values()].filter(x=>['weight','waist','hips','chest','arm','thigh','others'].some(k=>x[k]!=null)),food:[...food.values()],cardio,sessions,sets:loads.sets,bad:loads.bad,twins:loads.twins,hasLoads:!!t.Carichi};
}
const which=r=>{const k=Object.keys(r||{}),has=(...x)=>x.every(y=>k.includes(y));return has('numero_serie','carico_kg')?'Carichi':has('numero_segmento')?'CardioSegmenti':has('voto_1_5')?'Valutazioni':has('durata_pesi_min')?'Allenamenti':has('peso_kg')?'Misure':has('pasto','kcal')?'Nutrizione':has('esercizio','completato')?'Esercizi':has('chiave','valore')?'Config':null;};
/** Riconosce da solo il tipo di file. */
export async function readCut30(buffer){
 const u=new Uint8Array(buffer);let tables;
 if(u[0]===0x50&&u[1]===0x4b)tables=await readXlsx(buffer,TABS);
 else{const s=new TextDecoder().decode(u),j=s.replace(/^\ufeff/,'').trimStart();
  if(j[0]==='{'){const x=JSON.parse(j);if(['hack30','forge30'].includes(x.app))throw Error('Questa è una copia di Hack30: usa Ripristina.');tables=x.tables;}
  else{const r=parseCsv(s),k=which(r[0]);if(k)tables={[k]:r};}}
 if(!tables||!TABS.some(k=>tables[k]))throw Error('Non trovo i dati di CUT30 in questo file.');return importBackup({tables});
}
const same=(a,b)=>{const c=x=>JSON.stringify(Object.keys(x).filter(k=>k!=='updated_at').sort().map(k=>[k,x[k]]));return c(a)===c(b);};
/** Unisce al diario presente: si può ripetere quante volte si vuole senza doppioni e senza coprire ciò che è stato scritto in Hack30. */
export function mergeImport(state,r,now){
 const out={};
 for(const c of ['sets','sessions','measures','food','cardio']){const old=new Map((state[c]||[]).map(x=>[x.id,x])),mine=(state[c]||[]).filter(x=>!x.deleted&&x.src!=='cut30');out[c]=[];
  for(let x of r[c]||[]){const o=old.get(x.id),own=mine.filter(y=>y.date===x.date);if(o?.deleted)continue;
   if(c==='sessions'&&o){const keep=o.sets&&!x.sets;x={...o,...x,...keep?{status:o.status}:{}};}
   if(c==='measures'){x={...x,...o};for(const y of own)for(const k of Object.keys(y))if(!['id','date','src','updated_at'].includes(k)&&y[k]!=null)delete x[k];if(!o&&Object.keys(x).length<=3)continue;}
   if(c==='food'&&(own.length||o?.entries))continue;if(c==='cardio'&&own.some(y=>y.minutes===x.minutes))continue;
   if(!o||!same(o,x))out[c].push({...x,updated_at:now});}}
 return out;
}
