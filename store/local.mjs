// Archivio sul telefono (IndexedDB). Le foto stanno solo qui e non vengono mai sincronizzate.
let db;const open=()=>db||=new Promise((ok,no)=>{const r=indexedDB.open('forge30',1);r.onupgradeneeded=()=>{r.result.createObjectStore('kv');r.result.createObjectStore('photos');};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
const run=async(store,mode,f)=>{const d=await open();return new Promise((ok,no)=>{const t=d.transaction(store,mode),r=f(t.objectStore(store));t.oncomplete=()=>ok(r.result);t.onerror=t.onabort=()=>no(t.error);});};
export const get=k=>run('kv','readonly',s=>s.get(k));
export const set=(k,v)=>run('kv','readwrite',s=>s.put(v,k));
export const putPhoto=(id,blob)=>run('photos','readwrite',s=>s.put(blob,id));
export const getPhoto=id=>run('photos','readonly',s=>s.get(id));
export const delPhoto=id=>run('photos','readwrite',s=>s.delete(id));
export const clearPhotos=()=>run('photos','readwrite',s=>s.clear());
