// Corpo anatomico fronte e retro, colorato muscolo per muscolo.
import {BODY,VIEW} from './anatomy.mjs';
const FRONT={chest:'petto',abs:'core',obliques:'core',biceps:'bicipiti',triceps:'tricipiti',trapezius:'trapezi',deltoids:'delt_ant',quadriceps:'quadricipiti',calves:'polpacci'};
const BACK={trapezius:'trapezi',deltoids:'delt_post','upper-back':'dorsali',triceps:'tricipiti',gluteal:'glutei',hamstring:'femorali',calves:'polpacci'};
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const ramp=(s,v)=>{for(let i=1;i<s.length;i++)if(v<=s[i][0])return mix(s[i-1][1],s[i][1],(v-s[i-1][0])/(s[i][0]-s[i-1][0]));return s.at(-1)[1];};
// Lavoro: acciaio che si scalda. Recupero: dal caldo al freddo, con grigio neutro nel mezzo.
const EFFORT=[[0,'#343f48'],[.02,'#7c3a24'],[.55,'#ff6a2b'],[1,'#ffc14a']],RECOVERY=[[0,'#ff5a26'],[.35,'#e0702f'],[.62,'#6d7a82'],[.88,'#2ba793'],[1,'#33d6ba']];
export const colour=(mode,v)=>ramp(mode==='effort'?EFFORT:RECOVERY,Math.max(0,Math.min(1,v)));
const val=(values,m,mode)=>{const v=m==='delt_ant'?mode==='effort'?Math.max(values.delt_ant||0,values.delt_lat||0):Math.min(values.delt_ant??1,values.delt_lat??1):values[m];return v??(mode==='effort'?0:1);};
/** Figure riusabili: una sola copia dei tracciati nella pagina, colori passati con variabili. */
export function defs(){return '<svg width="0" height="0" aria-hidden="true" style="position:absolute">'+Object.entries(BODY).map(([k,b])=>{const map=k[1]==='f'?FRONT:BACK;return '<symbol id="bm-'+k+'" viewBox="'+VIEW[k]+'">'+Object.entries(b).map(([slug,ps])=>ps.map(d=>'<path d="'+d+'" fill="'+(map[slug]?'var(--'+map[slug]+')':slug==='hair'?'#1a2127':'var(--skin)')+'"/>').join('')).join('')+'</symbol>';}).join('')+'</svg>';}
export function bodyMap(values,mode,label,{sex='m',tap=false,selected=null}={}){
 const s=sex==='f'?'f':'m',one=(side,map)=>{const k=s+side;
  if(!tap)return '<svg viewBox="0 0 '+VIEW[k].split(' ').slice(2).join(' ')+'" aria-hidden="true"><use href="#bm-'+k+'" style="'+[...new Set(Object.values(map))].map(m=>'--'+m+':'+colour(mode,val(values,m,mode))).join(';')+'"/></svg>';
  return '<svg viewBox="'+VIEW[k]+'">'+Object.entries(BODY[k]).map(([slug,ps])=>{const m=map[slug],g=ps.map(d=>'<path d="'+d+'"/>').join('');return m?'<g data-act="muscle" data-value="'+m+'" fill="'+colour(mode,val(values,m,mode))+'"'+(selected===m||selected==='delt_lat'&&m==='delt_ant'?' class="sel"':'')+'>'+g+'</g>':'<g fill="'+(slug==='hair'?'#1a2127':'var(--skin)')+'">'+g+'</g>';}).join('')+'</svg>';};
 return '<div class="bm" role="img" aria-label="'+label+'">'+one('f',FRONT)+one('b',BACK)+'</div>';
}
