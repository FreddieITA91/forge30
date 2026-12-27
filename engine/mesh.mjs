// Modello 3D: le stesse sezioni della scheda, unite in una superficie chiusa. Stessi punti per ogni corpo, così due controlli si sovrappongono.
import {clamp} from './util.mjs';
import {rings,stance} from './figure.mjs';
const lerp=(a,b,t)=>a+(b-a)*t;
/** Zone colorabili e misure che le muovono: vale la prima che supera l'errore. */
export const ZONES={shoulders:['shoulders'],chest:['chestT','chest','chestD'],waist:['waist','bellyD'],hips:['hipsT','hips'],arm:['armT','arm'],thigh:['thighT','thigh'],calf:['calfT','calf']};
const Z=Object.keys(ZONES),at=k=>Z.map(z=>z===k?1:0),NONE=at(null);
const blend=(x,l)=>{if(x<=l[0][0])return at(l[0][1]);for(let i=1;i<l.length;i++)if(x<=l[i][0]){const t=(x-l[i-1][0])/(l[i][0]-l[i-1][0]),e=t*t*(3-2*t),a=at(l[i-1][1]),b=at(l[i][1]);return a.map((v,j)=>v*(1-e)+b[j]*e);}return at(l.at(-1)[1]);};
const arm=[[0,'shoulders'],[.1,'shoulders'],[.22,'arm'],[.42,'arm'],[.54,null],[1.2,null]],leg=[[-.2,'hips'],[.08,'hips'],[.26,'thigh'],[.8,'thigh'],[1,null],[1.12,'calf'],[1.6,'calf'],[1.85,null]];
/** Lati della sezione, raggio di raccordo in cm su 178, parti con cui si raccorda, zone lungo la parte. */
const PART={torso:[44,5,['head','armL','armR','legL','legR'],[[-.12,null],[.02,'shoulders'],[.12,'shoulders'],[.34,'chest'],[.48,'chest'],[.7,'waist'],[.84,'waist'],[1.02,'hips'],[1.3,'hips']]],head:[26,2.5,['torso'],null],armL:[22,4.5,['torso'],arm],armR:[22,4.5,['torso'],arm],legL:[28,4,['torso','legR'],leg],legR:[28,4,['torso','legL'],leg]};
/** → {pos,nor,idx,wt}. cm, y verso l'alto, z verso chi guarda. */
export function mesh(f,st=stance([f])){
 const {parts}=rings(f,st),u=f.H/178,pos=[],nor=[],idx=[],wt=[],by=Object.fromEntries(parts.map(p=>[p.id,p.rings]));
 const near=(R,Y0)=>{if(Y0>R[0].y||Y0<R.at(-1).y)return null;let a=0,b=R.length-1;while(b-a>1){const m=(a+b)>>1;R[m].y>=Y0?a=m:b=m;}const A=R[a],B=R[b],t=A.y===B.y?0:(A.y-Y0)/(A.y-B.y);return {x:lerp(A.x,B.x,t),z:lerp(A.z,B.z,t),a:lerp(A.a,B.a,t),b:lerp(A.b,B.b,t)};};
 for(const {id,rings:R} of parts){const [seg,k0,mates,zones]=PART[id],K=k0*u,o=pos.length/3,P=[];for(const r of R)for(let j=0;j<seg;j++){const a=j/seg*2*Math.PI;P.push([r.x+r.a*Math.cos(a),r.y,r.z+r.b*Math.sin(a)]);}
  for(let i=0;i<R.length;i++){const w=zones&&R[i].t!==undefined?blend(R[i].t,zones):NONE;for(let j=0;j<seg;j++){const q=P[i*seg+j],a=P[i*seg+(j+1)%seg],b=P[i*seg+(j+seg-1)%seg],g=P[Math.min(R.length-1,i+1)*seg+j],h=P[Math.max(0,i-1)*seg+j],A=[a[0]-b[0],a[1]-b[1],a[2]-b[2]],B=[g[0]-h[0],g[1]-h[1],g[2]-h[2]];
   let N=[A[2]*B[1]-A[1]*B[2],A[0]*B[2]-A[2]*B[0],A[1]*B[0]-A[0]*B[1]],l=Math.hypot(...N);N=l>1e-7?N.map(v=>v/l):[0,i?-1:1,0];if(l>1e-7&&N[0]*(q[0]-R[i].x)+N[2]*(q[2]-R[i].z)<0)N=N.map(v=>-v);
   let v=q,n=N;for(const m of mates){const e=near(by[m],q[1]);if(!e||e.a<.3)continue;const dx=(q[0]-e.x)/e.a,dz=(q[2]-e.z)/e.b,rho=Math.hypot(dx,dz)||1e-6,dist=(rho-1)*Math.min(e.a,e.b),c=clamp((K-Math.max(0,dist))/K,0,1);if(!c||dist>K)continue;
    const G=[dx/e.a,0,dz/e.b],gl=Math.hypot(...G)||1,z=c*c;v=v.map((x,ax)=>x+N[ax]*z*K*.22);n=n.map((x,ax)=>x*(1-z*.5)+G[ax]/gl*z*.5);}
   l=Math.hypot(...n)||1;pos.push(...v);nor.push(...n.map(x=>x/l));wt.push(w);}}
  for(let i=0;i<R.length-1;i++)for(let j=0;j<seg;j++){const a=o+i*seg+j,b=o+i*seg+(j+1)%seg;idx.push(a,a+seg,b,b,a+seg,b+seg);}}
 return {pos:new Float32Array(pos),nor:new Float32Array(nor),idx:new Uint16Array(idx),wt,count:pos.length/3};
}
/** Colore di ogni punto: positivo dove è cresciuto, negativo dove si è ridotto, zero dentro l'errore. */
export const tint=(wt,d)=>{const v=Z.map(z=>ZONES[z].map(k=>d[k]?.dir||0).find(Boolean)||0);return Float32Array.from(wt,w=>w.reduce((t,x,i)=>t+x*v[i],0));};
