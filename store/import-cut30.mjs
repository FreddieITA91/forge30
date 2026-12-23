// Recupero da CUT30: backup JSON dell'app + CSV della scheda Carichi (i Carichi non sono nel backup).
import {EXERCISES} from '../engine/exercises.mjs';
import {num,validDay} from '../engine/util.mjs';
const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
const MAP=new Map(EXERCISES.flatMap(e=>e.cut30.map(n=>[norm(n),e])));
const live=r=>!r.deleted&&r.stato!=='eliminato';
export function parseCsv(text){
 const first=text.split('\n',1)[0],sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':first.includes('\t')?'\t':',';
 const rows=[[]];let cell='',q=false;const t=text.replace(/^\ufeff/,'');
 for(let i=0;i<t.length;i++){const c=t[i];if(q){if(c==='"'){if(t[i+1]==='"'){cell+='"';i++;}else q=false;}else cell+=c;}
  else if(c==='"')q=true;else if(c===sep){rows.at(-1).push(cell);cell='';}else if(c==='\n'){rows.at(-1).push(cell.replace(/\r$/,''));cell='';rows.push([]);}else cell+=c;}
 rows.at(-1).push(cell);const [h,...b]=rows.filter(r=>r.some(x=>x!==''));return (b||[]).map(r=>Object.fromEntries(h.map((k,i)=>[k.trim(),r[i]??''])));
}
const day=v=>{const s=String(v||'').trim(),m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);const d=m?m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0'):s.slice(0,10);return validDay(d)?d:null;};
const effort=o=>{const s=String(o||''),i=s.lastIndexOf('{');if(i<0)return {};try{return JSON.parse(s.slice(i));}catch{return {};}};
export function importLoads(rows){
 const sets=[],skipped={esercizio:0,attrezzo:0,valori:0,riscaldamento:0},unknown=new Set();
 for(const r of rows){if(!live(r))continue;const e=MAP.get(norm(r.esercizio)),date=day(r.data),kg=num(r.carico_kg),reps=num(r.ripetizioni),n=num(r.numero_serie),f=effort(r.origine);
  if(!e){skipped.esercizio++;unknown.add(String(r.esercizio));continue;}
  if(f.tipo_serie==='riscaldamento'||f.tipo_serie==='test_submassimale'){skipped.riscaldamento++;continue;}
  if(!date||!Number.isInteger(reps)||reps<1||reps>100||!Number.isInteger(n)||(kg===null&&!e.bw)||kg<0){skipped.valori++;continue;}
  // Un kg "per mano" non è confrontabile con un kg totale o di macchina: unità diversa = serie esclusa.
  const unit=String(r.unita_carico||'').split(' | ')[0].trim();
  if(!e.bw&&e.unit.startsWith('kg')&&unit&&norm(unit)!==norm(e.unit)){skipped.attrezzo++;continue;}
  const rpe=num(f.rpe),rir=num(f.rir)??(rpe!==null&&rpe>=6?Math.floor(10-rpe):null),gym=String(r.unita_carico||'').match(/\| palestra ([AB]) \|/)?.[1]||null;
  sets.push({id:'cut30-'+(r.id||date+'-'+e.id+'-'+n),date,session:'cut30-'+date,ex:e.id,n,kg:e.bw?0:kg,reps,rir,gym,equip:String(r.unita_carico||''),src:'cut30',updated_at:String(r.updated_at||date)});}
 return {sets,skipped,unknown:[...unknown]};
}
export function importBackup(b){
 if(!b?.tables)throw Error('Non sembra un backup di CUT30.');
 const measures=new Map(),food=new Map(),cardio=[],t=b.tables;const m=d=>{if(!measures.has(d))measures.set(d,{id:'cut30-m-'+d,date:d,src:'cut30',updated_at:d});return measures.get(d);};
 for(const r of t.Misure||[]){const d=day(r.data),w=num(r.peso_kg);if(live(r)&&d&&w>30&&norm(r.contesto)==='mattino a digiuno')m(d).weight=w;}
 for(const r of t.Config||[]){const k=String(r.chiave).match(/^(body_measure_v1_|coach_check_v1_)(\d{4}-\d{2}-\d{2})$/);if(!k||!validDay(k[2]))continue;try{const v=JSON.parse(r.valore);for(const f of ['waist','hips','chest','arm','thigh']){const x=num(v[f]);if(x!==null&&(k[1].startsWith('body')||m(k[2])[f]==null))m(k[2])[f]=x;}}catch{}}
 for(const r of t.Nutrizione||[]){const d=day(r.data),k=num(r.kcal);if(!live(r)||!d||k===null)continue;const x=food.get(d)||{id:'cut30-f-'+d,date:d,kcal:0,protein:0,src:'cut30',updated_at:d};x.kcal=Math.round(x.kcal+k);x.protein=Math.round(x.protein+(num(r.proteine)||0));food.set(d,x);}
 for(const r of t.Allenamenti||[]){const d=day(r.data),c=num(r.durata_cardio_min);if(live(r)&&d&&r.stato==='completato'&&c>0)cardio.push({id:'cut30-c-'+d,date:d,minutes:c,hr:null,src:'cut30',updated_at:d});}
 return {measures:[...measures.values()].filter(x=>['weight','waist','hips','chest','arm','thigh'].some(k=>x[k]!=null)),food:[...food.values()],cardio:[...new Map(cardio.map(c=>[c.id,c])).values()]};
}
