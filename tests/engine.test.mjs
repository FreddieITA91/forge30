import test from 'node:test';import assert from 'node:assert/strict';
import {profile} from './helpers.mjs';import {validateProfile,strategy,safety,navyBodyFat} from '../engine/profile.mjs';import {byId} from '../engine/exercises.mjs';import {planSets,nextSet,e1rm,strengthSeries,lastSession} from '../engine/progression.mjs';
import {readiness,personalFactor,dayState,chooseSession} from '../engine/recovery.mjs';import {reviewWeek} from '../engine/review.mjs';import {buildPlan} from '../engine/planner.mjs';import {assess,adaptiveTdee,due} from '../engine/body.mjs';import {shift} from '../engine/util.mjs';
const D='2026-12-23',P=profile(),B=byId('bench'),I={ex:'bench',sets:3,reps:[5,8],rest:150};
const S=(date,rows,ex='bench',o={})=>rows.map(([kg,reps,rir],i)=>({id:ex+date+i,ex,date,n:i+1,kg,reps,rir,...o}));
const plan=(sets,o={})=>planSets({ex:B,item:I,sets,date:D,profile:P,rir:2,...o});
test('profilo: rifiuta valori assurdi, blocca le condizioni serie',()=>{assert.throws(()=>validateProfile({...P,height:50}));assert.throws(()=>validateProfile({...P,week:[1]}));assert.equal(safety(profile({health:['cuore']})).noTrain,true);assert.equal(safety(profile({health:['cuore'],cleared:true})).noTrain,false);});
test('strategia: deficit mai oltre 500, mai sotto il metabolismo basale, zero se controindicato',()=>{
 for(const weight of [50,70,84,130])for(const goal of ['ricomposizione','dimagrimento','massa'])for(const adjust of [-400,0,300]){const s=strategy(profile({weight,goal}),{adjust});assert.ok(s.delta>=-500);assert.ok(s.kcal>=Math.min(s.bmr,s.kcal+1)&&s.kcal>=1500);assert.ok(s.protein<=2.4*weight+1);}
 for(const o of [{age:16},{health:['alimentare']},{weight:60,height:178},{bodyfat:8}]){const s=strategy(profile({goal:'dimagrimento',...o}));assert.ok(s.delta>=0,JSON.stringify(o));}
 assert.equal(strategy(profile({health:['alimentare']})).hidden,true);assert.equal(safety(profile({age:16})).noBody,true);});
test('Navy: intervallo, non un numero secco',()=>{const b=navyBodyFat({sex:'m',height:178,waist:90,neck:39});assert.ok(b.mid>15&&b.mid<22);assert.ok(b.high-b.low>=6);assert.equal(navyBodyFat({sex:'f',height:165,waist:75,neck:33}),null);});
test('progressione: tutte le azioni',()=>{
 assert.equal(plan([]).action,'calibra');assert.ok(plan([]).kg<P.weight*.6);
 const up=plan(S('2026-12-20',[[60,8,2],[60,8,2],[60,8,1]]));assert.equal(up.action,'aumenta');assert.equal(up.kg,62.5);assert.ok(up.rows[0].reps>=5&&up.rows[0].reps<=8);
 const rep=plan(S('2026-12-20',[[60,7,2],[60,6,2],[60,6,2]]));assert.equal(rep.action,'ripetizione');assert.deepEqual(rep.rows.map(r=>r.reps),[8,7,7]);
 assert.equal(plan(S('2026-12-20',[[60,7,0],[60,6,0],[60,6,0]])).action,'consolida');
 const down=plan(S('2026-12-20',[[60,4,0],[60,4,0],[60,3,0]]));assert.equal(down.action,'riduci');assert.ok(down.kg<60);
 assert.equal(plan(S('2026-11-20',[[60,8,2],[60,8,2],[60,8,2]])).action,'ripresa');
 const dl=plan(S('2026-12-20',[[60,8,2],[60,8,2],[60,8,2]]),{deload:true});assert.equal(dl.rows.length,2);assert.equal(dl.kg,60);});
test('manubri leggeri: il salto del 20% richiede due ripetizioni in più',()=>{const L=byId('lateral'),it={ex:'lateral',sets:3,reps:[12,20],rest:90},f=r=>planSets({ex:L,item:it,sets:S('2026-12-20',[[5,r,2],[5,r,2],[5,r,2]],'lateral'),date:D,profile:P,rir:2});assert.notEqual(f(20).action,'aumenta');assert.equal(f(22).action,'aumenta');});
test('kg di macchina non confrontati tra palestre diverse',()=>{const C=byId('chestpress'),s=S('2026-12-20',[[50,12,2]],'chestpress',{gym:'A'});assert.ok(lastSession(C,s,D,'A'));assert.equal(lastSession(C,s,D,'B'),null);assert.ok(lastSession(B,S('2026-12-20',[[50,8,2]],'bench',{gym:'A'}),D,'B'));});
test('correzione dopo la serie: troppo leggero sale, troppo pesante scende, limite allunga il recupero',()=>{const t=plan(S('2026-12-20',[[60,7,2],[60,6,2],[60,6,2]])),n=d=>nextSet({ex:B,item:I,target:t,done:d});
 const u=n([{kg:60,reps:12,rir:4}]);assert.equal(u.change,'up');assert.ok(u.kg>60&&u.kg<=75);const d=n([{kg:60,reps:4,rir:0}]);assert.equal(d.change,'down');assert.ok(d.kg<60);assert.equal(d.rest,180);assert.equal(n([{kg:60,reps:8,rir:2}]).change,'same');
 assert.equal(n([1,2,3].map(()=>({kg:60,reps:7,rir:2}))).finished,true);assert.ok(n([{kg:60,reps:8,rir:0},{kg:60,reps:5,rir:0}]).rest<=240);});
test('partenza troppo leggera: corretta già alla seconda serie e alla seduta dopo',()=>{const t=plan([]),n=nextSet({ex:B,item:I,target:t,done:[{kg:t.kg,reps:8,rir:5}]});assert.equal(n.change,'up');assert.ok(n.kg>=t.kg*1.1);const x=plan(S('2026-12-20',[[45,8,5],[45,8,5]]));assert.equal(x.action,'aumenta');assert.ok(x.kg>=50&&x.kg<=55);});
test('massimale stimato tiene conto del margine',()=>{assert.equal(e1rm(60,8,2),80);assert.equal(strengthSeries(B,S(D,[[60,8,2],[60,7,1]])).length,1);});
test('prontezza: cala dopo l’allenamento, risale col tempo, si personalizza',()=>{const s=S('2026-12-22',Array(6).fill([60,8,1])),t=h=>readiness(s,Date.parse('2026-12-22T18:00:00')+h*36e5).petto;assert.ok(t(1)<55);assert.ok(t(24)>t(1)&&t(72)>t(24)&&t(72)>85);
 const many=[];for(let i=20;i>0;i-=4)many.push(...S(shift(D,-i),Array(4).fill([60,8,2])));const c=[4,8,12].map(i=>({date:shift(D,-i),sore:{petto:3}}));assert.ok(personalFactor(many,c).petto>1.05);});
test('check-in: poco sonno alleggerisce, il dolore ha precedenza',()=>{assert.equal(dayState({sleep:4.5,energy:2,stress:4}).level,'leggera');assert.equal(dayState({sleep:8,energy:4,stress:2}).level,'piena');assert.equal(dayState({sleep:8,energy:5,pain:true}).level,'dolore');assert.equal(dayState(null).rirPlus,0);});
test('rotazione: non ripete sedute fatte, riposa se il muscolo non è pronto',()=>{const x=buildPlan(P,{today:'2026-12-21'}),all=Object.fromEntries(Object.keys(x.targets).map(m=>[m,100])),done=[{plan:x.id,key:x.sessions[0].key,date:'2026-12-21',status:'conclusa'}];
 const c=chooseSession({plan:x,sessions:done,date:'2026-12-22',ready:all});assert.ok(c.train);assert.notEqual(c.best.key,x.sessions[0].key);const tired=Object.fromEntries(Object.keys(all).map(m=>[m,20]));assert.equal(chooseSession({plan:x,sessions:done,date:'2026-12-22',ready:tired}).train,false);
 assert.equal(chooseSession({plan:x,sessions:done,date:'2026-12-21',ready:all}).train,false);});
test('revisione: stallo con buon recupero aggiunge, calo toglie, poca aderenza blocca',()=>{const x=buildPlan(P,{today:'2026-11-23'}),t='2026-12-21',ids=x.sessions.flatMap(s=>s.items.map(i=>i.ex)),mk=f=>[...new Set(ids)].flatMap(ex=>[0,1,2,3].flatMap(i=>S(shift(t,-22+i*7),[[f(i),byId(ex).bw?10+f(i)/50:10,2]],ex)));
 const ses=x.sessions.map((s,i)=>({plan:x.id,key:s.key,status:'conclusa',date:shift(t,-6+i)})),r=(sets,s=ses)=>reviewWeek({plan:x,sets,sessions:s,checkins:[],today:t});
 const flat=r(mk(()=>50));assert.equal(flat.adherence,1);assert.ok(Object.values(flat.deltas).every(d=>d===2));assert.ok(Object.keys(flat.deltas).length<=3);assert.deepEqual(r(mk(()=>50),ses.slice(0,1)).deltas,{});assert.deepEqual(r(mk(i=>50+i*4)).deltas,{});assert.equal(r(mk(i=>60-i*5)).deload,true);});
const W=(per,n=28)=>Array.from({length:Math.ceil(n/2)},(_,i)=>({id:'w'+i,date:shift(D,-n+2+i*2),weight:84+per/7*(i*2)})),V=per=>[0,1,2,3].map(i=>({id:'v'+i,date:shift(D,-21+i*7),waist:92+per*i}));
test('corpo: gli stati leggono peso, vita e forza insieme',()=>{const s=strategy(P,{bodyfat:20}),a=(m,sets=[],st=s)=>assess({measures:m,sets,food:[],today:D,strategy:st});
 assert.equal(a([]).status,'dati');assert.equal(a(W(-.4)).status,'in_linea');assert.equal(a(W(-1.2)).status,'troppo_rapido');assert.ok(a(W(-1.2)).propose.kcal>0);assert.equal(a([...W(0),...V(-.4)]).status,'ricomposizione');assert.equal(a([...W(0),...V(0)]).status,'stallo');assert.ok(a([...W(0),...V(0)]).propose.kcal<0);assert.equal(a(W(0)).status,'vita');
 const weak=[0,1,2,3].flatMap(i=>S(shift(D,-21+i*7),[[70-i*4,8,2]]));assert.equal(a(W(-.5),weak).status,'muscolo');
 assert.equal(assess({measures:[...W(0),...V(0)],sets:[],food:[],today:D,strategy:s,decisions:[{kind:'kcal',date:shift(D,-5),kcal:-100}]}).propose,null);
 assert.equal(a([...W(0),...V(0)],[],strategy(profile({age:16}))).propose,null);});
test('dispendio reale: calorie meno variazione di peso, solo con dati sufficienti',()=>{const food=Array.from({length:20},(_,i)=>({id:'f'+i,date:shift(D,-1-i),kcal:2300})),r=adaptiveTdee({food,measures:W(-.5),today:D,formula:2700});assert.ok(r.ready&&Math.abs(r.tdee-2850)<40);assert.equal(adaptiveTdee({food:food.slice(0,5),measures:W(-.5),today:D,formula:2700}).ready,false);});
test('misure in scadenza, mai richieste se i dati sul corpo sono spenti',()=>{assert.deepEqual(due([],D),['weight','waist']);assert.deepEqual(due([],D,true),[]);});
