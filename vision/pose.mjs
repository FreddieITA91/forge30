// MediaPipe Pose, servito dalla stessa app: nessuna immagine esce dal telefono.
let vision;const made=new Map();
const base=new URL('../vendor/',import.meta.url).href;
async function landmarker(mode){
 if(made.has(mode))return made.get(mode);
 const job=(async()=>{const m=await import('../vendor/mediapipe/vision_bundle.mjs');vision||=await m.FilesetResolver.forVisionTasks(base+'mediapipe');
  const make=delegate=>m.PoseLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:base+'models/pose_landmarker_lite.task',delegate},runningMode:mode,numPoses:1,outputSegmentationMasks:mode==='IMAGE'});
  try{return await make('GPU');}catch{return make('CPU');}})();
 made.set(mode,job);job.catch(()=>made.delete(mode));return job;
}
export const prepare=mode=>landmarker(mode);
export async function photoPose(canvas){
 const l=await landmarker('IMAGE'),r=l.detect(canvas);const lm=r.landmarks?.[0],s=r.segmentationMasks?.[0];if(!lm||!s){r.close?.();return null;}
 const out={landmarks:lm,mask:Float32Array.from(s.getAsFloat32Array()),width:s.width,height:s.height};r.close?.();return out;
}
export async function videoPose(){const l=await landmarker('VIDEO');let last=0;return (video,t)=>{t=Math.max(last+1,Math.round(t));last=t;const r=l.detectForVideo(video,t);const o=r.landmarks?.[0]?{lm:r.landmarks[0],world:r.worldLandmarks[0]}:null;r.close?.();return o;};}
export const LINKS=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]];
