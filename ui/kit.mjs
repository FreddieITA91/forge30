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
export function say(text,{flush=true,on=true}={}){if(!on||!('speechSynthesis' in window))return;if(flush)speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang='it-IT';u.rate=1.15;const v=speechSynthesis.getVoices().find(v=>v.lang?.startsWith('it'));if(v)u.voice=v;speechSynthesis.speak(u);}
export const buzz=p=>{try{navigator.vibrate?.(p);}catch{}};
let lock;export async function awake(on){try{if(on){lock||=await navigator.wakeLock?.request('screen');lock?.addEventListener('release',()=>lock=null);}else{await lock?.release();lock=null;}}catch{}}
