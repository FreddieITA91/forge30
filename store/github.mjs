// GitHub come database: un repository PRIVATO, un file JSON al mese per raccolta, un solo commit per sincronizzazione.
import {fromFiles,mergeState,toFiles} from './schema.mjs';
const API='https://api.github.com';
const enc=t=>{const b=new TextEncoder().encode(t);let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);};
const dec=b=>new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\s/g,'')),c=>c.charCodeAt(0)));
export class GitHubStore{
 constructor({repo,token,fetch:f}){if(!/^[\w.-]+\/[\w.-]+$/.test(repo||''))throw Error('Scrivi il repository come utente/nome');if(!token)throw Error('Manca il token');this.repo=repo;this.token=token;this.f=f||((...a)=>globalThis.fetch(...a));this.cache=new Map();}
 async call(path,{method='GET',body,ok404=false}={}){
  const r=await this.f(API+'/repos/'+this.repo+path,{method,cache:'no-store',headers:{Authorization:'Bearer '+this.token,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...body?{'Content-Type':'application/json'}:{}},body:body?JSON.stringify(body):undefined}).catch(()=>{throw Error('GitHub non raggiungibile: i dati restano sul telefono, riprova più tardi.');});
  if(r.ok)return r.status===204?null:r.json();
  if(ok404&&[404,409].includes(r.status))return null;
  const e=Error({401:'Token non valido o scaduto.',403:'Il token non ha i permessi: serve "Contents: Read and write" su questo repository.',404:'Repository non trovato, oppure il token non lo può vedere.'}[r.status]||'GitHub ha risposto '+r.status+'.');e.status=r.status;throw e;
 }
 /** Rifiuta un repository pubblico: qui dentro ci sono dati sul corpo. */
 async check(){const r=await this.call('');if(r.private!==true)throw Error('Questo repository è pubblico. I dati sul tuo corpo vanno in un repository privato.');if(r.permissions&&!r.permissions.push)throw Error('Il token può solo leggere: serve anche la scrittura.');this.branch=r.default_branch||'main';return r;}
 async head(){const r=await this.call('/git/ref/heads/'+this.branch,{ok404:true});if(r)return r.object.sha;
  await this.call('/contents/README.md',{method:'PUT',body:{message:'Inizializza archivio',content:enc('# Archivio Forge30\n\nDati personali di allenamento. Mantieni questo repository privato.\n')}});
  return (await this.call('/git/ref/heads/'+this.branch)).object.sha;}
 async pull(){const head=await this.head(),commit=await this.call('/git/commits/'+head),tree=await this.call('/git/trees/'+commit.tree.sha+'?recursive=1');if(tree.truncated)throw Error('Archivio troppo grande per una lettura unica.');
  const files=new Map();const entries=tree.tree.filter(e=>e.type==='blob'&&/^data\/.+\.json$/.test(e.path));
  for(let i=0;i<entries.length;i+=6)await Promise.all(entries.slice(i,i+6).map(async e=>{if(!this.cache.has(e.sha))this.cache.set(e.sha,dec((await this.call('/git/blobs/'+e.sha)).content));files.set(e.path,this.cache.get(e.sha));}));
  return {head,tree:commit.tree.sha,files};}
 /** Legge, unisce, scrive solo i file cambiati. Se un altro dispositivo ha scritto nel frattempo, rilegge e riprova. */
 async sync(state,device='app'){
  if(!this.branch)await this.check();
  for(let attempt=0;attempt<4;attempt++){
   const remote=await this.pull(),merged=mergeState(fromFiles(remote.files),state),want=toFiles(merged),changed=[...want].filter(([p,t])=>remote.files.get(p)!==t);
   if(!changed.length)return {state:merged,pushed:0};
   const tree=await this.call('/git/trees',{method:'POST',body:{base_tree:remote.tree,tree:changed.map(([path,content])=>({path,mode:'100644',type:'blob',content}))}});
   const commit=await this.call('/git/commits',{method:'POST',body:{message:'Sincronizza '+changed.length+' file da '+device,tree:tree.sha,parents:[remote.head]}});
   try{await this.call('/git/refs/heads/'+this.branch,{method:'PATCH',body:{sha:commit.sha,force:false}});return {state:merged,pushed:changed.length};}
   catch(e){if(![409,422].includes(e.status)||attempt===3)throw e;}
  }
 }
}
