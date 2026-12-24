// Mattoni dell'interfaccia: testo sicuro, formati italiani, grafico a linea, voce e suoni.
export const h=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const it=(v,d=1)=>v==null?'–':Number(v).toLocaleString('it-IT',{maximumFractionDigits:d});
export const signed=(v,d=1)=>v==null?'–':(v>0?'+':v<0?'−':'')+it(Math.abs(v),d);
export const localDay=(d=new Date())=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
export const dayName=(d,o={weekday:'long',day:'numeric',month:'long'})=>new Date(d+'T12:00:00').toLocaleDateString('it-IT',o);
export const DAYS=['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];
export const clock=s=>Math.floor(Math.max(0,s)/60)+':'+String(Math.max(0,Math.ceil(s))%60).padStart(2,'0');
export const chips=(name,opts,value,{multi=false,act='pick'}={})=>'<div class="chips" role="group">'+Object.entries(opts).map(([k,l])=>{const on=multi?value.includes(k):String(value)===k;return '<button type="button" class="chip" aria-pressed="'+on+'" data-act="'+act+'" data-name="'+name+'" data-value="'+h(k)+'"'+(multi?' data-multi="1"':'')+'>'+h(l)+'</button>';}).join('')+'</div>';
/** Una serie, un asse. Punti grezzi + linea di tendenza quando affidabile. */
export function lineChart(points,{unit,label,trend=null}){
 if(points.length<2)return '<p class="quiet">'+(points.length?'Una misura registrata: '+it(points[0].value)+' '+unit+'. Dalla seconda compare il grafico.':'Ancora nessuna misura.')+'</p>';
 const W=340,H=132,L=34,R=8,T=12,B=20,t=p=>Date.parse(p.date),x0=t(points[0]),x1=t(points.at(-1)),v=points.map(p=>p.value);let lo=Math.min(...v),hi=Math.max(...v);const pad=Math.max((hi-lo)*.15,.5);lo-=pad;hi+=pad;
 const X=d=>L+(d-x0)/(x1-x0||1)*(W-L-R),Y=q=>T+(hi-q)/(hi-lo)*(H-T-B),pts=points.map(p=>[X(t(p)),Y(p.value)]),ticks=[lo+pad,(lo+hi)/2,hi-pad],last=pts.at(-1);
 return '<figure class="chart" data-chart=\''+JSON.stringify(points.map((p,i)=>({x:pts[i][0],y:pts[i][1],t:it(p.value)+' '+unit+' · '+dayName(p.date,{day:'numeric',month:'short'})})))+'\'><svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+h(label)+': da '+it(v[0])+' a '+it(v.at(-1))+' '+unit+'">'+
  ticks.map(q=>'<line class="grid" x1="'+L+'" x2="'+(W-R)+'" y1="'+Y(q)+'" y2="'+Y(q)+'"/><text x="'+(L-6)+'" y="'+(Y(q)+3.5)+'" text-anchor="end">'+it(q)+'</text>').join('')+
  '<text x="'+L+'" y="'+(H-4)+'">'+dayName(points[0].date,{day:'numeric',month:'short'})+'</text><text x="'+(W-R)+'" y="'+(H-4)+'" text-anchor="end">'+dayName(points.at(-1).date,{day:'numeric',month:'short'})+'</text>'+
  '<polyline class="line'+(trend?' faint':'')+'" points="'+pts.map(p=>p.join(',')).join(' ')+'"/>'+
  (trend?'<line class="line" x1="'+X(Math.max(x0,x1-trend.span*864e5))+'" y1="'+Y(trend.start)+'" x2="'+X(x1)+'" y2="'+Y(trend.now)+'"/>':'')+
  '<circle class="dot" cx="'+last[0]+'" cy="'+last[1]+'" r="4"/><g class="tip" hidden><line y1="'+T+'" y2="'+(H-B)+'"/><circle r="4"/></g></svg><output class="tiptext" hidden></output><details><summary>Vedi i valori</summary><table>'+[...points].reverse().slice(0,40).map(p=>'<tr><td>'+dayName(p.date,{day:'numeric',month:'short',year:'numeric'})+'</td><td>'+it(p.value)+' '+unit+'</td></tr>').join('')+'</table></details></figure>';
}
export function chartHover(e){const f=e.target.closest?.('.chart');if(!f||e.target.closest('details'))return;const svg=f.querySelector('svg'),r=svg.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*340,d=JSON.parse(f.dataset.chart),p=d.reduce((a,b)=>Math.abs(b.x-x)<Math.abs(a.x-x)?b:a),g=f.querySelector('.tip'),o=f.querySelector('.tiptext');
 g.removeAttribute('hidden');g.querySelector('line').setAttribute('x1',p.x);g.querySelector('line').setAttribute('x2',p.x);g.querySelector('circle').setAttribute('cx',p.x);g.querySelector('circle').setAttribute('cy',p.y);o.hidden=false;o.textContent=p.t;}
let audio;export function unlockAudio(){try{audio||=new AudioContext();audio.resume();}catch{}}
export function beep(freq=880,ms=140,delay=0){if(!audio)return;const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+delay;o.frequency.value=freq;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.35,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+ms/1000);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+ms/1000+.02);}
/** Funzioni native quando l'app gira nel pacchetto Android, altrimenti quelle del browser. */
export const native=globalThis.ForgeNative||null;
export function say(text,{flush=true,on=true}={}){if(!on)return;if(native){native.speak(text,flush);return;}if(!('speechSynthesis' in window))return;if(flush)speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='it-IT';u.rate=1.15;const v=speechSynthesis.getVoices().find(v=>v.lang?.startsWith('it'));if(v)u.voice=v;speechSynthesis.speak(u);}
export const hush=()=>native?native.hush():globalThis.speechSynthesis?.cancel();
export const buzz=p=>{try{native?native.vibrate(JSON.stringify([].concat(p))):navigator.vibrate?.(p);}catch{}};
let lock;export async function awake(on){if(native){native.awake(!!on);return;}try{if(on){lock||=await navigator.wakeLock?.request('screen');lock?.addEventListener('release',()=>lock=null);}else{await lock?.release();lock=null;}}catch{}}

/** Anello di avanzamento, 0–1. */
export const ring=(v,big,small='',tone='rest')=>{const C=2*Math.PI*44,p=Math.max(0,Math.min(1,v||0));return '<div class="gauge '+tone+'"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/>'+(p?'<circle class="v" cx="50" cy="50" r="44" stroke-dasharray="'+(p*C).toFixed(1)+' '+C.toFixed(1)+'" transform="rotate(-90 50 50)"/>':'')+'</svg><div><b>'+big+'</b>'+(small?'<span>'+small+'</span>':'')+'</div></div>';};
export function spark(values,{w=120,ht=36}={}){if(values.length<2)return '';const lo=Math.min(...values),hi=Math.max(...values),X=i=>3+i/(values.length-1)*(w-8),Y=v=>ht-5-(v-lo)/(hi-lo||1)*(ht-10);return '<svg class="spark" viewBox="0 0 '+w+' '+ht+'" aria-hidden="true"><polyline points="'+values.map((v,i)=>X(i).toFixed(1)+','+Y(v).toFixed(1)).join(' ')+'"/><circle cx="'+X(values.length-1)+'" cy="'+Y(values.at(-1))+'" r="3.5"/></svg>';}
const IC={flame:'M12 3c1 4 5 5.5 5 10a5 5 0 01-10 0c0-2 1-3 2-4 .3 1.500 1 2 1.700 2C11 8 10.500 5.500 12 3z',clock:'M12 7v5l3 2M12 3a9 9 0 100 18 9 9 0 000-18z',layers:'M12 4l8 4-8 4-8-4zM4 12l8 4 8-4M4 16l8 4 8-4',weight:'M5 9v6M8 7v10M16 7v10M19 9v6M8 12h8',bolt:'M13 3L5 14h6l-1 7 8-11h-6z',trophy:'M8 4h8v5a4 4 0 01-8 0zM8 5H5c0 3 1 4 3 4M16 5h3c0 3-1 4-3 4M12 13v4M9 20h6M10 17h4',moon:'M19 14a8 8 0 01-9-11 8 8 0 109 11z',heart:'M12 20s-7-4.500-7-10a4 4 0 017-2.500A4 4 0 0119 10c0 5.500-7 10-7 10z',plus:'M12 5v14M5 12h14',close:'M6 6l12 12M18 6L6 18',next:'M9 5l7 7-7 7',prev:'M15 5l-7 7 7 7',play:'M8 5l11 7-11 7z',scale:'M5 4h14v16H5zM8 9.500a4.500 4.500 0 018 0l-2.500 2h-3zM12 11.500V9',camera:'M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.500 3.500 0 100 7 3.500 3.500 0 000-7z',check:'M5 13l4 4L19 7',swap:'M7 7h11l-3-3M17 17H6l3 3',speak:'M4 9.500h3.500L12 5.500v13l-4.500-4H4zM15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11',mute:'M4 9.500h3.500L12 5.500v13l-4.500-4H4zM16 9.500l5 5M21 9.500l-5 5',hand:'M5 12l5 5L20 6',pulse:'M4 12h3l2-6 4 12 3-9 1 3h3'};
export const icon=n=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="'+IC[n]+'"/></svg>';
