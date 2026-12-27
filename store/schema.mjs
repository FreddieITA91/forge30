// Raccolte dell'archivio. Ogni record ha id e updated_at; l'eliminazione è un segno (deleted), mai una cancellazione muta.
export const COLLECTIONS=['profile','plans','sessions','sets','checkins','measures','photos','food','cardio','decisions','labs','scans'];
const MONTHLY=new Set(['sessions','sets','checkins','measures','photos','food','cardio','decisions','scans']);
export const empty=()=>Object.fromEntries(COLLECTIONS.map(c=>[c,[]]));
export const fileFor=(c,r)=>MONTHLY.has(c)?'data/'+c+'/'+String(r.date||'0000-00').slice(0,7)+'.json':'data/'+c+'.json';
const newer=(a,b)=>!a?b:!b?a:String(b.updated_at||'')>String(a.updated_at||'')?b:String(b.updated_at||'')<String(a.updated_at||'')?a:JSON.stringify(b)>JSON.stringify(a)?b:a;
/** Unione deterministica: vince la modifica più recente, a parità la scelta è identica su ogni dispositivo. */
export function mergeRecords(a,b){const m=new Map();for(const r of [...(a||[]),...(b||[])])if(r?.id)m.set(r.id,newer(m.get(r.id),r));return [...m.values()].sort((x,y)=>x.id<y.id?-1:x.id>y.id?1:0);}
export function mergeState(a,b){const o={};for(const c of COLLECTIONS)o[c]=mergeRecords(a?.[c],b?.[c]);return o;}
const stable=v=>Array.isArray(v)?v.map(stable):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,stable(v[k])])):v;
export const serialise=rows=>'[\n'+rows.map(r=>JSON.stringify(stable(r))).join(',\n')+'\n]\n';
export function toFiles(state){const f=new Map();for(const c of COLLECTIONS)for(const r of mergeRecords(state[c],[])){const p=fileFor(c,r);if(!f.has(p))f.set(p,[]);f.get(p).push(r);}return new Map([...f].map(([p,r])=>[p,serialise(r)]));}
export function fromFiles(files){const s=empty();for(const [p,text] of files){const c=p.match(/^data\/([a-z]+)(?:\/|\.json$)/)?.[1];if(!COLLECTIONS.includes(c))continue;const rows=JSON.parse(text);if(!Array.isArray(rows))throw Error('File non valido: '+p);s[c].push(...rows);}for(const c of COLLECTIONS)s[c]=mergeRecords(s[c],[]);return s;}
