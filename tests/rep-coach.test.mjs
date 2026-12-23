import test from 'node:test';import assert from 'node:assert/strict';
import {createRepCoach,angle,rirFromLoss,calibrateRir,guideAt} from '../engine/rep-coach.mjs';
// Segnale sintetico: discesa, fondo, spinta; rumore e fotogrammi irregolari come da un telefono vero.
function simulate({n,cam,ecc=2,con=i=>.8,depth=()=>1,fps=24,noise=2,startAtBottom=false,seed=1,catalog=cam}){
 let r=seed;const rnd=()=>((r=r*16807%2147483647)/2147483647-.5)*2,c=createRepCoach({cam:catalog,targetReps:n,targetRir:2}),ev=[];let t=0;
 const s=cam.work==='up'?cam.bottom:cam.top,e=cam.work==='up'?cam.top:cam.bottom,push=x=>{t+=1000/fps*(1+rnd()*.25);const o=c.feed(t,s+(e-s)*x+rnd()*noise);if(o)ev.push(o);},ramp=(a,b,d)=>{const k=Math.round(d*fps);for(let i=1;i<=k;i++)push(a+(b-a)*(1-Math.cos(Math.PI*i/k))/2);};
 const endFirst=cam.work==='up'&&!startAtBottom;for(let i=0;i<20;i++)push(endFirst?1:0);
 for(let i=0;i<n;i++){const b=1-depth(i);if(endFirst){ramp(1,b,ecc);ramp(b,1,con(i));}else{ramp(b,1,con(i));ramp(1,1-depth(i+1>=n?i:i+1),ecc);}for(let k=0;k<4;k++)push(endFirst?1:1-depth(i));}
 return {c,ev,sum:c.summary()};
}
const SQ={work:'up',top:170,bottom:85},CURL={work:'down',top:160,bottom:45};
test('angolo tra tre punti',()=>{assert.equal(Math.round(angle({x:0,y:1},{x:0,y:0},{x:1,y:0})),90);});
test('conta esattamente a velocità, fotogrammi e rumore diversi',()=>{for(const cam of [SQ,CURL])for(const fps of [12,20,30])for(const noise of [0,2,5])for(const con of [.5,.9,1.8])for(const startAtBottom of [false,true]){const n=9,r=simulate({n,cam,fps,noise,con:()=>con,startAtBottom,seed:7});assert.equal(r.sum.reps,n,JSON.stringify({cam:cam.work,fps,noise,con,startAtBottom,got:r.sum.reps}));}});
test('conta anche con ampiezze reali lontane da quelle teoriche',()=>{for(const [top,bottom] of [[142,55],[166,90],[148,96],[159,58],[150,108]])for(const seed of [3,11]){const real={work:'up',top,bottom};const r=simulate({n:8,cam:real,catalog:SQ,seed});assert.equal(r.sum.reps,8,top+'/'+bottom+' '+r.sum.reps);}});
test('il tremolio da fermo non conta',()=>{const c=createRepCoach({cam:SQ});for(let i=0;i<400;i++)c.feed(i*40,168+Math.sin(i)*8);assert.equal(c.reps.length,0);});
test('la mezza ripetizione non conta e viene segnalata una volta',()=>{const r=simulate({n:3,cam:SQ,depth:i=>i===1?.5:1});assert.equal(r.sum.reps,2);assert.equal(r.ev.filter(e=>e.type==='parziale').length,1);});
test('rallentando il margine stimato scende e arriva il segnale di stop',()=>{const r=simulate({n:12,cam:SQ,con:i=>.7*(1+Math.max(0,i-4)*.12)});assert.ok(r.sum.vloss>.3);assert.ok(r.sum.rir<=2);assert.ok(r.ev.some(e=>/chiudi/.test(e.cue||'')));const steady=simulate({n:10,cam:SQ});assert.ok(steady.sum.rir>=4,String(steady.sum.rir));assert.ok(!steady.ev.some(e=>/chiudi/.test(e.cue||'')));});
test('discesa troppo veloce: un solo richiamo, non a ogni ripetizione',()=>{const r=simulate({n:8,cam:SQ,ecc:.5}),k=r.ev.filter(e=>e.cue==='Frena la discesa.').length;assert.ok(k>=1&&k<=2,String(k));});
test('calibrazione personale del margine',()=>{const s=(vloss,rir)=>({vloss,rir,confirmed:true});assert.equal(calibrateRir([s(.2,4)]).offset,0);const c=calibrateRir([s(.2,4),s(.3,3),s(.25,3.5)]);assert.equal(c.offset,1);assert.equal(rirFromLoss(.3,c.offset),3);});
test('persona persa e ritrovata',()=>{const c=createRepCoach({cam:SQ});let e;for(let i=0;i<12;i++)e=c.feed(i*40,170,.1);assert.equal(e.type,'persa');assert.equal(c.feed(600,170,1).type,'trovata');});
test('ritmo guidato',()=>{assert.deepEqual([guideAt(0,[3,0,1,1]).name,guideAt(3100,[3,0,1,1]).name,guideAt(5100,[3,0,1,1]).rep],['Scendi','Spingi',2]);assert.equal(guideAt(100,[3,1,1,1],'down').name,'Tira');});
test('pochi fotogrammi: conta, ma non stima il margine né ferma la serie',()=>{for(const seed of [1,5,9,23]){const r=simulate({n:10,cam:SQ,fps:5,con:()=>.5,ecc:1.5,seed});assert.ok(r.sum.reps>=9,String(r.sum.reps));assert.equal(r.sum.vloss,null);assert.equal(r.sum.rir,null);assert.ok(!r.ev.some(e=>/chiudi/.test(e.cue||'')));}});
test('a velocità costante nessun falso stop, a ogni frequenza di fotogrammi',()=>{for(const fps of [6,8,10,12,15,20,30])for(const con of [.4,.6,.9])for(const seed of [1,5,9,23]){const r=simulate({n:10,cam:SQ,fps,con:()=>con,seed});assert.ok(!r.ev.some(e=>e.cue==='Basta così, chiudi la serie.'),JSON.stringify({fps,con,seed,...r.sum}));}});
