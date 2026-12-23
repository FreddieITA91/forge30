// Lettore minimo di .xlsx (Google Fogli o Excel): zip + XML, senza librerie. Restituisce {scheda:[{colonna:valore}]}.
const text=new TextDecoder();
async function inflate(b){const s=new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'));return new Uint8Array(await new Response(s).arrayBuffer());}
export async function unzip(buffer,want=()=>true){
 const u=new Uint8Array(buffer),v=new DataView(u.buffer,u.byteOffset,u.byteLength);let e=u.length-22;while(e>=0&&v.getUint32(e,true)!==0x06054b50)e--;
 if(e<0)throw Error('Il file Excel è incompleto o rovinato.');
 const out=new Map();let p=v.getUint32(e+16,true);
 for(let n=v.getUint16(e+10,true);n>0;n--){if(v.getUint32(p,true)!==0x02014b50)throw Error('Il file Excel è incompleto o rovinato.');
  const how=v.getUint16(p+10,true),size=v.getUint32(p+20,true),full=v.getUint32(p+24,true),l=v.getUint16(p+28,true),at=v.getUint32(p+42,true),name=text.decode(u.subarray(p+46,p+46+l));
  p+=46+l+v.getUint16(p+30,true)+v.getUint16(p+32,true);if(!want(name))continue;if(full>1e8)throw Error('File troppo grande.');
  const from=at+30+v.getUint16(at+26,true)+v.getUint16(at+28,true),raw=u.slice(from,from+size);out.set(name,text.decode(how===0?raw:await inflate(raw)));}
 return out;
}
const ENT={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
const dec=s=>s.replace(/&(#x?[0-9a-f]+|\w+);/gi,(m,k)=>k[0]==='#'?String.fromCodePoint(k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1))):ENT[k]??m);
const attr=(t,k)=>{const m=t.match(new RegExp('(?:^|\\s)'+k+'="([^"]*)"'));return m?dec(m[1]):null;};
const words=x=>[...x.replace(/<rPh\b[\s\S]*?<\/rPh>/g,'').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map(m=>dec(m[1])).join('');
const col=r=>{let n=0;for(const c of r.match(/^[A-Z]+/)[0])n=n*26+c.charCodeAt(0)-64;return n-1;};
export function table(rows){const [head,...body]=rows.filter(r=>r.some(x=>String(x??'').trim()!==''));if(!head)return [];
 return body.map(r=>Object.fromEntries(head.map((k,i)=>[String(k??'').trim(),r[i]??'']).filter(([k])=>k)));}
export async function readXlsx(buffer,tabs=null){
 const f=await unzip(buffer,n=>/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(n)),book=f.get('xl/workbook.xml');if(!book)throw Error('Non è un file Excel.');
 const rel=new Map([...(f.get('xl/_rels/workbook.xml.rels')||'').matchAll(/<Relationship\s([^>]*)>/g)].map(m=>[attr(m[1],'Id'),attr(m[1],'Target')]));
 const shared=[...(f.get('xl/sharedStrings.xml')||'').matchAll(/<si(?:\s[^>]*)?>([\s\S]*?)<\/si>|<si\s*\/>/g)].map(m=>words(m[1]||'')),out={};
 for(const m of book.matchAll(/<sheet\s([^>]*)>/g)){const name=attr(m[1],'name');if(tabs&&!tabs.includes(name))continue;
  const xml=f.get('xl/'+String(rel.get(attr(m[1],'r:id'))||'').replace(/^\/?xl\//,''));if(!xml)continue;
  out[name]=table([...xml.matchAll(/<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g)].map(r=>{const c=[];let i=-1;
   for(const x of r[1].matchAll(/<c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/c>)/g)){const at=attr(x[1],'r'),t=attr(x[1],'t'),raw=x[2]?.match(/<v(?:\s[^>]*)?>([\s\S]*?)<\/v>/)?.[1];i=at?col(at):i+1;
    c[i]=t==='s'?shared[Number(raw)]??'':t==='inlineStr'?words(x[2]||''):t==='e'?'':t==='b'?(raw==='1'?'true':'false'):dec(raw??'');}
   return Array.from(c,x=>x??'');}));}
 return out;
}
