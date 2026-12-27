// Vista 3D della scheda: gira da sola finché non la tocchi. Pieno = controllo scelto, guscio chiaro = quello di confronto.
import {mesh,tint} from '../engine/mesh.mjs';
const VS=`attribute vec3 p0,n0,p1,n1;attribute float t0,t1;uniform float k,yaw;uniform mediump float ghost;uniform vec4 fit;varying vec3 vn;varying float vt;
void main(){float f=ghost>.5?1.:1.-k;vec3 p=mix(p1,p0,f),n=mix(n1,n0,f);float c=cos(yaw),s=sin(yaw);p=vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);vn=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);vt=ghost>.5?t1:mix(t0,t1,k);gl_Position=vec4(p.x*fit.x,p.y*fit.y+fit.z,-p.z*.006,1.);}`;
const FS=`precision mediump float;varying vec3 vn;varying float vt;uniform float ghost,alpha;
void main(){vec3 n=normalize(vn);float e=1.-abs(n.z);if(ghost>.5){float a=(.06+.8*smoothstep(.45,.95,e))*alpha;gl_FragColor=vec4(vec3(.91,.92,.92)*a,a);return;}
vec3 c=mix(vec3(.56,.59,.61),vt>0.?vec3(.79,.44,.29):vec3(.50,.71,.67),smoothstep(0.,1.,abs(vt))*.85);
float key=max(dot(n,normalize(vec3(-.45,.6,.75))),0.),fill=max(dot(n,normalize(vec3(.8,.05,.35))),0.);c*=.24+.74*key+.2*fill;c+=vec3(.5,.54,.56)*pow(e,3.)*.22;gl_FragColor=vec4(c,1.);}`;
let gl=null,cv=null,prog,loc,ibuf,count=0,bufs=[],tb=null,pair='',yaw=.5,H=178,failed=false,spin=true,raf=0,last=0,state=null,src=null;
const still=()=>matchMedia('(prefers-reduced-motion:reduce)').matches;
function init(){if(cv||failed)return;cv=document.createElement('canvas');cv.id='figure';cv.setAttribute('role','img');gl=cv.getContext('webgl',{antialias:true,alpha:true});if(!gl){failed=true;cv=null;return;}
 const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(o));return o;};
 const setup=()=>{prog=gl.createProgram();gl.attachShader(prog,sh(gl.VERTEX_SHADER,VS));gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(prog);if(!gl.getProgramParameter(prog,gl.LINK_STATUS)&&!gl.isContextLost())throw Error(gl.getProgramInfoLog(prog));gl.useProgram(prog);loc={a:Object.fromEntries(['p0','n0','p1','n1','t0','t1'].map(n=>[n,gl.getAttribLocation(prog,n)])),u:Object.fromEntries(['k','ghost','yaw','fit','alpha'].map(n=>[n,gl.getUniformLocation(prog,n)]))};ibuf=gl.createBuffer();bufs=[];tb=null;pair='';gl.enable(gl.DEPTH_TEST);};setup();
 // Android può togliere la scheda grafica all'app in secondo piano: si ricostruisce tutto al ritorno.
 cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>{setup();const s=src;src=null;load(s.figs,s.st);});
 let drag=null;cv.addEventListener('pointerdown',e=>{drag={x:e.clientX,y:yaw};cv.setPointerCapture(e.pointerId);});cv.addEventListener('pointermove',e=>{if(!drag||Math.abs(e.clientX-drag.x)<4&&spin)return;spin=false;yaw=drag.y+(e.clientX-drag.x)*.012;ask();});const end=()=>{drag=null;cv.dispatchEvent(new CustomEvent('turned',{bubbles:true}));};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);}
const vbo=d=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);return b;};
function load(figs,st){if(src?.figs===figs)return;src={figs,st};for(const b of bufs){gl.deleteBuffer(b.p);gl.deleteBuffer(b.n);}H=figs[0].H;let idx;bufs=figs.map(f=>{const m=mesh(f,st);idx=m.idx;return {p:vbo(m.pos),n:vbo(m.nor),wt:m.wt};});pair='';gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibuf);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);count=idx.length;}
const ask=()=>{if(!raf)raf=requestAnimationFrame(paint);};
function paint(t){raf=0;if(!cv?.isConnected||!state)return;if(spin&&!still())yaw+=Math.min(60,t-(last||t))*.00055;last=t;draw();if(spin&&!still()&&document.visibilityState==='visible')ask();}
function draw(){if(gl.isContextLost()||!bufs.length)return;const w=state,r=cv.getBoundingClientRect(),q=Math.min(2.5,devicePixelRatio||1),W=Math.round(r.width*q),L=Math.round(r.height*q);if(!W)return;if(cv.width!==W||cv.height!==L){cv.width=W;cv.height=L;}
 const key=[w.a,w.i,w.g].join();if(pair!==key||!tb){pair=key;if(tb)for(const b of Object.values(tb))gl.deleteBuffer(b);const z=new Float32Array(bufs[w.i].wt.length);tb={t1:vbo(w.solo?z:tint(bufs[w.i].wt,w.delta(w.g,w.i))),t0:vbo(w.solo||w.g===w.a?z:tint(bufs[w.i].wt,w.delta(w.g,w.a)))};}
 const s=2/(H*1.07),bind=(n,b,z)=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(loc.a[n]);gl.vertexAttribPointer(loc.a[n],z,gl.FLOAT,false,0,0);},set=(a,b)=>{bind('p0',bufs[a].p,3);bind('n0',bufs[a].n,3);bind('p1',bufs[b].p,3);bind('n1',bufs[b].n,3);bind('t0',tb.t0,1);bind('t1',tb.t1,1);};
 gl.viewport(0,0,W,L);gl.clearColor(0,0,0,0);gl.colorMask(true,true,true,true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.useProgram(prog);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibuf);gl.uniform4f(loc.u.fit,s*L/W,s,-.93,0);gl.uniform1f(loc.u.yaw,yaw);
 gl.disable(gl.BLEND);gl.depthFunc(gl.LEQUAL);set(w.a,w.i);gl.uniform1f(loc.u.ghost,0);gl.uniform1f(loc.u.k,w.k);gl.uniform1f(loc.u.alpha,1);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
 const al=w.solo?0:w.g===w.a?Math.min(1,Math.max(0,w.k*1.4-.15)):1;if(al<=0)return;
 // Guscio: prima solo la profondità, poi il colore, così si vede un solo strato anche dove è dentro il corpo pieno.
 set(w.g,w.i);gl.uniform1f(loc.u.ghost,1);gl.uniform1f(loc.u.alpha,al);gl.clear(gl.DEPTH_BUFFER_BIT);gl.colorMask(false,false,false,false);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);}
/** Mostra il modello nello spazio dato. w: posizione tra i controlli (a,i,g,k,solo) e delta(da,a). false: grafica 3D assente. */
export function show(slot,figs,st,w,label){try{init();}catch(e){console.error(e);failed=true;cv=null;gl=null;}if(failed)return false;if(cv.parentNode!==slot)slot.replaceChildren(cv);load(figs,st);cv.setAttribute('aria-label',label);state=w;ask();return true;}
export const spinning=()=>spin&&!still();
export function toggle(){spin=!spin;last=0;ask();}
export function face(a){spin=false;yaw=a;ask();}
addEventListener('resize',ask);document.addEventListener('visibilitychange',()=>{last=0;ask();});
